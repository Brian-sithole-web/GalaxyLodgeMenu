# Table management

Table Management is the lodge floor. It sits in the left navigation, under Orders. Each card is one table: available, reserved, or occupied.

The floor and the Food orders list share one record in this browser. Seating a table opens an invoice. Clearing a table frees the seats and leaves the invoice on Food orders. Deleting that invoice frees the table if the party is still marked as sitting there.

Nothing is sent to a server. The record is `galaxylodge-service` in this browser’s local storage. A different browser, or a cleared site data store, starts again from the sample floor.

The one-page structure and the action flow are in [table-management-flow.pdf](table-management-flow.pdf).

## What you see on the first visit

| Table | Seats | Status | Invoice |
| --- | --- | --- | --- |
| Galaxy Table 1 | 2 | Available | — |
| Galaxy Table 2 | 4 | Occupied | INVOICE-250122-0, 300.00 ZAR, paid and completed |
| Galaxy Table 3 | 2 | Reserved | — |
| Galaxy Table 4 | 4 | Available | INVOICE-250121-4 is in Deleted Orders and does not hold the table |
| Galaxy Table 5 | 6 | Available | — |
| Galaxy Table 6 | 4 | Available | — |

Pickup invoice INVOICE-250122-1 and delivery invoice INVOICE-250122-2 are on Food orders only. They are not sitting at a table.

## Seat a party

1. Open **Table Management**.
2. On an available or reserved table, choose **Seat guests**.
3. Email is optional. If you type one, it must be a full address.
4. Opening total is optional. Leave it blank for 0.00 ZAR, or type the amount in rand.
5. Confirm **Seat guests**.

The table turns occupied. Food orders gains a new cash, unpaid, received, dine-in invoice named with today’s date, and the delivery method is the table name. **Open order** on the card jumps to that invoice.

## Reserve, release, clear, remove

- **Reserve** holds an empty table. No invoice is created.
- **Release** returns a reserved table to available.
- **Clear table** runs when the party leaves. The table becomes available. The invoice stays on Food orders with the same table name, so the history is still readable. Marking an invoice Completed does not clear the table.
- **Remove** is only on an available table. Occupied and reserved tables stay until they are cleared or released. Older invoices keep the table name they were served under.

**Add table** needs a name that is not already on the floor (40 characters or fewer) and a seat count from 1 to 20.

## History on each table

Every table card has **History**. It opens that table’s invoice list. No QR code is shown.

The list includes:

- the party sitting there now
- invoices left behind when the table was cleared
- invoices moved to Deleted Orders

Each row links back to Food orders. Galaxy Table 2 lists INVOICE-250122-0. Galaxy Table 4 lists INVOICE-250121-4 and marks it deleted. Pickup and delivery invoices have no table, so they do not appear in a table history.

The list reads the same browser record as the floor. Removing a table drops it from the floor. Clearing a table does not remove its old invoices from History.

## From an invoice back to a table

On Food orders, open the info mark on a row. If another table is free, **Move to table** seats this invoice there. The previous table becomes available, and the delivery method changes to the new table name. A pickup or delivery invoice can be moved onto a table the same way; it becomes dine-in.

Deleting an invoice frees the table that was serving it. Restoring that invoice seats the party again when the table is still free. If another party has the table, the invoice comes back and the current party stays seated.

## Try the link

1. Seat Galaxy Table 1 with an opening total of 120.
2. Choose **Open order**. Food orders should show only that new invoice, with delivery method Galaxy Table 1.
3. Reset the filter. The invoice remains in the open list.
4. Return to Table Management and clear Galaxy Table 1. The card is available. The invoice is still on Food orders.
5. Delete that invoice. Galaxy Table 1 stays available, and the invoice moves to Deleted Orders.
