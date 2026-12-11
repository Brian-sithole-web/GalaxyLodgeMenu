# Order received, and the customer email

This is the workflow to test when someone asks whether a customer really receives the order.

## What “received” means

Received is the first kitchen stage. It means the lodge has the invoice and the kitchen has not yet been marked as preparing it. It does not mean the guest has already paid. Paid and unpaid are a separate field.

The invoice the kitchen sees and the letter the customer receives are the same order:

- Invoice number, for example `INVOICE-261209-4`
- Guest email
- Dishes, quantities, and line amounts
- Tax from the lodge tax percent, tip if the guest added one, and the total in rand
- Cash or card
- Table name, or Takeaway when there is no table
- Stage: Received

## Who sends the letter

The server sends the received letter at the moment the guest order is saved. The guest’s phone does not have to stay open for a second send. If the guest closes the page after placing the order, the letter has already been handed to the mailbox.

Later letters, when staff choose Preparing or Completed, are sent to the email already stored on that invoice.

## What the customer should see in the inbox

For an order placed in English, the subject is:

`We have received your order INVOICE-261209-4`

The letter then contains:

1. Galaxy Forest Lodge
2. A thank-you line that names the lodge and the invoice
3. A line that the kitchen has the order, and that the next emails will say when preparation starts and when it is ready, including the collection place
4. Each dish as quantity, name, and line amount
5. Subtotal, discount if any, tax if any, tip if any, and cash or card
6. A closing line: Received, then the total in ZAR

The same facts appear on the guest’s order-updates screen. The subject on that screen includes the invoice number. Line amounts are shown next to each dish.

Preparing and Completed use their own subjects. Those letters still list the dishes and the amounts, so the customer can match them to the original order.

## What staff should see

On Food orders, the new invoice is at the top, stage Received, with the guest email visible. The guest screen says one of these:

| Message | Meaning |
| --- | --- |
| We sent this update to the guest email | The mailbox accepted the letter for that address |
| Mail is not connected, so nothing was sent | The order is saved. The server has no mailbox settings yet |
| We could not send it | The order is saved. The mailbox refused the letter or could not be reached |

## How to test it

1. Copy `.env.example` to `.env` in the project folder and fill in the lodge mailbox. Restart the app so it reads those settings. After you create `.env`, run `chmod 600` on that file in your own terminal.
2. On a phone or at `/menu`, add a dish, type the customer email you can open, choose cash or card, and place the order.
3. Confirm the kitchen list shows that invoice as Received, with the same dishes and total.
4. Open the customer inbox, including junk mail. The subject must contain that invoice number. The body must list the dishes and the total.
5. On Food orders, change the stage to Preparing. A second letter should arrive at the same address.
6. Change the stage to Completed. A third letter should arrive and name the collection place.

A check that only looks at the kitchen screen is not enough. The customer inbox is the proof for the letter.

## When the letter cannot leave the lodge

The order is still valid. Staff prepare it from Food orders. Fix the mailbox settings and place a new test order, or move a live invoice to the next stage, to send again. The system does not silently drop the invoice because mail failed.

The mailbox password is read only on the server. It is not written into the invoice, the guest screen, or a log.
