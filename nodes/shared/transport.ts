import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

export const BASE_URL = 'https://buchen.app/api/v1';

const PAGE_SIZE = 100;

type Context = IExecuteFunctions | IHookFunctions | ILoadOptionsFunctions;

export async function buchenAppRequest(
	this: Context,
	method: IHttpRequestMethods,
	path: string,
	body?: IDataObject,
	qs?: IDataObject,
): Promise<IDataObject> {
	const options: IHttpRequestOptions = {
		method,
		url: `${BASE_URL}${path}`,
		json: true,
		headers: { Accept: 'application/json' },
	};

	if (body !== undefined && Object.keys(body).length > 0) {
		options.body = body;
	}

	if (qs !== undefined && Object.keys(qs).length > 0) {
		options.qs = qs;
	}

	try {
		const response = (await this.helpers.httpRequestWithAuthentication.call(
			this,
			'buchenAppApi',
			options,
		)) as IDataObject | undefined;

		return response ?? {};
	} catch (error) {
		throw new NodeApiError(this.getNode(), error as JsonObject);
	}
}

/**
 * Reads a list that pages with "next" and "after" (bookings, customers).
 * Without a limit it reads every page.
 */
export async function buchenAppRequestAllPages(
	this: IExecuteFunctions,
	path: string,
	qs: IDataObject,
	limit?: number,
): Promise<IDataObject[]> {
	const results: IDataObject[] = [];
	let after: string | undefined;

	do {
		const pageQs: IDataObject = { ...qs, limit: PAGE_SIZE };

		if (limit !== undefined) {
			pageQs.limit = Math.min(PAGE_SIZE, limit - results.length);
		}

		if (after !== undefined) {
			pageQs.after = after;
		}

		const response = await buchenAppRequest.call(this, 'GET', path, undefined, pageQs);
		results.push(...((response.data as IDataObject[] | undefined) ?? []));

		const next = response.next;
		after = typeof next === 'string' && next !== '' ? next : undefined;
	} while (after !== undefined && (limit === undefined || results.length < limit));

	return limit === undefined ? results : results.slice(0, limit);
}

/**
 * Reads events. With returnAll it starts at afterId (or 0) and follows has_more.
 */
export async function buchenAppRequestEvents(
	this: IExecuteFunctions,
	qs: IDataObject,
	returnAll: boolean,
	limit: number,
): Promise<IDataObject[]> {
	if (!returnAll) {
		const response = await buchenAppRequest.call(this, 'GET', '/events', undefined, {
			...qs,
			limit,
		});

		return (response.data as IDataObject[] | undefined) ?? [];
	}

	const results: IDataObject[] = [];
	let afterId = typeof qs.after_id === 'number' ? qs.after_id : 0;
	let hasMore = true;

	while (hasMore) {
		const response = await buchenAppRequest.call(this, 'GET', '/events', undefined, {
			...qs,
			after_id: afterId,
			limit: PAGE_SIZE,
		});
		const page = (response.data as IDataObject[] | undefined) ?? [];
		results.push(...page);

		hasMore = response.has_more === true && page.length > 0;

		if (page.length > 0) {
			afterId = page[page.length - 1].id as number;
		}
	}

	return results;
}
