# Workflows

Each workflow is the path a person actually walks. The result at the end is the business result, not a screen name.

## 1. Guest places an order

1. The guest opens the menu from the lodge QR code, a copied link, or Open app. No sign-in.
2. The guest chooses dishes and quantities. Each scan keeps its own cart.
3. The guest types the email that should receive the updates, chooses cash or card, and may add a tip.
4. The guest places the order.
5. The system saves one new invoice at the top of the kitchen list. Its stage is Received. Its invoice number looks like `INVOICE-261209-3`.
6. If the order was opened from a free table, that table becomes occupied for this invoice. An order with no table is takeaway.
7. The system sends one received letter to the email on that invoice. The letter names the invoice, the dishes and line amounts, tax and tip when they apply, how the guest is paying, and where to collect it.
8. The guest sees the same stage on the order-updates screen, and a line that says whether the letter was sent.

If the mailbox is not set up, steps 1 to 6 still happen. The guest is told that the update is saved and that nothing was sent. The kitchen still has the order.

## 2. Kitchen moves the order

1. Staff open Food orders or the table card.
2. Staff change the stage from Received to Preparing, or from Preparing to Completed.
3. The invoice keeps the same number, the same dishes, and the same customer email.
4. The system sends that new stage to the same email.
5. Preparing tells the customer the kitchen is making the order. Completed tells the customer it is ready and where to collect it.
6. Completing an invoice does not free the table. Floor staff clear the table when the party leaves.

Changing pay status, or moving the invoice to another free table, does not by itself send another letter. A letter is sent when the stage changes, and when the guest first places the order.

## 3. Floor seats a party

1. Staff open Table management.
2. Staff add a table with a name and a seat count from 1 to 20, or use a table already on the floor.
3. A free or reserved table can be seated. Staff may type a guest email and an opening total.
4. Seating creates a dine-in invoice and marks the table occupied.
5. If the email is a real address, the received letter goes to that guest.
6. Staff can reserve a free table without an invoice, release a reservation, or clear an occupied table when the party leaves. The invoice remains.

A table with a live invoice cannot be removed. Two tables cannot share one live invoice.

## 4. Staff maintain the menu

1. Staff open Menus.
2. Staff create or edit a menu, its categories, and its dishes, including price and whether the guest can see the dish.
3. Modifier groups are edited on the modifiers tab. Menus that are no longer offered can be archived.
4. Marketing shows the dishes that are currently visible, and the promotions staff choose to show on the guest menu.
5. The next time a guest opens the menu, those dishes are the ones they can order.

## 5. Money for the service period

1. Each invoice stores cash or card, paid or unpaid, a discount if one was applied, tax from the lodge tax percent, and any tip.
2. Accounting totals those open invoices for the dates staff choose. Paid and unpaid both stay visible, so a sale is not confused with money already received.
3. Reports show the same invoice totals.
4. Integrations split the same invoices into cash and card, and stores the card machine name.
5. The dashboard uses the same invoices for order count, revenue, and customer count. A customer is a distinct email on a live invoice.

Deleting an invoice removes it from these totals. Restoring it brings it back. Clearing a table does not.

## 6. Guest sends feedback

1. The guest opens Feedback on the menu, enters a note, a rating from 1 to 5, and optionally a name, email, and table.
2. The note is saved on the lodge book.
3. When the mailbox is connected, a copy is sent to the lodge mailbox, not to other guests.
4. Staff read feedback from Food orders and see the count on the dashboard.

## 7. Staff account

1. A new staff member registers with an email and a password of at least 8 characters.
2. Later visits use Sign in. Sign out ends that browser’s staff session.
3. Forgot password emails a link when the mailbox is connected and the email is a registered account. The link lasts one hour.
4. The reply does not reveal whether an unknown email is registered.

## 8. Lodge profile

1. Staff open Settings.
2. Staff can rename the lodge, set the tax percent, and set opening and closing times for each day.
3. Stores, the guest menu, the dashboard, and the order letter use that lodge name.
