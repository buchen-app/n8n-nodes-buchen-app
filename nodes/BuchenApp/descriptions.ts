import type { INodeProperties } from 'n8n-workflow';

export const BOOKING_STATUSES = [
	{ name: 'Cancelled by Business', value: 'cancelled_by_tenant' },
	{ name: 'Cancelled by Customer', value: 'cancelled_by_customer' },
	{ name: 'Completed', value: 'completed' },
	{ name: 'Confirmed', value: 'confirmed' },
	{ name: 'Declined', value: 'declined' },
	{ name: 'Expired', value: 'expired' },
	{ name: 'No-Show', value: 'no_show' },
	{ name: 'Requested', value: 'requested' },
];

export const EVENT_TYPES = [
	{
		name: 'Booking Cancelled',
		value: 'booking.cancelled',
		description: 'A booking was cancelled by the customer or the business',
	},
	{
		name: 'Booking Completed',
		value: 'booking.completed',
		description: 'The appointment is over',
	},
	{
		name: 'Booking Confirmed',
		value: 'booking.confirmed',
		description: 'The business confirmed a booking request',
	},
	{
		name: 'Booking Created',
		value: 'booking.created',
		description: 'A customer booked or requested an appointment, or the business added one',
	},
	{
		name: 'Booking Declined',
		value: 'booking.declined',
		description: 'The business declined a booking request',
	},
	{
		name: 'Booking Expired',
		value: 'booking.expired',
		description: 'A booking request expired without an answer',
	},
	{
		name: 'Booking No-Show',
		value: 'booking.no_show',
		description: 'The customer did not show up',
	},
	{
		name: 'Booking Rescheduled',
		value: 'booking.rescheduled',
		description: 'A booking was moved to a new time',
	},
];

const returnAllAndLimit = (resource: string, operation: string): INodeProperties[] => [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		displayOptions: { show: { resource: [resource], operation: [operation] } },
		default: false,
		description: 'Whether to return all results or only up to a given limit',
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		displayOptions: { show: { resource: [resource], operation: [operation], returnAll: [false] } },
		typeOptions: { minValue: 1, maxValue: 100 },
		default: 50,
		description: 'Max number of results to return',
	},
];

export const resourceProperty: INodeProperties = {
	displayName: 'Resource',
	name: 'resource',
	type: 'options',
	noDataExpression: true,
	options: [
		{ name: 'Booking', value: 'booking' },
		{ name: 'Customer', value: 'customer' },
		{ name: 'Event', value: 'event' },
		{ name: 'Service', value: 'service' },
		{ name: 'Staff Member', value: 'staff' },
	],
	default: 'booking',
};

