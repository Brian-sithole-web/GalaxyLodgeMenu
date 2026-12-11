# Business rules

These rules are the ones a change must not break. If a screen and a rule disagree, the rule is the business intent and the screen should be corrected.

## Orders

| ID | Rule |
| --- | --- |
| BR-01 | A guest order needs a working email, one to forty dishes, and cash or card. |
| BR-02 | Cash can be placed only when the lodge accepts cash. Card can be placed only when the lodge accepts card. |
| BR-03 | A dish quantity is a whole number from 1 to 20. |
| BR-04 | A new guest invoice starts as Received and unpaid. |
| BR-05 | Tax is the lodge tax percent of the dish subtotal. A tip cannot be larger than the subtotal. The total is subtotal plus tax plus tip. |
| BR-06 | Two placements create two invoices, even when the email is the same. |
| BR-07 | A deleted invoice is hidden from guest updates, dashboard totals, and the live floor. It can be restored. |
| BR-08 | The guest sees invoices for the email they confirmed, and no other guest’s invoices. |

## Tables

| ID | Rule |
| --- | --- |
| BR-09 | A table name is required, unique on the floor, and at most 40 characters. Seats are a whole number from 1 to 20. |
| BR-10 | A table is available, reserved, or occupied. Occupied means one live invoice. |
| BR-11 | Seating a free or reserved table creates the dine-in invoice and occupies the table. |
| BR-12 | Clearing a table makes it available and keeps the invoice. |
| BR-13 | Deleting the live invoice frees the table. Restoring it occupies the table again when that table is free. |
| BR-14 | An invoice can be moved only onto a free table. The table it leaves becomes available. Older invoices keep the table name they had at the time. |
| BR-15 | Completing an invoice does not free the table. |

## Email

| ID | Rule |
| --- | --- |
| BR-16 | The customer address is the email stored on the invoice. Staff sign-in is never used as the recipient. |
| BR-17 | The received letter is sent by the server when the guest order is saved. |
| BR-18 | A stage letter is sent only when the stage actually changes, to a live invoice, to a working email. |
| BR-19 | A failed or unconfigured mailbox does not undo the invoice. |
| BR-20 | The received subject includes the invoice number. The collection place is the table name, or Takeaway when the order is not dine-in and has no table name. |
| BR-21 | Dish names and the lodge name are written as text in the letter, so a dish name cannot change the letter’s structure. |

## Menu and money

| ID | Rule |
| --- | --- |
| BR-22 | Guests can order dishes that are visible on a visible category. Archived or hidden dishes stay off the guest menu. |
| BR-23 | Amounts are kept to cents and shown as rand, with ZAR after the number. |
| BR-24 | Dashboard, Accounting, Reports, and Integrations ignore deleted invoices. |
| BR-25 | A customer in a period is one email address, even if that guest placed several invoices. |

## Access and secrets

| ID | Rule |
| --- | --- |
| BR-26 | Staff actions on the shared book require a staff session created by sign-in. An email sent from the browser is not proof of identity. |
| BR-27 | Passwords are stored as a hash. The mailbox password stays in the server environment. |
| BR-28 | A password reset link is emailed only for a registered account, expires after one hour, and the response does not reveal whether the email was registered. |
