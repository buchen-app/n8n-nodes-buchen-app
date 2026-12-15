# n8n-nodes-buchen-app

n8n community nodes for [buchen.app](https://buchen.app), online booking for small businesses.
Start workflows when customers book, cancel or move appointments, and create bookings and customers
from other apps.

Verified by n8n: [buchen.app](https://n8n.io/integrations/buchenapp/) and
[buchen.app Trigger](https://n8n.io/integrations/buchenapp-trigger/) on n8n.io.

[Installation](#installation) · [Credentials](#credentials) · [Nodes](#nodes) ·
[Example workflows](#example-workflows) · [Compatibility](#compatibility) · [Resources](#resources)

## Installation

In n8n, open the nodes panel, search for **buchen.app** and select **Install**. Or open
**Settings > Community Nodes**, select **Install** and enter `n8n-nodes-buchen-app`.
See the [n8n guide for community nodes](https://docs.n8n.io/integrations/community-nodes/installation/).

## Credentials

The nodes use the buchen.app API. It is part of the Pro plan.

1. In buchen.app, open **Einstellungen (Settings) > Verbindungen > API**.
2. Create a key. It starts with `ba_` and is shown only once.
3. Enable **Darf schreiben** (write access) if the workflow creates or cancels bookings or creates
   customers. Reading works with every key.
4. In n8n, create a **buchen.app API** credential and paste the key.

n8n tests the key with `GET /me`. A key belongs to exactly one business.

## Nodes

### buchen.app Trigger

Starts a workflow within one minute of an event. The node creates a webhook in buchen.app when the
workflow is activated and deletes it when the workflow is deactivated.

| Event               | When                                                                  |
| ------------------- | --------------------------------------------------------------------- |
| Booking Created     | A customer books or requests an appointment, or the business adds one |
| Booking Confirmed   | The business confirms a booking request                               |
| Booking Declined    | The business declines a booking request                               |
| Booking Expired     | A booking request expires without an answer                           |
| Booking Cancelled   | The customer or the business cancels                                  |
| Booking Rescheduled | A booking moves to a new time                                         |
| Booking No-Show     | The customer did not show up                                          |
| Booking Completed   | The appointment is over                                               |

Every delivery is signed with HMAC-SHA256. The node checks the signature and rejects anything else
with 401. buchen.app sends only to public `https` addresses on port 443, so a self-hosted n8n needs a
public URL (`WEBHOOK_URL`). A business can have at most 10 webhooks.

The output is one event: `id`, `type`, `occurred_at`, `actor`, the `booking` with service, staff
member and customer, and for Booking Rescheduled the `previous` time.

### buchen.app

| Resource     | Operations                                                                           |
| ------------ | ------------------------------------------------------------------------------------ |
| Booking      | Create, Cancel, Get, Get Many (filter by status, start time, last change)            |
| Customer     | Create or Update (matched by email address), Get Many (filter by email, last change) |
| Event        | Get Many (filter by event type, after an event ID)                                   |
| Service      | Get Many                                                                             |
| Staff Member | Get Many                                                                             |

- **Create** books like the portal does: confirmed right away, never double-booked. The customer gets
  the confirmation email. Courses and group sessions are not supported yet.
- **Cancel** sends the cancellation email to the customer. Cancel paid bookings in the portal, refunds
  happen there.
- Times without an offset are read in the time zone of the business.
- The node can be used as a tool by the n8n AI Agent.

Errors from the API appear in n8n with their message, for example _This time is no longer available_.

## Example workflows

**New booking to Google Sheets.** buchen.app Trigger (Booking Created) > Google Sheets (Append Row)
with date, service, staff member and customer.

**Cancellation alert in Slack.** buchen.app Trigger (Booking Cancelled) > Slack (Send Message):
"{{ $json.booking.customer.name }} cancelled {{ $json.booking.service.name }} on
{{ $json.booking.starts_at }}".

**Bookings from a web form.** Form Trigger > buchen.app (Booking: Create) with service, staff member,
start time, name and email from the form.

**Daily list of open requests.** Schedule Trigger (every morning) > buchen.app (Booking: Get Many,
status Requested) > Send Email with the list.

## Compatibility

Built with `@n8n/node-cli` 1.5 and `n8n-workflow` 3.5, n8n node API version 1.

## Privacy

The API never returns answers to booking questions or uploaded files. Notes are only included if the
business enables them on the key. The business decides which tools receive its data.

## Resources

- [buchen.app on n8n.io](https://n8n.io/integrations/buchenapp/)
- [buchen.app Trigger on n8n.io](https://n8n.io/integrations/buchenapp-trigger/)
- [Setup guide in German](https://buchen.app/integrationen/n8n)
- [API documentation](https://buchen.app/integrationen/api/en)
- [n8n community nodes](https://docs.n8n.io/integrations/#community-nodes)
- Questions: dev@buchen.app

## License

[MIT](LICENSE.md)