export const bookingProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['booking'] } },
		options: [
			{
				name: 'Cancel',
				value: 'cancel',
				description: 'Cancel a booking. The customer gets the cancellation email.',
				action: 'Cancel a booking',
			},
			{
				name: 'Create',
				value: 'create',
				description: 'Create a confirmed booking. The customer gets the confirmation email.',
				action: 'Create a booking',
			},
			{
				name: 'Get',
				value: 'get',
				description: 'Get a booking by its ID',
				action: 'Get a booking',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many bookings',
				action: 'Get many bookings',
			},
		],
		default: 'create',
	},
	{
		displayName: 'Service Name or ID',
		name: 'serviceId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getServices' },
		required: true,
		displayOptions: { show: { resource: ['booking'], operation: ['create'] } },
		default: '',
		description:
			'The service to book. Courses and group sessions are not supported yet. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
	},
	{
		displayName: 'Staff Member Name or ID',
		name: 'staffId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getStaff' },
		displayOptions: { show: { resource: ['booking'], operation: ['create'] } },
		default: '',
		description:
			'Required if more than one staff member offers the service. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
	},
	{
		displayName: 'Start Time',
		name: 'startsAt',
		type: 'dateTime',
		required: true,
		displayOptions: { show: { resource: ['booking'], operation: ['create'] } },
		default: '',
		description:
			'Start of the appointment. Without a time zone offset, the time zone of the business is used. Future only, at most two years ahead.',
	},
	{
		displayName: 'Customer Name',
		name: 'customerName',
		type: 'string',
		required: true,
		displayOptions: { show: { resource: ['booking'], operation: ['create'] } },
		default: '',
	},
	{
		displayName: 'Customer Email',
		name: 'customerEmail',
		type: 'string',
		placeholder: 'name@email.com',
		required: true,
		displayOptions: { show: { resource: ['booking'], operation: ['create'] } },
		default: '',
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['booking'], operation: ['create'] } },
		default: {},
		options: [
			{
				displayName: 'Customer Phone',
				name: 'customerPhone',
				type: 'string',
				default: '',
			},
			{
				displayName: 'Note',
				name: 'note',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
				description: 'Stored as the customer message on the booking. At most 1000 characters.',
			},
		],
	},
	{
		displayName: 'Booking ID',
		name: 'bookingId',
		type: 'string',
		required: true,
		displayOptions: { show: { resource: ['booking'], operation: ['cancel', 'get'] } },
		default: '',
		description: 'The ID of the booking, for example from a trigger or a previous step',
	},
	{
		displayName: 'Additional Fields',
		name: 'cancelFields',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['booking'], operation: ['cancel'] } },
		default: {},
		options: [
			{
				displayName: 'Reason',
				name: 'reason',
				type: 'string',
				default: '',
				description: 'At most 500 characters',
			},
		],
	},
	...returnAllAndLimit('booking', 'getAll'),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		displayOptions: { show: { resource: ['booking'], operation: ['getAll'] } },
		default: {},
		options: [
			{
				displayName: 'Starts Before',
				name: 'startsBefore',
				type: 'dateTime',
				default: '',
				description: 'Only bookings that start before this time',
			},
			{
				displayName: 'Starts From',
				name: 'startsFrom',
				type: 'dateTime',
				default: '',
				description: 'Only bookings that start at or after this time',
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'multiOptions',
				options: BOOKING_STATUSES,
				default: [],
			},
			{
				displayName: 'Updated Since',
				name: 'updatedSince',
				type: 'dateTime',
				default: '',
				description: 'Only bookings changed at or after this time',
			},
		],
	},
];

export const customerProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['customer'] } },
		options: [
			{
				name: 'Create or Update',
				value: 'upsert',
				description: 'Create a new record, or update the current one if it already exists (upsert)',
				action: 'Create or update a customer',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many customers',
				action: 'Get many customers',
			},
		],
		default: 'upsert',
	},
	{
		displayName: 'Email',
		name: 'email',
		type: 'string',
		placeholder: 'name@email.com',
		required: true,
		displayOptions: { show: { resource: ['customer'], operation: ['upsert'] } },
		default: '',
	},
	{
		displayName: 'Name',
		name: 'name',
		type: 'string',
		required: true,
		displayOptions: { show: { resource: ['customer'], operation: ['upsert'] } },
		default: '',
		description: 'At most 120 characters',
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['customer'], operation: ['upsert'] } },
		default: {},
		options: [
			{
				displayName: 'Phone',
				name: 'phone',
				type: 'string',
				default: '',
				description: 'At most 40 characters',
			},
		],
	},
	...returnAllAndLimit('customer', 'getAll'),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		displayOptions: { show: { resource: ['customer'], operation: ['getAll'] } },
		default: {},
		options: [
			{
				displayName: 'Email',
				name: 'email',
				type: 'string',
				placeholder: 'name@email.com',
				default: '',
				description: 'Only the customer with this email address',
			},
			{
				displayName: 'Updated Since',
				name: 'updatedSince',
				type: 'dateTime',
				default: '',
				description: 'Only customers changed at or after this time',
			},
		],
	},
];

export const eventProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['event'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many events from the booking log',
				action: 'Get many events',
			},
		],
		default: 'getAll',
	},
	...returnAllAndLimit('event', 'getAll'),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		displayOptions: { show: { resource: ['event'], operation: ['getAll'] } },
		default: {},
		options: [
			{
				displayName: 'After Event ID',
				name: 'afterId',
				type: 'number',
				typeOptions: { minValue: 0 },
				default: 0,
				description:
					'Only events with a higher ID, sorted from old to new. Without it, the newest events come first.',
			},
			{
				displayName: 'Event Types',
				name: 'types',
				type: 'multiOptions',
				options: EVENT_TYPES,
				default: [],
			},
		],
	},
];

export const serviceProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['service'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many services with duration and price',
				action: 'Get many services',
			},
		],
		default: 'getAll',
	},
];

export const staffProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['staff'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many staff members',
				action: 'Get many staff members',
			},
		],
		default: 'getAll',
	},
];
