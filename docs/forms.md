# Forms

The screens where something is added or edited ("Check and save", Edit hardware, paint, piece and project) are built from the same parts, in `parts.js`. Don't write a field for them by hand.

A form is a few cards (`formCard()`) of rows, without headings in between. Every row has a small caption and, at its right, what a tap does:

| At the right   | A tap                                  | Made by                         |
| -------------- | -------------------------------------- | ------------------------------- |
| Arrow          | Leads to its question and back         | the rows of `.check`            |
| Pencil         | Types right there                      | `textRow()`                     |
| Microphone     | Speaks the note; beside it he can type | `noteField()`                   |
| Switch         | On or off                              | `switchLine()`                  |
| −1, number, +1 | Counts                                 | `countRow()`                    |
| Cross          | Takes it away: a picture, a barcode    | `pictureRow()`, `barcodeRows()` |

Order: what it is, how many, pictures, then note and numbers, "Delete" (`deleteLink()`) last and only for what is there already.

Two things stay bigger on purpose: a question with a screen of its own, such as "Specify quantity" in Find, keeps the large number, and Save keeps its height.

Smaller things typed elsewhere use the same card and rows: the pages of a material and a thickness, the saw blade, and everything about accounts (`accountRow()`, without a pencil, as the phone puts its own key there).
