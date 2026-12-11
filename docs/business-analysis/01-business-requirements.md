# Business requirements

## Purpose

Galaxy Lodge Menu is the working system for one lodge restaurant. Guests order from a phone. The kitchen and the floor see the same invoices. The customer who placed the order receives an email at each stage: received, preparing, and ready.

The business problem this solves is a split between the guest and the kitchen. A guest at a table, or collecting a takeaway, should not have to ask staff whether the order was received. Staff should not keep a second list that can drift away from the invoice.

## Business goals

1. A guest can open the menu without an account, choose dishes, and place one order for that visit.
2. The kitchen sees that order as soon as it is placed, marked Received.
3. The customer receives one email for that received order, at the address typed on the order, with the invoice number, the dishes, the amounts, and where to collect it.
4. Staff can move the same invoice to Preparing and then to Completed. Each move emails the same customer.
5. Tables, payments, tax, tips, feedback, and the dashboard all read those same invoices.
6. Staff sign in with their own account. A guest does not see other guests’ orders, and does not see staff passwords.

## Scope that is in use today

| Area | Business outcome |
| --- | --- |
| Guest menu | Home, menu, cart, place order, order updates, feedback |
| Food orders | The kitchen list: find an invoice, see the dishes, change pay status and kitchen stage, delete or restore, move to a table |
| Table management | Add a table, reserve it, seat a party, clear it, and open that table’s invoice history |
| Menus | Create menus, dishes, prices, modifiers, visibility, and an archive |
| Dashboard | Orders, sales, customers, QR scans, and most-sold dishes for today, this week, this month, or all |
| Accounting | Sales, discounts, tax, and tips for a date range, with a download of the chart |
| Stores | The lodge name and the tables on the floor |
| Marketing | Promotions, and the dishes currently visible to guests |
| Reports | Invoice totals and the open list |
| Integrations | Cash versus card, and the card machine name |
| Settings | Lodge name, tax percent, opening hours, and the signed-in email |
| Accounts | Register, sign in, sign out, and reset a forgotten password by email when the mailbox is connected |

## Out of scope for the current book

The system does not take a card payment from the guest’s bank. Card on an invoice means the guest chose to pay by card, and staff mark the invoice paid. There is no separate delivery-driver product, no multi-restaurant chain login, and no printed kitchen ticket.

## Success for the business

A service period is successful when every placed order appears once on the kitchen list, the table it belongs to is occupied while that party is seated, and the customer’s inbox has the received letter for the email they typed. Later stage letters follow only when staff move that same invoice.
