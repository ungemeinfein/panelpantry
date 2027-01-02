# Buttons

What looks like a button, and what stays at the bottom of the screen. A new action on any screen follows this.

## How to tell a button

| Looks like                              | Is                                                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Dark, with a thin outline               | A card: something to read. In a list it opens its item, and has nothing else to tap but its dots |
| Filled, no outline (`.quiet`, `.entry`) | A button. It says what it does, usually with an icon in front                                    |
| Filled bright (`.main`)                 | The one next step of the screen. Never more than one at the bottom                               |
| Underlined words (`.link`)              | Rarely needed: edit, delete, skip a question                                                     |

A button with only an icon is filled too. Two that belong together share one filled shape, like what a list is sorted by and the arrow that turns it around, with a thin line between them, as each can be tapped by itself. What is about something else stands beside it in a shape of its own.

Another way to look at the same thing is always one such button with only an icon (`.viewswitch`), never a switch with words: cards or stack, 3D or flat, full screen. The icon shows where it leads, and its name says so (“Show as 2D drawing”). It lies in the line above a list, in the lower corner of a drawing, or beside “Close” in full screen. The bright switch with words is for what changes something, like free, reserved and used.

A number with a small i beside it is no action: a tap only explains it, so it has no filled shape.

Never put an action into a row of a card that looks like the facts beside it. The two exceptions are screens that consist of nothing but choices: the answers to a question, and "Check and save", where every line leads to its question.

## What lies over the page

Both bars, the sort menu and the small buttons on a drawing are frosted glass: what is behind shines through, blurred. Use `--glass-bar`, `--glass-pop` or `--glass-fill` together with `--frost` from the top of `styles.css`, never a see-through colour of your own. They are tuned so that text stays readable with a light board right behind it, and turn solid where the phone asks for it. Anything there to be read or answered (cards, menus and questions from below, the message with Undo) stays solid; the page behind a question is blurred instead.

## What stays at the bottom

The bar at the bottom never scrolls away. It holds only what the screen is for:

| Screen                        | At the bottom                                                                                                          |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| The page of anything in stock | Wood: free, reserved, used. Hardware and paint: nothing                                                                |
| The end of a search in Find   | One button that says where it leads, below the message with Undo, which stays there. After “I used it” also the offcut |
| A question, or a form         | Next or Save, and the way past it                                                                                      |
| A project                     | Its next step: check my stock, done                                                                                    |

Once something is saved, there is never a second thing to confirm, and only one way on. At the end of a longer way, a search or adding wood, nothing at the top leads out as well, and the phone's back button does what the button at the bottom does, never back into the questions (`found.js`). Hardware, paint and the shopping list need no such button: saving leads to the list or project by itself, where the new thing is in view. Neither does changing the state of a piece from My stock: he is one step from his list, and the switch shows the new state.

What something is stands on one card at the top of its page. Only wood folds it: the drawing comes right below, and it should be in view without scrolling. So grain, origin and dates are behind “Show all” in the last line of the card, next to “Edit”, and what was never entered is left out. A note is never folded away, and without anything to unfold there is no “Show all”. Hardware and paint have their picture above the card and only photos below it, and on a project nearly every line is needed, so they show everything at once.

Whether the state of something can be changed right there depends on how often that happens: a piece is reserved or used all the time, so its switch is at the bottom. A project changes its status once or twice in months, so the card only names it, and it is changed under Edit or behind the three dots. The same goes for hardware and paint: nobody opens a bucket every day, so how many there are is counted behind the three dots, the same menu as in the list, or under Edit.

Everything else is in the page and scrolls with it. So putting something on the shopping list is not at the bottom, as it changes nothing in the stock: hardware and paint have it as a button on their card. Wood has "Buy more" behind the three dots only, as an offcut is hardly ever bought again.
