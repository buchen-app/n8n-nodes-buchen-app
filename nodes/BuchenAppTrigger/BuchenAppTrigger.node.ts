import { createHmac, timingSafeEqual } from 'crypto';
import type {
	IDataObject,
	IHookFunctions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes } from 'n8n-workflow';

import { EVENT_TYPES } from '../BuchenApp/descriptions';
import { buchenAppRequest } from '../shared/transport';

const SIGNATURE_TOLERANCE_SECONDS = 300;

function sameEvents(a: unknown, b: string[]): boolean {
	if (!Array.isArray(a) || a.length !== b.length) {
		return false;
	}

	const sorted = [...b].sort();

	return [...(a as string[])].sort().every((value, index) => value === sorted[index]);
}

/**
 * Header format: t=<unix time>,v1=<hex HMAC-SHA256 of "t.body" with the webhook secret>
 */
export function verifySignature(
	secret: string,
	header: string,
	rawBody: string,
	nowSeconds: number,
): boolean {
	const parts: Record<string, string> = {};

	for (const piece of header.split(',')) {
		const index = piece.indexOf('=');

		if (index > 0) {
			parts[piece.slice(0, index).trim()] = piece.slice(index + 1).trim();
		}
	}

	const timestamp = Number(parts.t);
	const signature = parts.v1 ?? '';

	if (!Number.isFinite(timestamp) || signature === '') {
		return false;
	}

	if (Math.abs(nowSeconds - timestamp) > SIGNATURE_TOLERANCE_SECONDS) {
		return false;
	}

	const expected = createHmac('sha256', secret).update(`${parts.t}.${rawBody}`).digest('hex');

	if (expected.length !== signature.length) {
		return false;
	}

	return timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

export class BuchenAppTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'buchen.app Trigger',
		name: 'buchenAppTrigger',
		icon: { light: 'file:buchenapp.svg', dark: 'file:buchenapp.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description:
			'Starts the workflow when a booking is created, confirmed, cancelled or moved in buchen.app',
		defaults: {
			name: 'buchen.app Trigger',
		},
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'buchenAppApi',
				required: true,
			},
		],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName:
					'buchen.app only sends to public https addresses on port 443. A local n8n needs a public URL (WEBHOOK_URL) for this trigger.',
				name: 'notice',
				type: 'notice',
				default: '',
			},
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				options: EVENT_TYPES,
				default: ['booking.created'],
				description: 'The events that start the workflow',
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const staticData = this.getWorkflowStaticData('node');

				if (typeof staticData.webhookId !== 'string') {
					return false;
				}

				const webhookUrl = this.getNodeWebhookUrl('default');
				const events = this.getNodeParameter('events') as string[];
				const response = await buchenAppRequest.call(this, 'GET', '/webhooks');
				const webhooks = (response.data as IDataObject[] | undefined) ?? [];
				const existing = webhooks.find((webhook) => webhook.id === staticData.webhookId);

				if (
					existing !== undefined &&
					existing.target_url === webhookUrl &&
					existing.active === true &&
					sameEvents(existing.events, events)
				) {
					return true;
				}

				if (existing !== undefined) {
					await buchenAppRequest.call(
						this,
						'DELETE',
						`/webhooks/${encodeURIComponent(staticData.webhookId)}`,
					);
				}

				delete staticData.webhookId;
				delete staticData.webhookSecret;

				return false;
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const staticData = this.getWorkflowStaticData('node');
				const webhookUrl = this.getNodeWebhookUrl('default');
				const events = this.getNodeParameter('events') as string[];

				const response = await buchenAppRequest.call(this, 'POST', '/webhooks', {
					target_url: webhookUrl,
					events,
				});

				if (typeof response.id !== 'string' || typeof response.secret !== 'string') {
					return false;
				}

				staticData.webhookId = response.id;
				staticData.webhookSecret = response.secret;

				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				const staticData = this.getWorkflowStaticData('node');

				if (typeof staticData.webhookId !== 'string') {
					return true;
				}

				try {
					await buchenAppRequest.call(
						this,
						'DELETE',
						`/webhooks/${encodeURIComponent(staticData.webhookId)}`,
					);
				} catch (error) {
					// 404: the webhook is already gone, for example deleted in the buchen.app portal.
					if (!(error instanceof NodeApiError) || error.httpCode !== '404') {
						throw new NodeApiError(this.getNode(), error as JsonObject);
					}
				}

				delete staticData.webhookId;
				delete staticData.webhookSecret;

				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const request = this.getRequestObject() as unknown as {
			body: IDataObject;
			rawBody?: Buffer;
			readRawBody?: () => Promise<void>;
		};
		const staticData = this.getWorkflowStaticData('node');
		const secret = staticData.webhookSecret;
		const header = this.getHeaderData()['x-buchen-signature'];

		if (request.rawBody === undefined && typeof request.readRawBody === 'function') {
			await request.readRawBody();
		}

		const valid =
			typeof secret === 'string' &&
			typeof header === 'string' &&
			request.rawBody !== undefined &&
			verifySignature(secret, header, request.rawBody.toString('utf8'), Date.now() / 1000);

		if (!valid) {
			const response = this.getResponseObject();
			response.status(401).send('Invalid signature').end();

			return { noWebhookResponse: true };
		}

		return {
			workflowData: [this.helpers.returnJsonArray(request.body)],
		};
	}
}
