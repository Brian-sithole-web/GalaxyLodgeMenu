# How orders and tables stay together

Food orders and Table Management are two screens on one record. The record is the `LodgeService` type in `src/lib/lodgeService.ts`: a list of `DiningTable` and a list of `FoodOrder`.

`readLodgeService` loads it from local storage under the key `galaxylodge-service`. The first visit writes the sample floor. `writeLodgeService` saves it. `useLodgeService` in `src/components/floor/useLodgeService.ts` is the hook both screens use. It loads after the page is in the browser, so the server render and the first client render stay empty and then fill in together.

The live party at a table is `DiningTable.orderId`. `FoodOrder.tableId` and `FoodOrder.deliveryLabel` remember which table the invoice was for, including after the party has left. `liveOrderForTable` is the read that a floor card uses. It ignores a deleted invoice.

## Commands

These functions live in `src/lib/lodgeService.ts`. Each one returns the next record. A bad name, seat count, email, or amount returns the same record and changes nothing.

| Function | Kind | What it keeps in step |
| --- | --- | --- |
| `addDiningTable` | command | Appends an available table. Rejects a blank name, a duplicate name, a name over 40 characters, or a seat count outside 1–20. |
| `removeDiningTable` | command | Drops a table that has no live invoice. Invoices that pointed at it keep their label and lose `tableId`. |
| `renameDiningTable` | command | Renames the table and the live invoice’s delivery label. Older invoices keep the old name. |
| `reserveDiningTable` | command | Available table becomes reserved. No invoice. |
| `releaseDiningTable` | command | Reserved table becomes available. |
| `seatDiningTable` | command | Free or reserved table becomes occupied and a new dine-in invoice is inserted at the top of Food orders. |
| `clearDiningTable` | command | Occupied table becomes available and `orderId` is cleared. The invoice stays. |
| `moveFoodOrderToTable` | command | Frees the invoice’s current table, occupies the chosen free table, and rewrites the invoice as dine-in under the new name. |
| `patchFoodOrder` | command | Changes payment method, paid status, progress, email, or total. Completing an invoice does not free the table. |
| `deleteFoodOrder` | command | Marks the invoice deleted and frees the table whose `orderId` is that invoice. |
| `restoreFoodOrder` | command | Clears the deleted flag. If `tableId` still points at a free table, that table is occupied again. |
| `ordersForTable` | query | Reads every invoice with that `tableId`, newest first. This is the History list on a table card. |
| `tableAuditPath` | helper | Builds `/portal/tables/{id}/audit`, the address the History link opens. |

`TableAuditBoard` in `src/components/floor/TableAuditBoard.tsx` is that history screen. `TableAuditPage` in `src/app/portal/tables/[tableId]/audit/page.tsx` only passes the table id from the URL into that board. The floor does not draw a QR code.

`TableManagementBoard` in `src/components/floor/TableManagementBoard.tsx` is the floor screen. Its handlers call these commands and then `saveLodgeService`. `FoodOrdersBoard` in `src/components/orders/FoodOrdersBoard.tsx` uses the same hook for status changes, delete, restore, and move.

`OrdersPage` (`src/app/portal/orders/page.tsx`) and `TablesPage` (`src/app/portal/tables/page.tsx`) only render those screens. The signed-in shell already wraps both routes.

## What is not stored

Passwords, session tokens, and the service-role key are not part of this record. A guest email is stored only when staff type one while seating. It stays in this browser with the rest of the floor.

There is no database table and no API route for this yet. When a server is added, these commands are the place to keep the same rules: one invoice is the live check for a table, clearing is not deleting, and deleting frees the table.
