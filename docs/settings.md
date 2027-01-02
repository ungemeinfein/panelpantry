# Settings and the pages behind the menu

These pages are used rarely and in peace, so they don't follow the rule of very big buttons: rows are 56 px high, in cards, sorted into groups. The everyday screens (home, Find, Add, the lists) keep their big buttons.

## The main menu

A panel over the whole screen (`menuHtml()` in `menu.js`). Big at the top: the parts of the app. Small at the bottom: App settings and the account. A new entry only belongs in the menu if it is a part of the app of its own; everything technical goes into App settings.

## Which control

All in `settings.js`:

| For                               | Use           | Looks like                                                                                 |
| --------------------------------- | ------------- | ------------------------------------------------------------------------------------------ |
| On or off                         | `switchRow()` | A switch at the right. The label says what is there when it is on                          |
| One of several                    | `linkRow()`   | The present answer and an arrow; it opens a page with `choiceRow()`s, with pictures if any |
| A page of its own                 | `linkRow()`   | An arrow                                                                                   |
| Something that happens right away | `setRow()`    | No arrow, a line below says what it does                                                   |

`settingSwitch()`, the wide switch with two or three halves, is not for settings. It changes the view of what is right below it, such as the cutting plan or the chart in Statistics.

## Order

What changes results first (saw blade, materials), then what can be lost (backup), then looks. The newest setting does not simply go to the end.

Language is the exception: a card of its own at the bottom, above only the privacy page, because it is set once, and easy to find for somebody who can't read the rest. The other language's own word stands below it. Guests have it too, and the pages before signing in have a link to the other language.

## Lists that can be edited

Locations, sheet sizes and the maintenance checklist take a line away with a cross at its right (`crossButton()`), as the forms do. What takes away the whole thing a page is about is an underlined word at its end (`deleteLink()`).

## Nothing there yet

Every list with nothing in it, or nothing left of it, shows `blankHtml()`: its icon and one line, nothing to explain. Only Find has its own, as it also says why nothing fits.
