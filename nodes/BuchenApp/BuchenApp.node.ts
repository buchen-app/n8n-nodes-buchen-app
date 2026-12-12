import type {
	IDataObject,
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import {
	buchenAppRequest,
	buchenAppRequestAllPages,
	buchenAppRequestEvents,
} from '../shared/transport';
import {
	bookingProperties,
	customerProperties,
	eventProperties,
	resourceProperty,
	serviceProperties,
	staffProperties,
} from './descriptions';

function filled(value: unknown): boolean {
	return value !== undefined && value !== null && value !== '';
}

function getLimit(context: IExecuteFunctions, itemIndex: number): number | undefined {
	const returnAll = context.getNodeParameter('returnAll', itemIndex) as boolean;

	return returnAll ? undefined : (context.getNodeParameter('limit', itemIndex) as number);
}

async function loadActive(
	this: ILoadOptionsFunctions,
	path: string,
): Promise<INodePropertyOptions[]> {
	const response = await buchenAppRequest.call(this, 'GET', path);
	const rows = (response.data as IDataObject[] | undefined) ?? [];

	return rows
		.filter((row) => row.is_active !== false)
		.map((row) => ({ name: String(row.name), value: row.id as number }));
}

export class BuchenApp implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'buchen.app',
		name: 'buchenApp',
		icon: { light: 'file:buchenapp.svg', dark: 'file:buchenapp.dark.svg' },
		group: ['output'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Create and cancel bookings, and read customers, services and staff in buchen.app',
		defaults: {
			name: 'buchen.app',
		},
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		usableAsTool: true,
		credentials: [
			{
				name: 'buchenAppApi',
				required: true,
			},
		],
		properties: [
			resourceProperty,
			...bookingProperties,
			...customerProperties,
			...eventProperties,
			...serviceProperties,
			...staffProperties,
		],
	};

	methods = {
		loadOptions: {
			async getServices(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				return await loadActive.call(this, '/services');
			},

			async getStaff(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				return await loadActive.call(this, '/staff');
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;
				let result: IDataObject | IDataObject[];

				if (resource === 'booking' && operation === 'create') {
					const additional = this.getNodeParameter('additionalFields', i) as IDataObject;
					const staffId = this.getNodeParameter('staffId', i, '') as string | number;
					const customer: IDataObject = {
						name: this.getNodeParameter('customerName', i) as string,
						email: this.getNodeParameter('customerEmail', i) as string,
					};

					if (filled(additional.customerPhone)) {
						customer.phone = additional.customerPhone;
					}

					const body: IDataObject = {
						service_id: this.getNodeParameter('serviceId', i),
						starts_at: this.getNodeParameter('startsAt', i) as string,
						customer,
					};

					if (filled(staffId)) {
						body.staff_id = staffId;
					}

					if (filled(additional.note)) {
						body.note = additional.note;
					}

					result = await buchenAppRequest.call(this, 'POST', '/bookings', body);
				} else if (resource === 'booking' && operation === 'cancel') {
					const bookingId = this.getNodeParameter('bookingId', i) as string;
					const fields = this.getNodeParameter('cancelFields', i) as IDataObject;
					const body: IDataObject = {};

					if (filled(fields.reason)) {
						body.reason = fields.reason;
					}

					result = await buchenAppRequest.call(
						this,
						'POST',
						`/bookings/${encodeURIComponent(bookingId)}/cancel`,
						body,
					);
				} else if (resource === 'booking' && operation === 'get') {
					const bookingId = this.getNodeParameter('bookingId', i) as string;
					const response = await buchenAppRequest.call(
						this,
						'GET',
						`/bookings/${encodeURIComponent(bookingId)}`,
					);
					result = (response.data as IDataObject | undefined) ?? {};
				} else if (resource === 'booking' && operation === 'getAll') {
					const filters = this.getNodeParameter('filters', i) as IDataObject;
					const qs: IDataObject = {};

					if (Array.isArray(filters.status) && filters.status.length > 0) {
						qs.status = filters.status.join(',');
					}

					if (filled(filters.startsFrom)) qs.starts_from = filters.startsFrom;
					if (filled(filters.startsBefore)) qs.starts_before = filters.startsBefore;
					if (filled(filters.updatedSince)) qs.updated_since = filters.updatedSince;

					result = await buchenAppRequestAllPages.call(this, '/bookings', qs, getLimit(this, i));
				} else if (resource === 'customer' && operation === 'upsert') {
					const additional = this.getNodeParameter('additionalFields', i) as IDataObject;
					const body: IDataObject = {
						name: this.getNodeParameter('name', i) as string,
						email: this.getNodeParameter('email', i) as string,
					};

					if (filled(additional.phone)) {
						body.phone = additional.phone;
					}

					result = await buchenAppRequest.call(this, 'POST', '/customers', body);
				} else if (resource === 'customer' && operation === 'getAll') {
					const filters = this.getNodeParameter('filters', i) as IDataObject;
					const qs: IDataObject = {};

					if (filled(filters.email)) qs.email = filters.email;
					if (filled(filters.updatedSince)) qs.updated_since = filters.updatedSince;

					result = await buchenAppRequestAllPages.call(this, '/customers', qs, getLimit(this, i));
				} else if (resource === 'event' && operation === 'getAll') {
					const filters = this.getNodeParameter('filters', i) as IDataObject;
					const returnAll = this.getNodeParameter('returnAll', i) as boolean;
					const qs: IDataObject = {};

					if (Array.isArray(filters.types) && filters.types.length > 0) {
						qs.type = filters.types.join(',');
					}

					if (filled(filters.afterId)) qs.after_id = Number(filters.afterId);

					const limit = returnAll ? 0 : (this.getNodeParameter('limit', i) as number);
					result = await buchenAppRequestEvents.call(this, qs, returnAll, limit);
				} else if (resource === 'service' && operation === 'getAll') {
					const response = await buchenAppRequest.call(this, 'GET', '/services');
					result = (response.data as IDataObject[] | undefined) ?? [];
				} else if (resource === 'staff' && operation === 'getAll') {
					const response = await buchenAppRequest.call(this, 'GET', '/staff');
					result = (response.data as IDataObject[] | undefined) ?? [];
				} else {
					throw new NodeOperationError(
						this.getNode(),
						`The operation "${operation}" is not supported for "${resource}"`,
						{ itemIndex: i },
					);
				}

				const executionData = this.helpers.constructExecutionMetaData(
					this.helpers.returnJsonArray(result),
					{ itemData: { item: i } },
				);
				returnData.push(...executionData);
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: error.message }, pairedItem: { item: i } });
					continue;
				}

				if (error.context) {
					error.context.itemIndex = i;
				}

				throw new NodeOperationError(this.getNode(), error, { itemIndex: i });
			}
		}

		return [returnData];
	}
}
