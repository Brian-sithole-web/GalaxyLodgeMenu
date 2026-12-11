# Use cases

Each use case has one main person, the normal path, and what must be true afterwards.

## UC-01 Place a guest order

- Person: Guest
- Starts when: The guest has at least one dish in the cart and has typed an email.
- Normal path: The guest chooses cash or card, optionally adds a tip, and places the order.
- Result: One new invoice exists at stage Received. The kitchen can see it. One received letter is addressed to that email. The guest’s cart is empty. A takeaway order names Takeaway as the collection place. A table order names that table and occupies it when the table was free.

## UC-02 Read order updates

- Person: Guest
- Starts when: The guest opens Order updates and confirms the email with Yes.
- Normal path: The screen lists live invoices for that email only.
- Result: Each invoice shows the stage wording, the dishes, the line amounts when prices were saved, and the total. Deleted invoices are not listed.

## UC-03 Advance a kitchen stage

- Person: Kitchen or floor staff
- Starts when: A live invoice is Received or Preparing.
- Normal path: Staff select the next stage on Food orders or on the table card.
- Result: The invoice shows the new stage. One letter for that stage is sent to the email already stored on the invoice. The invoice number does not change.

## UC-04 Correct payment on an invoice

- Person: Cashier
- Starts when: An invoice was recorded as the wrong method or the wrong paid state.
- Normal path: Staff change cash or card, or paid or unpaid.
- Result: Accounting, Reports, Integrations, and the dashboard use the edited invoice. This edit does not send a new customer letter.

## UC-05 Seat, move, and clear a table

- Person: Floor staff
- Starts when: A party arrives, changes table, or leaves.
- Normal path: Seat a free or reserved table, move a live invoice onto another free table, or clear the table the party left.
- Result: Only one live invoice occupies a table. The invoice keeps its history. Clear does not delete. Delete frees the table. Restore seats the party again when that table is free.

## UC-06 Publish the menu

- Person: Lodge manager
- Starts when: A dish, price, or promotion should change for guests.
- Normal path: Edit the menu, set visibility, and save a promotion if the guest menu should announce it.
- Result: Guests see the visible dishes and active promotions. Hidden or archived items stay off the guest menu.

## UC-07 Review the service period

- Person: Lodge manager
- Starts when: The manager wants today’s, this week’s, or this month’s picture.
- Normal path: Open the dashboard, Accounting, or Reports and choose the period or dates.
- Result: Totals come from live invoices only. Deleted invoices stay out. The customer count is the number of different guest emails, not the number of invoices.

## UC-08 Record guest feedback

- Person: Guest, then staff
- Starts when: The guest wants to leave a note about the meal.
- Normal path: The guest sends a rating and a note. Staff read it on Food orders.
- Result: The note is stored. When mail is connected, the lodge mailbox also receives a copy.

## UC-09 Sign in and reset a password

- Person: Staff
- Starts when: Staff need to open the portal, or can no longer use the password.
- Normal path: Register or sign in. For a forgotten password, request a reset and open the emailed link within one hour.
- Result: The portal opens only for a signed-in staff session. The reset link works once the mailbox can send it.
