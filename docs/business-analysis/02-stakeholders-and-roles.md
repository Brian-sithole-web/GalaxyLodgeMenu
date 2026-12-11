# Stakeholders and roles

## People

| Person | Interest | What they do in the system |
| --- | --- | --- |
| Guest | A correct order and a clear message when it is received, being prepared, and ready | Opens the menu from a QR code or link. No staff account. |
| Floor staff | Tables that match the parties actually seated | Seats, reserves, clears, and moves parties. Can type an email while seating. |
| Kitchen | One list of live invoices and a stage that matches the food | Moves an invoice from Received to Preparing to Completed. |
| Cashier or supervisor | Paid and unpaid totals that match the invoices | Marks cash or card, and paid or unpaid. Reads Accounting and Reports. |
| Lodge manager | The menu, tax, hours, promotions, and the name guests see | Uses Settings, Menus, Marketing, and the dashboard. |
| System owner | Guest emails and staff passwords stay private | Keeps the mailbox password in the server environment, not in the screens. |

One staff account can do every staff job. The system does not split kitchen and manager into different permissions. The split above is the business responsibility, not a separate login.

## What each role may see

| Information | Guest | Staff |
| --- | --- | --- |
| The public menu and prices | Yes | Yes |
| Their own invoices, matched by the email on the order | Yes | Yes, plus every other invoice |
| Another guest’s invoice | No | Yes |
| Feedback notes | They can send one | Yes |
| Staff password or mailbox password | No | No. A password is stored only as a hash. The mailbox password is not shown on any screen. |

## Responsibility when something goes wrong

| Situation | Who acts |
| --- | --- |
| The guest typed the wrong email | The guest places a new order with the correct email, or staff seat a corrected invoice. The letter only goes to the address stored on that invoice. |
| The kitchen has the order but the guest says no email arrived | Staff confirm the address on the invoice. If the screen says mail is not connected, the lodge mailbox settings are missing and the order is still on the kitchen list. |
| A table still shows occupied after the party left | Floor staff clear the table. Clearing does not delete the invoice. |
| An invoice was deleted by mistake | Staff restore it. If the table is still free, the party is seated again. |
