import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class BuchenAppApi implements ICredentialType {
	name = 'buchenAppApi';

	displayName = 'buchen.app API';

	icon: Icon = { light: 'file:../icons/buchenapp.svg', dark: 'file:../icons/buchenapp.dark.svg' };

	documentationUrl = 'https://buchen.app/integrationen/api/en';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			description:
				'Create a key in buchen.app under Einstellungen (Settings), Verbindungen, API. The key starts with ba_ and is shown only once. The API is part of the Pro plan.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
				'Accept-Language': 'en',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://buchen.app/api/v1',
			url: '/me',
			method: 'GET',
		},
	};
}
