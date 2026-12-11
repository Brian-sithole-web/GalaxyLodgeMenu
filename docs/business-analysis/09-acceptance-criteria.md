# Acceptance criteria

A change is finished only when the matching checks pass. For the customer email, the inbox is part of the check. A kitchen screen by itself is not.

## Guest order and received letter

| ID | Given | When | Then |
| --- | --- | --- | --- |
| AC-01 | The lodge accepts cash, and the mailbox is connected | A guest places one dish with a working email | One invoice is saved at Received, and one letter is accepted for that email |
| AC-02 | AC-01 | The customer opens the letter | The subject contains the invoice number. The body names each dish, the line amount, the total in ZAR, cash or card, and Takeaway or the table name |
| AC-03 | The same order is on the guest update screen | The guest confirms that email | The screen shows the same invoice number, dishes, line amounts, and Received total |
| AC-04 | The mailbox settings are empty | A guest places an order | The invoice is still Received on the kitchen list, and the guest is told that nothing was sent |
| AC-05 | The guest email is incomplete, such as `name@lodge` | The guest tries to place the order | No invoice is created and no letter is sent |
| AC-06 | The cart is empty | The guest tries to place the order | No invoice is created |

## Later stages

| ID | Given | When | Then |
| --- | --- | --- | --- |
| AC-07 | A live invoice has a working email | Staff set the stage to Preparing | The customer receives a preparing letter for the same invoice number |
| AC-08 | That invoice is Preparing | Staff set the stage to Completed | The customer receives a ready letter that names the collection place |
| AC-09 | Staff mark the invoice paid, or change cash to card, without changing the stage | The invoice is saved | Totals update, and no extra stage letter is sent |
| AC-10 | Staff set the stage to the stage it already has | The control is used | No second letter is sent |

## Floor

| ID | Given | When | Then |
| --- | --- | --- | --- |
| AC-11 | A table is free | A guest order names that table | The table becomes occupied by the new invoice |
| AC-12 | A table is occupied | Staff clear it | The table is available and the invoice remains |
| AC-13 | A live invoice is deleted | The floor refreshes | The table that was holding it is available |
| AC-14 | A deleted invoice is restored and its table is free | Staff restore it | The table is occupied again |

## Money and access

| ID | Given | When | Then |
| --- | --- | --- | --- |
| AC-15 | Two live invoices share one email | The dashboard counts customers | That email counts as one customer |
| AC-16 | An invoice is deleted | Accounting or Reports is opened | That invoice is outside the totals |
| AC-17 | The browser is signed out | Someone opens the staff lodge book | The book is refused until sign-in |
| AC-18 | A guest confirms an email | Order updates load | Invoices for other emails are not shown |

## Record of the received-letter check

When this pack was written, the received path was checked against a local mailbox standing in for the customer:

- A guest order was placed through the same save used by the menu.
- The mailbox accepted one letter.
- The letter was addressed to the email on the order.
- The subject contained the invoice number.
- The body contained the dish, the line amount, the tax, the tip, the total, Cash, and Takeaway.

That check proves the lodge hands the received letter to the customer address. A personal inbox still receives it only after `.env` contains the lodge’s real mailbox and the app is restarted.
