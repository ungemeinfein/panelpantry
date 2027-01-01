# List items

Every list in the app uses one component, `listItem()` in `src/js/list-item.js`. The rules (what goes where, what a tap does, who has three dots) are written at the top of that file. This page says which list uses what, and why the few exceptions exist.

A new list starts with `listItem()`. If something doesn't fit, extend the component or add a line with a reason below; don't write a row by hand.

| List                                                                                 | Built by          | In front  | A tap                          | Right                    | Dots |
| ------------------------------------------------------------------------------------ | ----------------- | --------- | ------------------------------ | ------------------------ | ---- |
| My stock, similar pieces, "Close, but not a match"                                   | `stockRow`        | number    | opens the piece                | drawing                  | yes  |
| My stock and Find as a stack (`deck.js`)                                             | no row            | number    | opens the piece                |                          | no   |
| My paint as a row of containers (`paint-deck.js`)                                    | no row            | name      | opens its page                 |                          | yes  |
| Reserve from my stock                                                                | `listItem`        | number    | opens, box ticks               | drawing                  | no   |
| Everything reserved                                                                  | `lineRow 'all'`   | cut label | opens, box ticks               |                          | yes  |
| Reserved, on the page of a piece                                                     | `lineRow 'piece'` | cut label | shows the options              |                          | yes  |
| Used, in My stock (`usedRow`)                                                        | `listItem`        | number    | only to read                   | amount                   | no   |
| Which did you cut?                                                                   | `lineRow 'ask'`   | cut label | ticks                          |                          | no   |
| What is left?                                                                        | `listItem`        |           | ticks                          |                          | no   |
| Write these on the offcuts, "You already have one of these", used from stock, to buy | `listItem`        |           | only to read                   | number, drawing, amount  | no   |
| Hardware, paint (`supplyRow`)                                                        | `listItem`        |           | opens its page                 | picture, colour sample   | yes  |
| Which one is it?, after scanning a barcode (`eanRow`)                                | `listItem`        |           | picks it                       | picture, colour sample   | no   |
| Is it this one?, while adding hardware or paint                                      | `twinCard`        |           | only to read; several tick one | picture, colour sample   | no   |
| Projects                                                                             | `projectRow`      |           | opens the project              | its picture              | no   |
| Parts of a project                                                                   | `partRow`         |           | opens the part                 |                          | no   |
| Shopping list, with supplies and other items                                         | `listItem`        |           | opens what it is for           | how many, in front       | yes  |
| Maintenance checklist                                                                | `taskRow`         |           | ticks                          | "Remove", while removing | no   |

## Cards or lines

- **What opens is a card of its own**, with a gap to the next: pieces, reserved cuts, hardware, paint, projects, parts, and the big cards of Find. Each card is built like the top of a piece's page: name and size, a line, then one fact to a cell. The state (reserved for, to buy) is always the strip at the bottom.
- **What is only ticked or read is a line** on a card it shares: checklist, "Which did you cut?", used pieces, and the cuts on the page of a piece. They are short and read from top to bottom.

## Why some differ

- **The shopping list opens and still has lines.** It is a plain list to read from top to bottom and to share. A tap on a line leads back to where it came from: the project, the piece, the hardware or paint (`shop.js`). What came from nowhere, a typed item or a size without a project, opens to be changed. It is an order that is put together, not a to-do list: how many to buy stands in front of each line, and that number, “Mark as bought” and “Take it off the list” are behind its three dots (`shop-line.js`). The dots of a material ask how all of it is bought, those on top are for the whole list, with sharing. What has a price comes first, with the total right below; everything else is under “Other items”.
- **The stack** (`deck.js`, on trial since 0.91) is another look at My stock, for browsing by eye. It is no list: one sheet in front with a card below it, like the one at the top of its page, the rest behind, all true to scale. Everything above it is the same as for the cards. The button for it sits at the end of the line with the sorting, small, because the cards are the usual way. The sheets are one picture (`deck-scene.js`), so everything in it is there a second time for the keyboard and screen readers: the bar is a slider that names each piece, the text is the button that opens it, and holding a sheet does what the dots beside the text do. Very faint lines on a back wall, one for each metre, from the shortest to the longest piece, give the eye something to measure by; they are decoration, the sizes stand in the text. Opening the front one doesn't change the picture: the same sheet falls over backwards into the pose of the big drawing (`flight.js`), its number still upright and in the right corner, and goes back on the way back. That is left out with reduced motion and where the page shows the cutting plan. Without WebGL 2 there are only cards. Hardware doesn't have it: it has no size or surface to recognise it by. Find has it too as soon as several fit, remembered by itself: the sheets keep the order of the sorting, show the cut in red, and what might just work comes last. Several cuts from several sheets stay cards, as there it matters how many to cut from which.
- **My paint as a row of containers** (`paint-deck.js`, since 0.100) is the same way of browsing: same button, swiping, card, holding and keyboard, all from `deck.js`. The containers are generic on purpose, white buckets, metal tins and spray cans without a cap. They differ only by kind and size, so nobody looks for one that doesn't exist; lids are never in the colour of the paint. The colour is on a printed label, as on its full screen, of the same size and with the same words on every container. No two ever touch, also not on the way (`paint-row.js`, checked by a test). Several alike stand on top of each other, up to three tins or two buckets, and spray cans close together; the card has the number. The line below is the same as for wood, with a piece for each size or place when sorted by that. Tins and cans mirror what stands beside them, worked out in `paint-scene.js` without drawing it twice. The page of a paint shows the same container above its card (`paint-page.js`), to be turned with a finger, and it moves there and back in one picture. Above 25 litres they don't get bigger, or a barrel would leave only dots of the rest.
- **No dots where a box asks something.** The box is the answer; a second menu beside it would offer the same thing twice.
- **No dots on parts.** One tap opens the screen where everything about them is changed.
- **The dots of a project** offer what is done to it as a whole: its status, its details, deleting it. Finding, reserving and cutting need its parts in view, so they are only on its page.
- **No drawing for cuts and parts.** Several cuts share one sheet; the sheet's page shows where they are.
- **The amount** is a fact like the others, and only there for more than one: “2 pieces” beside the thickness on a card, a plain “2×” at the right of a line.
- **Several alike show the number they share** (M33) and how many there are. The ending (M33-2) is only there where a line is about one of them: what is reserved, used, or the last one left.
- **The number is big at the right in "Write these on the offcuts".** It is what the screen is about.
- **Hardware and paint** say how many there are in words ("2 buckets, 1 open"), as it is what the list is about. Their facts stand side by side, as no drawing needs the room. Paint with a RAL code has a round sample of the colour beside its picture, or alone and bigger without one (`ral.js`); wood and hardware have none, as only paint is told apart by its colour.
- **Big cards** in Find (`resultCard`) and in a project (`sheetCard`) show where to cut, so the drawing is big. The text above it is `itemText()` too. A project's cards have buttons of their own instead of dots.
- **Used pieces** are only there to read: no drawing, no dots, softer colours. They have their own part below the stock, and only when the filter "Status" asks for them.
- **Everything reserved** is a screen of its own behind the filter "Status" > Reserved, as its items are cuts and not pieces of the stock.
- **Receipts** are tiles: he recognises them by the picture.

