# Functional requirements

An identifier is stable. A later change should refer to the identifier rather than renumber the list.

## Guest ordering

| ID | Requirement |
| --- | --- |
| FR-01 | A guest can open the menu without an account. |
| FR-02 | A guest can search dishes, change quantities, and see the cart total before placing the order. |
| FR-03 | Place order requires a working email, at least one dish, and a payment method the lodge currently accepts. |
| FR-04 | Each placed cart becomes its own invoice. A second scan does not add dishes onto someone else’s invoice. |
| FR-05 | A new guest invoice starts at Received and is visible to staff on the shared book. |
| FR-06 | The guest order-updates screen shows live invoices for the confirmed email only. |
| FR-07 | A guest can send feedback with a rating from 1 to 5 and a note. |

## Order letter

| ID | Requirement |
| --- | --- |
| FR-08 | Saving a guest order sends one received letter to the email stored on that invoice. |
| FR-09 | The received letter includes the invoice number in the subject, a thank-you line, the dishes with line amounts, tax and tip when they are above zero, the payment method, the total, and the collection place. |
| FR-10 | Takeaway with no table is named Takeaway. A dine-in order uses the table name. |
| FR-11 | The letter uses the language the guest was using when the order was placed. |
| FR-12 | Moving a live invoice to Preparing or Completed sends that stage to the same email. |
| FR-13 | If the mailbox is not configured, or the mailbox rejects the letter, the invoice remains saved and the screen says so. |
| FR-14 | The letter is sent to the customer address on the invoice, not to the staff member who is signed in. |

## Floor and kitchen

| ID | Requirement |
| --- | --- |
| FR-15 | Staff can add, rename, reserve, release, seat, clear, and remove tables, within the seat and name rules. |
| FR-16 | Staff can filter invoices, open the dish list, copy the invoice number, change payment and stage, delete, restore, and move an invoice to a free table. |
| FR-17 | A table history page lists the invoices that pointed at that table. |

## Menu, money, and lodge profile

| ID | Requirement |
| --- | --- |
| FR-18 | Staff can edit menus, categories, dishes, prices, modifiers, visibility, and the archive. |
| FR-19 | The dashboard, Accounting, Reports, and Integrations calculate from the same live invoices. |
| FR-20 | Staff can set the lodge name, tax percent, weekly hours, promotions, and whether cash and card are accepted. |
| FR-21 | Guest screens and staff screens can switch among the eight supported languages. |

## Access

| ID | Requirement |
| --- | --- |
| FR-22 | Portal pages that change the lodge require a staff session. The session is not taken from an email typed in the browser. |
| FR-23 | Staff can register, sign in, sign out, and reset a password by email when the mailbox is connected. |
| FR-24 | Order letters are limited so one browser cannot use the lodge mailbox as an open sender. The received letter sent while the order is saved is the one letter for that placement. |
