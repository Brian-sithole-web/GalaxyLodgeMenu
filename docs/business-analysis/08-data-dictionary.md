# Data dictionary

The lodge keeps one shared book on the server. Guest phones and staff browsers read that book, so an order placed on a phone is the order the kitchen sees. Staff passwords in that book are hashes. The mailbox password is not in the book.

## Invoice (food order)

| Name | Meaning | Example |
| --- | --- | --- |
| Invoice number | The business number printed in the email subject | `INVOICE-261209-4` |
| Guest email | Where stage letters are sent | The address the guest typed |
| Stage | Received, Preparing, or Completed | Received |
| Paid status | Paid or unpaid | Unpaid |
| Payment method | Cash or card | Cash |
| Dishes | Name, quantity, and price each | 2 × Forest Burger |
| Subtotal | Quantity times price, added up | Before tax and tip |
| Tax | Lodge tax percent of the subtotal | 15 percent unless Settings changed it |
| Tip | Amount the guest added, not more than the subtotal | 10.00 ZAR |
| Discount | Amount taken off, when one was stored | 0.00 ZAR |
| Total | Subtotal plus tax plus tip | Shown as `194.00 ZAR` |
| Ordered on / at | The lodge date and time the invoice was opened | `2026-12-09` and `15:10` |
| Table | The table this invoice is for, if any | Galaxy Table 5 |
| Collection place | The name in the letter. The table name, or Takeaway | Takeaway |
| Dining | Dine-in or takeaway | Takeaway |
| Language | The language of later letters for this invoice | English |
| Deleted | Hidden from the live floor and from totals when yes | No |

## Table

| Name | Meaning |
| --- | --- |
| Name | The name staff and guests see. Unique on the floor. |
| Seats | How many people the table is set for, from 1 to 20. |
| Status | Available, reserved, or occupied. |
| Live invoice | The one invoice that currently occupies the table. Empty when the table is free. |

## Menu

| Name | Meaning |
| --- | --- |
| Menu | A named card of dishes, such as the main lodge menu. |
| Category | A group inside a menu. Hidden categories are not offered to guests. |
| Dish | A sellable item, with a name, prices, and whether it is visible. |
| Modifier group | Options a dish can carry, edited on the modifiers tab. |
| Promotion | A title and details staff can show on the guest menu. |

## Feedback

| Name | Meaning |
| --- | --- |
| Rating | A whole number from 1 to 5. |
| Note | The guest’s words, up to 280 characters. |
| Guest name and email | Optional. The note can be sent with neither. |
| Table name | The table the guest said they sat at, when they chose one. |

## Lodge profile

| Name | Meaning |
| --- | --- |
| Lodge name | The name in the portal, on the guest menu, and in the order letter. |
| Tax percent | Applied to new guest orders. |
| Opening hours | Open and close time for each day of the week. |
| Cash accepted / card accepted | Which payment methods a guest may choose. |
| Card machine name | The name staff record for the card terminal. It does not charge a bank. |

## Letter

| Name | Meaning |
| --- | --- |
| To | The guest email on the invoice. |
| From | The lodge mailbox named in the server settings. |
| Subject | The stage, and for Received the invoice number. |
| Body | The stage wording, the dishes, the amounts, and the collection place. |

## Staff account

| Name | Meaning |
| --- | --- |
| Email | The address staff use to sign in. |
| Password | Stored only as a hash. Never written back to a screen. |
| Reset link | A one-hour link emailed when the mailbox is connected. |