## Deleting

“Delete” is the last entry behind the three dots of wood, hardware and paint, in every list and on the page, with one question for all of them (`delete.js`). It is for what was entered by mistake: it leaves no trace in “Used” and the statistics, so the question also offers “I used it” or “It is used up”. Hardware and paint with none left go without a question. A project asks the same way and offers “It is done” instead, unless there is nothing in it. Swiping a row offers only Edit and Used, as deleting is rare. “Remove” is left for what only leaves a place: a photo, a reservation, or an item that is used up and not kept.

## What stands on top of a list

My stock, My hardware and My paint share it: `filterChips()`, `listTools()` and `sorting()` in `src/js/parts.js`, and the questions with `tickButtons()`. A change to filters, counting or sorting is a change to all three. The filters stay in one row, as wide as their words. Where they don't fit, as they grow with every answer, the row is pushed sideways and fades out where there is more. The answers on top of Find do wrap: there he has to see all he asked for. The lists differ only in what is asked:

| List        | Filters                           | Sorted by, the first at the start             |
| ----------- | --------------------------------- | --------------------------------------------- |
| My stock    | Material, Thickness, Size, Status | Material, Location, Thickness, Length, Recent |
| My hardware | Kind, Status                      | Name, Amount left, Size, Location, Recent     |
| My paint    | Colour, Type, Container, Status   | Name, Amount left, Size, Location, Recent     |
| Find        | asked before the list             | Least waste, then as My stock                 |

- **The number above the list** is how many there are to see, so identical pieces count once, in My stock and Find, as cards or as a stack. Where that differs from the number of pieces, a small i stands beside it, and a tap opens both numbers (`countButton()`, `countNote()`): there is no room for them beside the sorting. Hardware and paint already count what is listed (“2 of 3”) and have no second number, as boxes, buckets and single hinges don't add up to anything; each card says how many it is. The home screen counts pieces, as that is what he owns.
- **Search** is an icon in the bar at the top of the three lists, see `src/js/search.js`. It is for when browsing and filtering don't lead there, such as a number read off the wood, so it takes no room until it is tapped. It works within the filters that are on. Find has none: there he says what he needs.
- **Status** means something else per list, as other things can happen: wood is free, reserved or used, a bucket is unopened, open or to buy.
- **Colour** is only there for paint, and offers only the groups he has, as there are thirteen. A colour in between is in several groups, so “Red” reaches from pink to purple. Varnish, wax and oil are “Transparent”.
- **Container** is only there for paint: bucket, tin or spray can. Bucket or tin is picked by the size while it is typed (a tin up to 1 litre) and only says how it looks: both of the same size count as the same paint. A spray can has all that a bucket has, but it is another product, so its size always says what it is (“Spray can 400 ml”) where the number beside it doesn’t (“2 spray cans”), see `paintSize()` and `sizeBeside()` in `supplies.js`.
- **Projects, the shopping list and the checklist** have neither: they are short, and in the order things are done. The shopping list has one filter, by project, once there is more than one on it.

Adding works the same in all three lists: the plus at the top right, one question per screen with "Step n of m" and Cancel in the bar, "Check and save" at the end, and editing opens that same summary. “Add another” is only there for wood: a pile of offcuts shares material, thickness and location, and its number to write down comes in between. Hardware and paint have nothing to carry over, and saving leads to the list, with the plus in view. Wood asks in `screens.js` (`a_…`), hardware and paint in `supply-form.js` (`u_…`).
