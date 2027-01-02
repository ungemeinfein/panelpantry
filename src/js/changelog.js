// The version in the small print of the home screen, and behind it what changed, for whoever tests the app.
// Every update adds its entry on top, in the same commit: the last part of the number goes up for a repair or a small change (0.9.1),
// the middle one for something new (0.10). One line per change, small ones too: where to find it, and what should happen.
// The page is public: nobody's name, nothing private.
// [version, when it went out (Berlin time), changes], the newest first
const RELEASES = [
  [
    '0.128',
    '2 Jan 2027, 13:05',
    [
      'The page of a piece of wood has one card instead of two. Grain, origin and when it was added or edited are behind “Show all” at its lower edge, and “Show less” hides them again.',
      'A note stays in view without “Show all”. What was never entered is left out, instead of a dash.',
      '“Edit” stands at the right of the same line. After editing, the card is as open or closed as before.',
    ],
  ],
  [
    '0.127',
    '2 Jan 2027, 12:25',
    [
      'A list with nothing in it shows what it is about in the middle of the page, the same way for stock, hardware, paint, projects, receipts, bookmarked colours, reservations and the shopping list.',
      'Materials and locations: the page of a material has one row per thickness with its price, and the sheet sizes in the same kind of list. Prices and product numbers are typed in the same cards as everywhere else.',
      'Something is taken out of a list with a cross, also in the maintenance checklist and for locations.',
      'Signing in, accepting an invitation, “Another width” for the saw blade and deleting the account use the same cards too.',
      'Hardware and paint: the picture lines up with the card above it, and “2 days ago” stays on one line.',
      'Project: “Edit” stands at the right, as on the page of a piece, and the title bar says “Edit project” or “New project”.',
      'Remarks below a setting and the dates on this page are smaller. Underlined words start exactly where everything else does.',
      'In German, “Abbrechen” no longer touches the title beside it.',
    ],
  ],
  [
    '0.126',
    '2 Jan 2027, 09:30',
    [
      'Editing hardware, paint, wood and projects looks the same everywhere now, and so does “Check and save”: cards of rows, each with a small caption. An arrow at the right leads to a question, a pencil means type it here.',
      'The quantity and its −1 and +1 are on one line, with “Already open” right below for boxes, buckets, tins and cans.',
      'Pictures are small previews beside each other, each with a cross to take it away. “Camera” and “Gallery” are there for wood and projects too.',
      'Note, item number and barcode share one card. A tap anywhere on a row starts typing, and the row lights up.',
      'A piece of wood and a project can also be deleted while editing them, at the very bottom, as hardware and paint already could.',
      '“Remember this size as a full sheet” is a switch below “Reclaimed”.',
    ],
  ],
  [
    '0.125.2',
    '1 Jan 2027, 22:24',
    [
      'The drawings on “What is it?” for hardware are proper technical drawings now: each part is drawn from a model in real measures, so perspective and holes are right.',
    ],
  ],
  [
    '0.125.1',
    '1 Jan 2027, 21:04',
    [
      'The drawings on “What is it?” for hardware are fine line drawings now, as in a technical handbook, instead of coloured ones.',
    ],
  ],
  [
    '0.125',
    '1 Jan 2027, 17:56',
    [
      'Bolts are a type of their own beside screws and nails, written as M6 × 30. They have a flat tip in all drawings, and their thread pitch can be entered.',
      '“What is it?” has a small drawing for each kind of hardware.',
      'An open box of screws stands on end with its hatch up, and single screws lie in it. They also lie behind the window, which is clear film now and mirrors the light as the box turns.',
      'Longer wood screws have a smooth part below the head in all drawings, as most of them do. Short ones and bolts are threaded all the way.',
      'The small box in the list is turned a little, so its side is seen.',
      'A tap on the drawing of a box shows a screw in real size too. Dragging still turns it.',
    ],
  ],
  [
    '0.124',
    '1 Jan 2027, 17:40',
    [
      'My hardware is sorted by “Length” or by “Thickness” now, instead of by “Size”, which was the length all along. Screws of the same length are in order of their thickness, and the other way round. Hinges and other things without a length come last, whichever way round.',
      'Checking the size of the screen with a bank card: the handle and all buttons are above the card now, so it doesn’t cover them. The way there, “Size off?”, is only a small link below “Close”.',
    ],
  ],
  [
    '0.123.1',
    '1 Jan 2027, 17:35',
    [
      'The thread of the screws winds the right way round now, in the close-up, in real size and on the box. Before, they were all left-handed.',
    ],
  ],
  [
    '0.123',
    '1 Jan 2027, 17:29',
    [
      '“Real size” below the picture of a box of screws or nails fills the screen with one of them, as large as it really is, with a ruler beside it and its head from above. Hold one against it to compare. It is there as soon as length and thickness are entered.',
      'Common phones are recognised, so it fits right away. On others it asks once to lay a bank card on the screen and to move a line until it fits. “Size off?” leads there too.',
      'Screws are golden in all drawings, as most wood screws are. Where the name says so, they look like stainless steel (also A2 and A4), zinc-plated, brass, copper or black. Nails are plain steel.',
      'A screw that is longer than the screen is moved up and down. Length and thickness are exact, the width of the head is the usual one for that thickness.',
    ],
  ],
  [
    '0.122',
    '1 Jan 2027, 17:13',
    [
      'Beside the box of screws there is a close-up of one screw in a circle, with the shape of its head and its drive. A thick screw is a little larger in it than a thin one, and a finger turns it together with the box. It is there as soon as the head or the drive is entered: with the drive alone you look at it from above.',
      'The same close-up is on the small picture in My hardware.',
    ],
  ],
  [
    '0.121',
    '1 Jan 2027, 17:10',
    [
      'The page of a box of screws or nails shows the box in 3D, and a finger turns it. Its label has the size, the shape of the head, the drive and how many are in it, and in the window you see the screws. Several boxes stand together, and an opened one has its lid up.',
      'The box is plain cardboard, and green when the name says Spax.',
      '“How many in one box” can be added beside length and thickness. It is optional. It decides, together with the size of the screws, whether the box is drawn small, middle or large.',
      'In My hardware the box is a small picture on the card of each of them, unless there is a photo. Hinges, handles and other single pieces stay without a drawing.',
    ],
  ],
  [
    '0.120.1',
    '1 Jan 2027, 16:55',
    [
      'The colour fan always opens as a fan from the home screen, also when it was left as tiles. The tiles are one tap away, and coming back from a colour still leads to what it was opened from.',
      'The buttons for the colours, such as Reds, are above the fan too, and a tap turns it there. So the button that switches between fan and tiles stays in its place. Switching from a group to the fan shows it turned to that group.',
      'In a bookmarked colour, the switch “Bookmarked / All colours” is gone. A small fan beside the bookmark is the one way out: you stay on the same colour and swipe through all of them from there. Then the button is gone, until you open a bookmarked colour again.',
      'The icon of the colour fan has two separate strips now, held together by the pin.',
    ],
  ],
  [
    '0.120',
    '1 Jan 2027, 16:38',
    [
      'Adding hardware starts with “What is it?”: screws or nails, hinges, handles, drawer runners, magnets, wheels, brackets or something else. It takes the place of “How do you count it?”, so it is not a tap more.',
      'Screws can have a head (countersunk, round, washer and so on) and a drive (Torx, Pozidriv, Phillips and so on), each with a small drawing. Both can be left open with Next.',
      'A switch above the size makes it nails instead of screws. Then head and drive are not asked at all.',
      'My hardware has filters for Kind, Head and Drive, and the search finds all three. Head and drive are only there as long as there can be screws on the list.',
      'The kind, head and drive are on the card, the page, the shopping list and the shared picture. A kind that the name says already is not repeated in the list.',
      'Hardware from before has no kind yet and is “Not entered” in the filter. Edit > Kind adds it. Boxes are screws, as before.',
      'German: the title while adding hardware no longer runs into “Abbrechen”.',
    ],
  ],
  [
    '0.119',
    '1 Jan 2027, 16:40',
    [
      'Bookmarked colours have a page of their own, with its title. It opens from the bookmark in the title bar of the colour fan, beside the search. The button “Saved” beside the switch between fan and tiles is gone. Everywhere it says “bookmarked” now, no longer “saved”.',
      'The white part of a colour in full screen is always of the same height, with or without “In stock” and however long the names are, so nothing jumps while swiping.',
      'In a bookmarked colour, a switch below it chooses what you swipe through: “Bookmarked” or “All colours”. You stay on the same colour in the same view. It replaces the fan icon there, which led to the fan instead. The same after searching or picking a group.',
      'The icon of the colour fan has two strips like a V, and a smaller dot.',
      'In the newest Chrome, Close could do nothing for a moment the first time a colour was opened, because the hint with the moving card shifted the row.',
    ],
  ],
  [
    '0.118',
    '1 Jan 2027, 16:25',
    [
      'Changing the type of a paint loses nothing while you edit. A colour, wood tone or sheen that the new type can’t have comes back when you switch to one that can, for example from lacquer to clear lacquer and back.',
      'What the new type can’t have is named below the answers before you save: “Removed when you save: RAL 3001 Signal red”. Only saving removes it.',
      'A RAL colour stays when a paint becomes a stain, as some stains are mixed by RAL. Under Colour it can be changed to a wood tone.',
    ],
  ],
  [
    '0.117.3',
    '1 Jan 2027, 16:18',
    [
      'Pieces in the 3D row fill the space they have: the biggest one reaches up to the top, and what is beside it is still true to scale. Before, a wide empty band stayed free above it.',
      'How large they are is worked out anew after every filter, search or sorting, so a few small offcuts are drawn larger than beside full sheets. It is the same for what Find has found.',
      'Paint in the row is a little larger too and stands a bit higher on tall phones.',
    ],
  ],
  [
    '0.117.2',
    '1 Jan 2027, 16:18',
    [
      'On the tins, buckets and cans in 3D, the light on a glossy colour is a real reflection now. Turn the container on its page, and the label moves through the light, which stays in its place as on the metal. It moves in the row of My paint too.',
      'High gloss mirrors the window sharply, semi-gloss blurred, satin only as a soft glow. Matt has no light, only its fine grain.',
    ],
  ],
  [
    '0.117.1',
    '1 Jan 2027, 16:11',
    [
      'Entering the colour of a paint, the colours that fit are shown again while you type a number or a name. Since 0.109 they were hidden for as long as the keyboard was open.',
      'They sit right below the field, in smaller cards as long as the keyboard takes up the room.',
    ],
  ],
  [
    '0.117',
    '1 Jan 2027, 16:20',
    [
      'Saved colours can be sorted: the newest first, or by colour as in My paint. A swipe in full screen goes through them in the same order.',
      'A saved colour in full screen has a small fan beside the bookmark. It shows the colour in the whole colour fan, among its neighbours. Back leads to the saved ones again. It is there for colours from a search or a group, too.',
      'Saving a colour fills the bookmark and says so for a moment, and so does removing it, with Undo.',
      'A dot between the English and the German name of a colour in full screen.',
      'The dark strip that appeared below the white part after a swipe is gone.',
      'The hint for swiping between colours is a tiny line on the colour itself, black or white, whichever is easier to read there. It is gone after the first swipe. The one for leaving full screen looks the same.',
      'While swiping, the colours lie edge to edge, so a small difference between two of them shows. Only the white parts have a thin grey line in between.',
    ],
  ],
  [
    '0.116.1',
    '1 Jan 2027, 16:15',
    [
      'The thin lines on cards no longer stop halfway. A fact with nothing beside it, such as the quantity of a stain, now takes the whole row, on every card: wood, hardware, paint and projects, also for guests and on narrow phones.',
      'Turning the phone draws all small drawings in a list again. Until now only the first one was, and the others could look stretched.',
    ],
  ],
  [
    '0.116',
    '1 Jan 2027, 16:05',
    [
      'The sample of a colour hints at how glossy the paint is: very fine grain for matt, a soft glow for satin, a blurred strip of light for semi-gloss and a sharp one for high gloss. Without a sheen it stays plain.',
      'It is on the round samples in My paint, on the page of a paint and in the shopping list, and on the labels of the drawn tins, buckets and cans. Wood tones and colourless have it too.',
      'The four answers for the sheen each show it, in the colour you have picked.',
      'A colour in full screen, the colour fan and the cards to pick a colour stay plain, so that the colour can be judged.',
    ],
  ],
  [
    '0.115',
    '1 Jan 2027, 16:00',
    [
      'The colour of a paint opens as it does in the colour fan: a swipe leads to the neighbouring colours. Closing it, or going back, leads to where you came from. So the button “See in the fan” is gone.',
      'The lines about colours not being exact are gone, in full screen and below the colour fan.',
    ],
  ],
  [
    '0.114',
    '1 Jan 2027, 15:55',
    [
      'Colours in full screen are whole cards now: the colour and the white part move together, with a gap to the next card, so it shows even between two similar colours. It works from anywhere on the card, also from the white part.',
      'The arrows are gone. The first time, the card moves a little by itself and a line says “Swipe to move between colours”, until it was done once.',
      'A tap on the colour hides everything else, and on Android now the bars of the phone too, so the colour reaches every edge. The first time it says “Tap again to leave full screen”.',
      'The bookmark for saving a colour is beside the cross, both as plain icons without a box. Filled means saved.',
      'Below, there is only one small button left, where there is something to go to: “See in the fan” from a paint, “In stock” from the fan. Adding paint from a colour is gone, as it has to be bought first anyway.',
      'The colour fan no longer slides off to the side after a colour in full screen is closed.',
    ],
  ],
  [
    '0.113',
    '1 Jan 2027, 15:40',
    [
      'Adding a paint starts with what it is: wall paint, coloured lacquer, clear lacquer, wood glaze, stain, oil or wax, primer, or something else. “Not sure” skips it. What was called type until now, water-based or solvent-based, is the base.',
      'A clear lacquer is not asked for a colour any more. “Transparent” is now called “Colourless”, and is only offered where it makes sense, so not for wall paint, coloured lacquer and stain.',
      'Glaze, stain, oil and wax offer 15 wood tones from pine to ebony instead of RAL colours, each over the grain of wood. “Another tone” takes your own words, such as Osmo 3166 walnut, and shows the tone it recognises in them. “It has a RAL code” leads to the RAL colours.',
      'New: how glossy it is, from matt to high gloss, on one screen with the base. Both can be left open. Stain and primer are only asked for the base.',
      'Type and sheen are on the cards, on the page of a paint, in the shopping list, in shared pictures and in the search. My paint can be filtered by both, and by base as before. Filtering by brown finds walnut, and sorted by colour the wood tones stand with the browns.',
      'The size that is filled in goes by the type: 10 litres in a bucket for wall paint, 750 ml in a tin for lacquer, glaze, stain, oil and primer.',
      'The button to scan a barcode is on the first screen, which is now the one for the type.',
      'The label of a drawn tin shows the wood tone.',
      'The same paint in another type or sheen counts as another paint.',
      'Paint from before keeps everything. Its type and sheen are empty until you enter them under Edit.',
    ],
  ],
  [
    '0.112.3',
    '1 Jan 2027, 15:40',
    [
      'Nothing lies on a colour in full screen any more: the cross is in the white part, beside the RAL number, and the bookmark for saving is in the bottom row. In the colour fan, the arrows to the previous and next colour are beside the values.',
    ],
  ],
  [
    '0.112.2',
    '1 Jan 2027, 15:30',
    ['The icon of the colour fan is simpler: three plain strips and a knob, as heavy as the other icons.'],
  ],
  [
    '0.112.1',
    '1 Jan 2027, 15:25',
    [
      'In the colour fan, the chosen strip stays in line with the others instead of moving up. The numbers on the strips at the side are dimmed, the colours are not, and a small dot marks the chosen strip.',
    ],
  ],
  [
    '0.112',
    '1 Jan 2027, 15:15',
    [
      'Colours can be saved, for example two reds to show to a client. Every colour in full screen has a bookmark “Save” on top, also the one of a paint and the one picked while adding a paint. In the colour fan, “Saved” shows them together, and a swipe in full screen goes through these only. They are on all devices of the account and in the backup, and have nothing to do with the stock.',
      'The big Close button of a colour in full screen is now a small cross at the top right, so the colour gets more room.',
      'On the page of a paint, its colour in full screen has a button “Show in the colour fan”. It opens the fan right there, with a frame around the colour. Back leads to the paint again.',
      'The colour fan is plainer: strips of the same width from top to bottom, side by side instead of on top of each other, without the knob and the white paper. The chosen one lifts out a little. Every colour in sight can be tapped right away, also on the strips at the side.',
      'The fan has a new icon, with long strips that open from the bottom.',
      'The buttons above the tiles are in the plural, as each leads to a group: Yellows, Reds, Greens.',
      'The names of colours stay on one line and end with “…” where they are too long, so all colours are the same size. A tap shows the full name.',
    ],
  ],
  [
    '0.111',
    '1 Jan 2027, 15:01',
    [
      'My paint can be sorted by colour, for the cards and for the row of containers: in the order of a rainbow from red to pink, then browns, then white to black. A colour in your own words, such as dark green, stands with the greens. Transparent and paint without a colour come last.',
      '“Amount left” is gone from the sorting of My paint, as a bucket is only new or open. My hardware still has it.',
    ],
  ],
  [
    '0.110',
    '1 Jan 2027, 14:59',
    [
      'Adding paint, the name is asked last: first size, type, colour and place, then the name, with all of that above it. So it is clear what is left to say, and nobody types “spray can” or “water-based” twice. The same for boxes of screws. Single pieces such as hinges still start with the name, as there is nothing else to go by.',
      'Where a paint has a RAL colour and nothing more needs saying, “Call it Traffic white” below the name takes the name of the colour.',
      'The most common size is filled in: 10 litres for a bucket, 750 ml for a tin, 400 ml for a spray can. Other common sizes are one tap away, and a tap on the field replaces the number.',
      'A tin starts with millilitres. A size that was typed before is kept.',
      'The question whether it is something you already have comes after the name, so at the end.',
    ],
  ],
  [
    '0.109',
    '1 Jan 2027, 14:53',
    [
      'Entering a paint, the question for the colour shows every colour as a big card right away, below the field. The small buttons for the groups are gone, and so is the line of explanation.',
      'No RAL code? Then the colour can be described in your own words, such as dark green. It is shown and found wherever the code would be: on the cards, the page, the label of the container and the shopping list, and the filter for colours understands the usual words.',
      'Transparent, for varnish, wax and oil, is the first card, across the whole width. Typing one of these words finds it too.',
    ],
  ],
  [
    '0.108.2',
    '1 Jan 2027, 14:50',
    [
      'The lid of an open tin of paint no longer sits quite flat: it stands off a little, is slightly bent where the screwdriver was, and a thin line of the paint shows below it. An open bucket has lost the strip it is torn open with, and its lid is only laid on. In the row and on the page of the paint.',
    ],
  ],
  [
    '0.108.1',
    '1 Jan 2027, 14:49',
    ['The spray head of a can is narrower now, with an open ring around it, instead of growing out of the can.'],
  ],
  [
    '0.108',
    '1 Jan 2027, 14:45',
    [
      'Paint has a third button on the home screen: Colour fan. It shows all 216 RAL Classic colours, whether they are in stock or not, as a fan of paper strips. Swipe to turn it; what looks alike lies side by side, like on a rainbow, with the greys at the end. The coloured bar below gets you far quickly.',
      'The button at the top right of it shows the same colours as tiles, by number, with a chip for each group such as Red or Green. The magnifying glass finds a number or a name.',
      'A tap on a colour fills the screen with it, and a swipe or the arrows lead to the next one. A tap on the colour hides everything else, to hold the phone against something or show it to somebody.',
      'Colours that are in stock have a tick, and full screen has a button that leads to the paint. For the others it says “Add paint”, and the colour is filled in already.',
    ],
  ],
  [
    '0.107.1',
    '1 Jan 2027, 14:39',
    ['A RAL colour in full screen shows its name and CMYK. HEX, RGB and HSL are gone, as they are for screens.'],
  ],
  [
    '0.107',
    '1 Jan 2027, 14:36',
    [
      'Frosted glass where something lies over the page. The bar at the top and the one at the bottom let what scrolls under them shine through, blurred, on every screen that scrolls.',
      'The same for the menu that says what a list is sorted by, and for the small buttons in the corner of the drawing on the page of a piece.',
      'While a menu or a question is open from below, the page behind it is out of focus. The menu or question itself stays solid, and so does the message with Undo.',
      'The last line of every screen can still be scrolled clear of the button at the bottom.',
      'Where the phone is set to less transparency or more contrast, everything stays solid as before.',
    ],
  ],
  [
    '0.106',
    '1 Jan 2027, 14:36',
    [
      'Hardware, paint and projects can have a note now, typed or spoken, as sheets already could. It is at the end of “Check and save” or “Edit”, and of the details of a project.',
      'The note stands on the card in the list and on the page. Guests don’t see it, and a shared picture leaves it out.',
      'The search in My hardware and My paint finds words in notes too.',
      'When a paint or a box of screws is added to one you already have, both notes are kept.',
    ],
  ],
  [
    '0.105.1',
    '1 Jan 2027, 14:32',
    [
      'Spray cans are less shiny. Their shoulder is matt and has the colour of the paint, in the row, on the page and on the small picture of the card. Black is shown as a very dark grey, so its shape can still be seen.',
      'They have the wide spray head of today instead of the small button.',
    ],
  ],
  [
    '0.105',
    '1 Jan 2027, 14:23',
    [
      'My paint as a row: more room around the one in front, and the light is on it. The others stand in the shade, all still true to scale.',
      'Buckets, tins and spray cans that are open have a strip of tape across their label that says “open”, written by hand. Of several, the open ones are in front.',
      'Several of the same paint stand beside each other as a group instead of on top of each other, so everything in the row can be larger. The one in front looks straight ahead, the others are turned a little. There is more space between the groups.',
      'The label on a container has the RAL number, the name and the size, in larger letters. HEX, RGB and CMYK are gone from it, as they are for screens and printing.',
      'The page of paint and hardware: the bar with −1, +1 and “Open a new one” at the bottom is gone, and so is Edit below the card. Counting, opening and editing are behind the three dots, as in the list, and the numbers can be changed under Edit too.',
    ],
  ],
  [
    '0.104',
    '1 Jan 2027, 14:07',
    [
      'Entering a paint, all 216 RAL Classic colours can now be browsed: below the field there is a button for each group, such as Red or Green, and one for all of them. The colours are shown as on a colour fan, and a tap takes one.',
      'Typing part of a name shows every colour that fits, and how many there are. It used to stop at eight.',
    ],
  ],
  [
    '0.103.1',
    '1 Jan 2027, 14:06',
    [
      'Several identical pieces, on their page: there is one button to go through the pile, in the card at the top. It says which board is on top and has the dots. The one below the drawing is gone.',
      'That line is called “Sheets in this stack” instead of “Labels”.',
      'Full screen has the same button above “Close”, for the 3D view and the cutting plan. Closing it, the page shows the board seen last.',
      'Its icon is a small stack with an arrow from the top to the bottom.',
      'Opening a piece from the stack: the sheet stays behind the card, the buttons and the text all the way, instead of lying on top of them and then suddenly below.',
    ],
  ],
  [
    '0.103',
    '1 Jan 2027, 14:03',
    [
      'My paint as cards: each card shows a small picture of its bucket, tin or spray can, with the round sample of the colour on it. Where there is a photo, that is shown instead, as before.',
      'The same picture is there after scanning a barcode, and when the app asks whether a paint is one you already have.',
    ],
  ],
  [
    '0.102.1',
    '1 Jan 2027, 13:51',
    [
      'On the page of every piece, the small button in the corner of the drawing now changes between 3D and a flat 2D drawing with length, width, thickness and grain. Until now it was only there with cuts or reserved areas. Full screen has it too, and with several alike it works for each board.',
      'The saw blade is only mentioned in full screen where there are cuts on the board in view.',
    ],
  ],
  [
    '0.102',
    '1 Jan 2027, 13:50',
    [
      'My paint: the page of a paint shows its container in 3D, above the card. Turn it with a finger.',
      'Opening a paint from the row: the container moves to its place on the page while the others step aside, and goes back on the way back. It is the same picture all the way, with its shadow.',
      'Several of the same paint stand on top of each other, up to three tins or two buckets. Spray cans stand close together. The exact number is on the card.',
      'The label with the colour is the same on everything now: the same size in real life and the same words, a plain rectangle that no longer gets narrower at the bottom of a bucket. Only tins too small for it have a smaller one.',
      'The buckets are built like the oval ones wall paint comes in: their proportions, the collar with its small webs, the strip that is torn off to open the lid, and the grip on the handle.',
      'The tins have the lid of a real paint tin: a rolled rim, a gutter for the screwdriver, and the lid pressed in.',
      'The tins are less shiny, and tins and spray cans softly mirror what stands beside them.',
      'The containers stand farther apart and come to the front more gently.',
      'The line below the row is there for paint too, as for sheet wood. Sorted by size or location, it has a piece for each.',
    ],
  ],
  [
    '0.101',
    '1 Jan 2027, 13:39',
    [
      'Several identical pieces: on their page, a tap on the labels in the card, or on the button below the drawing, brings the next board to the top of the pile. The one on top slides out and goes in again at the bottom.',
      'Each board shows what is reserved on it, in the 3D view and on the cutting plan, also in full screen. Until now only the first one could be seen.',
      'The button below the drawing says which board is on top, with a dot for each. More than ten are counted: “3 of 40”.',
      'Boards with reserved cuts come first, then the free ones, then those reserved as a whole. After the last one it starts again, and so it does whenever the page is opened.',
      '“Reserved” and “Used” suggest the board that was brought to the top. Another one can still be tapped there.',
      'The word “Reserved” on a picked label in that question can be read now.',
    ],
  ],
  [
    '0.100.3',
    '1 Jan 2027, 13:35',
    [
      'A piece opened from the stack always shows its 3D view first, also when the cutting plan was the last thing looked at. From the cards it stays as it was.',
    ],
  ],
  [
    '0.100.2',
    '1 Jan 2027, 13:31',
    [
      'On a computer, the line above the list in My stock, My paint and Find uses the same short words as on a phone, so the number, the sorting and the button for the view no longer touch.',
      'My paint on a narrow phone with a filter on: “2/12” instead of “2 of 12”, so the line has room for bigger numbers too.',
    ],
  ],
  [
    '0.100.1',
    '1 Jan 2027, 13:22',
    [
      'From the stack to the page of a piece and back: the shadow goes with the piece. It comes off the floor and fades as the piece is lifted out, and is only back once the piece is.',
      'On the same way, the piece keeps the brightness it has in the stack, and the height lines are no longer seen twice for a moment.',
    ],
  ],
  [
    '0.100',
    '1 Jan 2027, 13:30',
    [
      'My paint can be looked at as a row of containers: the small button beside the sorting changes between it and the cards, as for sheet wood. White buckets, metal tins and spray cans stand one behind the other, true to scale, each with a printed card for its colour. Swipe through them, tap the one in front to open it, hold it for its options. They pass beside each other and never through each other.',
      'The containers look the same for every brand on purpose. Only kind and size differ, and the card shows what is entered: RAL colour, “Transparent” or no colour.',
      'The card below says type, size, quantity, colour and location, like the one for sheet wood.',
      '“Tin” is a new container for paint, beside “Bucket” and “Spray can”, also in the filter “Container”. While you type the size of a new paint, up to 1 litre picks “Tin” and more picks “Bucket”; tap another one if that is wrong.',
      'Paint saved as a bucket of up to 1 litre is a tin now. This happens once; change it under “Edit” where it isn’t right.',
      'Adding paint: a bucket and a tin of the same size and name count as the same paint when the app asks whether you already have it.',
    ],
  ],
  [
    '0.99.3',
    '1 Jan 2027, 13:15',
    [
      'The stack: behind the pieces, the floor goes over into the wall in one wide, smooth curve, as in a photo studio, and the wall is about as bright as the floor.',
    ],
  ],
  [
    '0.99.2',
    '1 Jan 2027, 13:06',
    [
      'My stock and Find: the number above the list is now how many there are to see. Identical pieces share one card and count once. A tap on the number with the small i says how many pieces that are, and with a filter on, how many there are without it. Without any identical pieces in the list it is one plain number, as before.',
      'My stock > Status: the same two numbers under each choice.',
      'On narrow phones the line above the list has shorter words: “Thickness” instead of “By thickness” and “All” instead of “Show all” with a filter on. Nothing overlaps there any more with three-digit numbers.',
      'In German, hardware and paint are counted as “3 Artikel” instead of “3 Stück”, as one of them can be several buckets.',
    ],
  ],
  [
    '0.99.1',
    '1 Jan 2027, 12:59',
    [
      'The stack: the pieces cast a very soft shadow on the curved wall behind them, and the height lines lie on that wall.',
      'The stack: shadows are softer and lighter, and fade with the distance, so they no longer reach as far over the next piece.',
    ],
  ],
  [
    '0.99',
    '1 Jan 2027, 12:55',
    [
      'The stack: what is in front stands on a card like the one at the top of its page, with material, thickness, quantity, location and status.',
      'Changing the view is one small button with an icon everywhere. On the page of a piece, 3D view or cutting plan and full screen lie in the lower corner of the drawing, in Find beside the sorting, in a project beside the heading, in full screen beside “Close”. The icon shows where it leads.',
      'The height lines behind the stack are fainter, and what is written beside them is smaller.',
    ],
  ],
  [
    '0.98',
    '1 Jan 2027, 12:35',
    [
      'The stack in My stock and Find: faint lines on the back wall, one for each metre, give a feeling for how big the sheets are. They go no higher than the longest piece and start no lower than the shortest. With only small pieces, they are closer together.',
    ],
  ],
  [
    '0.97.1',
    '1 Jan 2027, 12:28',
    [
      'Reserved areas in the 3D view: the pencil only draws the sides that have to be cut, not along the edges of the sheet, and one line instead of two between areas side by side. A sheet reserved as a whole has only the diagonal lines.',
    ],
  ],
  [
    '0.97',
    '1 Jan 2027, 12:19',
    [
      'Find a piece and reserve it: the message that it is reserved stays, with Undo, and below it is one button, “Back to the home screen”. Nothing else has to be confirmed. The phone’s back button does the same instead of going back through the questions.',
      'The same after “I used it” in Find, where an offcut can be added first. A search that started in a project leads back to that project.',
      'Looking for several and only some of them are reserved: the button says “Find 9 more”, and the results count what is reserved already.',
      'Undo after reserving brings the cut back too, so it can be reserved for another project right away.',
      'The results have “Close” at the top right instead of “Done”.',
    ],
  ],
  [
    '0.96.4',
    '1 Jan 2027, 12:06',
    [
      'What is reserved is marked on the wood by hand, with a pencil outline and loose diagonal lines, and in chalk on dark wood. In all lists, on the page of a piece and in the stack; the cutting plan stays a technical drawing.',
    ],
  ],
  [
    '0.96.3',
    '1 Jan 2027, 12:01',
    [
      'On the page of a piece, every sheet now lies with its number upright in the far right corner, whatever its shape. Opened from the stack it simply falls over backwards.',
      'A sheet no longer takes over the angle to which the last one was turned by hand, which made some spin and land with the number upside down.',
      'Lighter icons for the button that changes between cards and stack.',
    ],
  ],
  [
    '0.96.2',
    '1 Jan 2027, 11:55',
    [
      'In every list, a thin line separates what it is sorted by from the arrow that turns it around: one shape, two buttons.',
    ],
  ],
  [
    '0.96.1',
    '1 Jan 2027, 11:37',
    [
      'Several alike: from the stack to the page of the piece they spread out one by one, and nothing about their edges changes any more when they have arrived. Only the sizes appear.',
      'In every list, what it is sorted by and the arrow beside it are one button shape now, as they belong together. The button for cards or stack has its own shape of the same kind beside it.',
    ],
  ],
  [
    '0.96',
    '1 Jan 2027, 11:01',
    [
      'Open a sheet from the stack, and that same sheet turns into its place on the page of the piece while everything else appears around it. Going back, it returns to its place in the stack. In My stock and in Find; a touch ends the movement at once.',
      'The grain on a sheet in the stack is the same as on its drawing, and so are the figures of its number.',
    ],
  ],
  [
    '0.95.1',
    '1 Jan 2027, 10:53',
    [
      'Changing between cards and stack no longer moves the filters and the sorting, in My stock and in Find. For that, the switch “3D view / Cutting plan” in Find now stands below the line with the sorting.',
      'The number in the top right corner of a sheet in the stack has the same size as on the cards.',
      'Cuts and reserved areas lie in the same corner of a sheet in the stack as on all other drawings.',
    ],
  ],
  [
    '0.95',
    '1 Jan 2027, 10:30',
    [
      'The stack is now a real 3D scene with one lamp, in My stock and in Find: the sheets cast their shadows on each other and on the floor, and slanted edges are smooth.',
      'Hold a sheet in the stack, or the text below it, and its options open. The three dots beside the text do the same.',
      'The stack can be used with the keyboard and a screen reader: the bar at the bottom names each piece and moves the row.',
      'A tap beside the sheets goes on by one.',
    ],
  ],
  [
    '0.94',
    '1 Jan 2027, 10:07',
    [
      'Several alike: each piece has a label of its own now, M33-1, M33-2 and so on. They are still one entry with a quantity, and its page lists all labels under the quantity.',
      'What already stands on wood stays right: M33 is the same number as before, only the ending can be added. A piece that is the only one keeps its label without an ending.',
      '“Used” and “Reserved” show the labels below the quantity. The first ones are picked already; tap others if it was those. What is reserved for a project says so.',
      'If you take one that is reserved and others are left, the reservation moves to another one instead of getting lost.',
      'An ending is never given again: when M33-2 is used, M33-3 stays M33-3, and the next one added after M33-5 is M33-6.',
      'After adding several, or one more of something, the app says exactly which labels to write.',
      'Search finds a single one too, such as “M33-4”. Labels also show on reserved cuts, under “Used” and in the exported table.',
    ],
  ],
  [
    '0.93',
    '1 Jan 2027, 10:03',
    [
      'Find can show what fits as a stack too: when more than one piece fits, the same small button stands beside the sorting. Cards stay the usual way.',
      'Find and My stock each remember by themselves how they were left.',
      'In Find the sheets stand in the order of the sorting, with the cut marked in red. What might just work stands at the end of the row, and the text below says by how much.',
    ],
  ],
  [
    '0.92',
    '1 Jan 2027, 09:47',
    [
      'My stock as a stack looks more like real wood: every sheet shows its edges, the one in front too, and casts shadows on the floor and on the sheet behind it.',
      'All sheets lean the same way, like in a rack. So the number stays in the top right corner while swiping.',
      'The number is written on the wood, as on all other drawings, and stands in its frame beside the size below.',
      'Several alike stand on the floor one behind the other, up to three, instead of floating up to the right.',
      '“Realistic” thickness in App settings counts here too.',
    ],
  ],
  [
    '0.91',
    '1 Jan 2027, 09:34',
    [
      'On trial: My stock has a second way to look through it. The small icon at the end of the line with the sorting turns the cards into a stack of sheets, each in its own wood, to swipe through. The same icon leads back. The cards stay the usual way, and each device remembers the last choice.',
      'All sheets stand upright, longer side up, and are true to scale with each other. What is reserved is grey.',
      'A tap on the sheet in front, or on its size below, opens it. A tap on one at the side brings it to the front.',
      'Sorting, filters and search work in the stack too. By material, location or thickness, the line at the bottom has a part for each group; slide along it to get somewhere quickly.',
      'On narrow phones the line above the list is shorter, such as “5/21” for “5 of 21”.',
    ],
  ],
  [
    '0.90',
    '31 Dec 2026, 19:22',
    [
      'Paint can be a spray can: when adding paint, “Spray can” is beside “Bucket” where the size is asked. It suggests 400 ml, which nearly all of them have; another size can be typed.',
      'A name with “spray” in it picks the spray can by itself.',
      'My paint has the filter “Container”: bucket or spray can.',
      'The shopping list says “spray can 400 ml”, so nobody comes back with a bucket. Search finds it too.',
      'Paint that was entered as a bucket so far: Edit, “Size”, then “Spray can”.',
    ],
  ],
  [
    '0.89',
    '31 Dec 2026, 19:00',
    [
      'The app speaks German: menu, App settings, “Language” at the bottom. It opens again in the other language right away, and the same way back.',
      'A device where the app is in use already stays English until somebody switches; a new one follows the language of the phone. Each device has its own.',
      'Before signing in, and on an invitation, a link leads to the other language.',
      'What somebody typed stays as it is. Materials and locations that came with the app are shown in the chosen language, as are the names of the RAL colours.',
      'Find by voice listens in the chosen language: “eine 12er Birke, 1200 mal 600”.',
      'The page behind a shared piece follows the phone of whoever opens it. Mails for a new password come in the language of the app.',
      'This list stays English.',
    ],
  ],
  [
    '0.88.1',
    '31 Dec 2026, 18:48',
    [
      'Repaired: whoever tapped “Cancel” while adding a piece, hardware or paint and then opened the app again soon saw an empty page from then on. Nothing was lost; with this version the app opens as usual.',
    ],
  ],
  [
    '0.88',
    '31 Dec 2026, 18:29',
    [
      '“Delete my account”: menu, your account, at the bottom; for guests too. It asks for the password and then erases everything in the account from the server and from this device: stock, projects, pictures, receipts, what guests see, and the sign-in itself. It can’t be undone, so the page offers a backup first. This needs new settings on the server and says so until they are there.',
      'A stock that somebody else works on as well stays with them; you only leave it.',
      'Another device that is still signed in to a deleted account says so and keeps its copy until you sign out there.',
    ],
  ],
  [
    '0.87',
    '31 Dec 2026, 18:23',
    [
      'Whoever runs the app can invite people to a stock of their own: menu, your account, “Invite a person”, enter their email, send the link. The row only shows for an account that is marked for it on the server, and needs new settings there.',
      'The invitation works once, for a week, and only with that email. The invited person makes an account, opens the link in a message to confirm the email, and starts with an empty stock. What was entered on the phone before can come along.',
      'The pages “Guests” and “Invite a person” no longer stay at “Loading…” when the app is opened again on them.',
    ],
  ],
  [
    '0.86',
    '31 Dec 2026, 12:58',
    [
      'Receipts belong to your account now: signed in, you find them on every device you use, the list with small pictures first and each file when you open it. Nobody else’s account gets them, whatever stock they may look at.',
      'Below the list it says that a receipt can contain personal details and where it goes: to your account when you are signed in, otherwise it stays on the device.',
      'Receipts that were on a device before are not sent by themselves. “Receipts” asks once, and on the page of each one there is “Sync to your account”.',
      'A receipt that hasn’t been sent yet says so in the list. It is sent as soon as there is a connection and the server takes receipts.',
      'Signing out takes your receipts off the device; they stay in your account. Those that couldn’t be sent are kept, hidden, until you sign in there again.',
      'Without signing in, the red dot now leads to “Sign in” for receipts too.',
    ],
  ],
  [
    '0.85',
    '31 Dec 2026, 12:52',
    [
      'The page of a project starts with a card, like the page of a piece: title, client, status, number of parts, delivery date, how many pieces are reserved, and when it was created. The picture and everything about its parts come below.',
      'The status is only shown there. It is changed under “Edit” and counts once that is saved, or behind the three dots beside the title, where “Delete project” is now too.',
      'A long name of hardware, paint or a project takes a second line at the top of its page instead of being cut off.',
    ],
  ],
  [
    '0.84.1',
    '31 Dec 2026, 12:51',
    [
      '“Check for changes now” is gone from the account page, for guests too: syncing runs by itself. “Try again” appears there only when syncing has failed several times in a row for another reason than a missing connection.',
    ],
  ],
  [
    '0.84',
    '31 Dec 2026, 12:46',
    [
      'My projects: every project has three dots in the top right corner of its card, also on the page “Done”. They open the status (Planning, In progress, Done), “Edit details” and “Delete project”, without opening the project.',
      '“Delete project” asks first, as for wood, hardware and paint, and offers “It is done” instead. A project with nothing in it goes without a question. The link at the bottom of a project’s page asks the same.',
      'With another status, the card moves to that part of the list. The message at the bottom says where to, and Undo takes it back. “Done” releases reserved pieces, as it does on the project’s own page.',
      'After “Edit details” from the dots, Save leads back to the list, where it was.',
    ],
  ],
  [
    '0.83',
    '31 Dec 2026, 12:39',
    [
      'Guests: menu, your account, “Guests”, “Invite a guest” makes a link for one person. It works once and for a week. Whoever opens it makes an account and can look at your stock, on the phone or the computer, without changing anything. This needs new settings on the server and says so until they are there.',
      'Guests find and see wood, hardware and paint with sizes, numbers, pictures and how much is free. They don’t see projects, clients, notes, receipts, prices, the shopping list or where something is stored.',
      '“Ask for this piece” on the page of a piece gives a guest a ready-made message to send.',
      'The same page lists your guests and open invitations. A guest who is removed loses the stock the next time their app has a connection.',
      'Whoever has a stock of their own can be a guest somewhere else as well: “Where you are a guest” in the account leads there and back, and the two never mix.',
      '“Forgot your password?” when signing in sends an email with a link.',
    ],
  ],
  [
    '0.82',
    '31 Dec 2026, 12:38',
    [
      'Anything in stock can be deleted: “Delete” is the last entry behind the three dots of wood, hardware and paint, in the lists and on the page. It is for what was entered by mistake or twice, so it doesn’t count as used and leaves the statistics as well. A short question comes first and offers “I used it” instead; Undo brings everything back.',
      'Deleting a piece that is reserved cancels the reservation, and the project’s parts are open again. Of several alike it deletes all, or leads to changing the quantity.',
      'Hardware and paint: “Remove from the list” is now called “Delete”, asks first, and is in the three dots of the list too.',
    ],
  ],
  [
    '0.81',
    '31 Dec 2026, 12:26',
    [
      'One account, one stock: what you see is what belongs to the account you are signed in with, not a list shared by several people. As soon as an account has been given a stock of its own, its devices go over to it by themselves and bring nothing along from the other one.',
      'If a device still has a change that was never sent, it stops first and says so, so the change can be saved in a backup.',
      'Signing in always asks what should happen to the things on the device, also when the account is still empty.',
    ],
  ],
  [
    '0.80.1',
    '31 Dec 2026, 12:19',
    [
      'Signed in, the app no longer asks for backups: no red dot on the menu, and nothing about it in App settings. “Backup and export” is still there for when you want a copy.',
      'Without signing in, the red dot leads to “Sign in” instead of to the backup. Only receipts still ask for one, as they never leave the device.',
    ],
  ],
  [
    '0.80',
    '31 Dec 2026, 12:14',
    [
      'Whoever opens the app for the first time sees a short page about it, with “Sign in”. A device with stock, projects or receipts of its own goes on as before, also without signing in; the menu then says that the stock is only on that device.',
      'Signing in asks about everything that is on the device, also when it is only hardware, paint, the shopping list or the checklist. Until now these were put aside without a word.',
      'Repaired: things that were added to the shared list no longer come back on the device after signing out, so signing in again can’t add them twice.',
      'Signing out sends the last changes first. Without a connection you stay signed in, so the shared list can’t be out of reach in the workshop.',
      'A backup can be loaded from the page for signing in, for a new phone.',
    ],
  ],
  [
    '0.79',
    '31 Dec 2026, 12:15',
    [
      'There are no samples any more: no made-up wood, hardware, paint, projects, maintenance dates or statistics. “Load samples” and “Remove samples” in App settings are gone too. A new phone starts empty.',
      'Samples that are still on a device or in the shared stock disappear by themselves the first time each device opens this version. They don’t come back after signing out, from an old backup or with Undo.',
      'Your own things stay. That includes samples you have edited, and your own pieces that were added to a sample: then only the made-up ones are taken off the count.',
      'If one of your projects had a sample piece reserved, a message says which one. The part is open again.',
      'Repaired: with the app open in two windows side by side, one could bring back what was removed or used in the other.',
    ],
  ],
  [
    '0.78',
    '31 Dec 2026, 10:33',
    [
      'The main menu fills the whole screen now and closes with the ✕ at the top right. The parts of the app come first: projects, receipts, maintenance checklist, statistics. App settings and signing in are at the bottom.',
      '“Sync between devices” is now called “Sign in”, with a person as its icon. Once signed in, the menu shows the name of the shared stock there.',
      'App settings are tidied up: sorted into groups, with small switches and lists instead of big buttons. “Backup and export”, “Materials and locations” and the samples are in there too now.',
      '“Size reference” shows a picture of each one before you pick it, also on a phone without any stock.',
      '“Backup and export”, “Materials and locations” and the page after signing in have the same look.',
    ],
  ],
  [
    '0.77.1',
    '30 Dec 2026, 21:01',
    [
      'Repaired: “Sync between devices” was cut off at the bottom of the main menu. The menu scrolls now when it is taller than the screen, and fades out where there is more.',
      '“Sync between devices” stands above “Stocktake” now, as that one is still to come. Pulling the menu down still closes it.',
    ],
  ],
  [
    '0.77',
    '30 Dec 2026, 19:22',
    [
      'Barcodes that are not black on white are read now: white on red, white on blue, blue on red, gold on black. Slightly blurred ones a bit more often too, and the camera keeps focusing where the phone allows it.',
      'The name of an unknown barcode is now looked up in a wider list: Open Food Facts with its sister lists for shop goods, cosmetics and pet food. It knows everyday products well. Screws and paint are still rarely in it, so those are typed in once and known from then on.',
      'Scanned something you already have: “Put on the shopping list” is right there, without adding any to the stock.',
    ],
  ],
  [
    '0.76.1',
    '30 Dec 2026, 19:15',
    [
      'Repaired: on the page of a piece, hardware or paint, the message at the bottom could slip under the card, so that “Undo” didn’t react. It is always on top now.',
    ],
  ],
  [
    '0.76',
    '30 Dec 2026, 19:11',
    [
      'Boxes and buckets are counted the same way everywhere: the number is all there are, open ones included, such as “3 buckets, 1 open”. At the bottom of an item’s page it used to be only the unopened ones.',
      '−1 and +1 change that same number. −1 takes an unopened one as long as there is any. When the open one is used up, tap “The open one is empty”.',
      'Adding, editing and scanning ask for the quantity in all, and then “How many of them are open?”.',
    ],
  ],
  [
    '0.75',
    '30 Dec 2026, 19:06',
    [
      'New in the main menu: “Statistics”. On top is a fun fact, and “Tell me another” shows the next one.',
      'Below it a pie chart shows what your wood is made of, by area. Paint, screws and other hardware are counted beside it, as litres and boxes don’t add up with square metres.',
      '“Busy and quiet times” shows how much changed on each day, week or month: wood, hardware, paint and the shopping list. Tap a day or a bar, or draw a finger across, and the line below says what it was.',
      '“Wood over time” shows how much wood was in stock, week by week.',
      'Once a day, when the app is first opened, a fun fact shows below the logo for a few seconds. Tap it to get to the statistics. In App settings it can be switched off.',
      'From now on the app notes for each day what was added, used up and put on the shopping list. It is shared between your devices and is in the backup. Something put right on the same day isn’t counted.',
      'To have something to look at, the statistics show half a year of made-up history as long as the samples are there. It is never saved with your own data, and “Remove samples” in the menu takes it away.',
    ],
  ],
  [
    '0.74',
    '30 Dec 2026, 18:02',
    [
      'New in App settings: “Saw blade width”. Pick 2.2, 3.2, 4 or 5 mm, or type another one from 1 to 10 mm. It stays at 5 mm until you change it, and it is the same on all your devices.',
      'The width counts for everything that is worked out from cuts: how many pieces fit, the cutting plans, the suggested offcuts and what is still to buy.',
      'When it changes, cuts that are reserved already are moved to the right distance. None loses its reservation; where it no longer quite fits, it says “May be tight”.',
      'Below every drawing with cuts or reserved areas it says which saw blade width is included, such as “Saw blade 5 mm, included”, in full screen too.',
      'The cutting plan no longer says how much stays free beside the cuts, as that depends on the saw and on the cutting. Instead every piece has its own sizes: inside it, or where it is too small for that, beside the sheet, as far as there is room.',
      'The saw blade width is in the backup.',
    ],
  ],
  [
    '0.73',
    '30 Dec 2026, 17:57',
    [
      'New button for full screen below the drawing on the page of a piece, beside “3D view” and “Cutting plan”. Where nothing is cut or reserved it reads “Full screen”. A tap on a grey area still opens its options.',
      'Full screen has the switch between “3D view” and “Cutting plan” too, just above “Close”. What you pick there is also what the page behind it shows afterwards.',
      'In full screen the cutting plan can be swiped to the right to get to 3D. In 3D a finger turns the piece, so swipe across the switch, or tap it, to get back to the plan.',
      'The sheets in “Check my stock” and under “Reserved cuts” of a project have “Full screen” as well.',
    ],
  ],
  [
    '0.72',
    '30 Dec 2026, 17:39',
    [
      'New switch wherever something is to be cut from a bigger sheet: “3D view” or “Cutting plan”. It is in the results of Find, on the page of a piece, in “Check my stock” and under “Reserved cuts” of a project. The phone remembers which one you picked, and it counts for all of these places.',
      'The cutting plan is a flat drawing to scale, seen from above. Every cut has its length and width along its sides, the whole sheet is measured outside.',
      'Next to the sheet it also says what stays free beside the cuts, with the saw cut already taken off.',
      'The grain is shown with thin lines through the sheet and the cuts, and an arrow above. MDF and chipboard have none.',
      'What is reserved is grey with a dashed edge there too, with its label and size. A tap on it on the page of a piece opens the same options as in 3D.',
      'Tap the plan on the page of a piece for full screen. On an upright phone it is turned, so it gets as big as possible: read it with the phone on its side.',
      'Where cuts are too small for their numbers, only the outlines are drawn. The size is then written above or below the drawing, or shows in full screen.',
      'Pieces with nothing to cut or reserve, and the small pictures in lists, stay in 3D only.',
    ],
  ],
  [
    '0.71.1',
    '30 Dec 2026, 17:16',
    [
      'Repaired: on the page of hardware and paint, a message at the bottom could cover “Edit” until it went away. It can be scrolled clear of it now.',
    ],
  ],
  [
    '0.71',
    '30 Dec 2026, 17:06',
    [
      'The page of hardware and paint is one card now, with everything known about it, and the pictures right below. The separate “Details” are gone.',
      'What is in stock is at the bottom and always in view: −1 and +1, now labelled “In stock”, and below it “Open a new bucket” or “The opened bucket is empty”.',
      '“Put on the shopping list” is a real button on the card. Once it is on the list, the card says how many, with “Change” and “Take it off”.',
      'A button is now filled, and a card only has an outline, so they no longer look alike. Also on the page of a project and when keeping offcuts.',
    ],
  ],
  [
    '0.70',
    '30 Dec 2026, 16:57',
    [
      'The shopping list is now an order you put together, not a list to tick off. The tick boxes are gone: how many to buy stands in front of each line.',
      'Three dots on every line: change how many to buy with −1 and +1, see the price of that line, “Mark as bought”, or “Take it off the list” if you changed your mind. Undo takes each of them back. If one line is for several projects, each has its own number.',
      'Bought hardware or paint never goes into your stock by itself. It asks: “Bought, add to my stock” or “Bought, don’t add to stock”.',
      'Three dots on top, for the whole list: Share, mark everything as bought, empty the list. The big Share button is gone.',
      'Two groups only: what has a price comes first, with the total right below it. Everything else is under “Other items”: what you typed in, hardware and paint, and sizes without a price. New items are typed in there.',
      'Projects are no longer sections. “Project” on top filters the list: everything by default, or only the projects you pick. A project’s own shopping list is the same list, filtered.',
      'The total is broken down: wood with its m², saw cuts with their metres, and what it is without the 19% VAT. All in whole euros, no longer rounded to fives and tens, with a dot for thousands: €1.250.',
      'Prices in “Edit materials” are written as 42,50.',
      'Repaired: closing a question that came out of a menu, with the phone’s back button, could also leave the screen.',
    ],
  ],
  [
    '0.69',
    '30 Dec 2026, 16:37',
    [
      'Prices are filled in: every thickness of the built-in materials has the price per m² and the product number from Possling’s price list of 29 December 2026, with VAT, for full sheets and for cut to size. The one exception is oak at 26 mm. Tapping a price selects all of it, so typing replaces it. To see them: menu, “Edit materials and locations”, a material, a thickness.',
      'The shopping list shows a rough price without typing anything. Where a thickness isn’t sold cut to size, it counts whole sheets and says so.',
      'Saw cuts are in the price, at €1 per metre for every material: once along and once across each part. The total says how many metres that is.',
      'Type over a price or product number if yours is different, and it counts from then on, on your other devices too. Prices you had typed already stay. Emptying the field brings the list price back.',
      'The shared shopping list now has the product numbers in it, for parts cut to size and for full sheets.',
      'The built-in prices are compared with Possling’s price list once a week. When one changes, the app updates by itself, and this list says which.',
    ],
  ],
  [
    '0.68',
    '30 Dec 2026, 16:26',
    [
      'The shopping list is calmer: a slim field on top, lighter lines, smaller tick boxes, the price beside each material and the total at the end.',
      'Tap anything on the shopping list to get to where it came from: the project, the piece, the hardware or paint. Back leads to the same place in the list. If one line is for several projects, it asks which. Only the box ticks it off.',
      'Something you typed yourself opens to be changed or taken off the list. So does a size whose piece is gone.',
      'Cut to size or full sheets is no longer a switch for the whole list. The three dots beside a material ask it for that material, with both prices.',
      'It is one list. “Group by project” is a small link on top, and only there when several projects are on the list.',
    ],
  ],
  [
    '0.67',
    '30 Dec 2026, 16:19',
    [
      "Adding hardware or paint that looks a lot like something you have, only with a slightly different name: the app shows it and asks whether it is the same. “Yes, add to it” counts it there, “No, it's different” makes it an item of its own.",
      'After scanning a barcode you have, you can now say how many are new and how many are opened.',
      'It asks right after name and size, so nothing else has to be filled in. Another size, colour or type is never taken for the same.',
      'Two that are on the list already: change the name of one to that of the other, and the app offers to make them one. Undo takes it back.',
    ],
  ],
  [
    '0.66',
    '30 Dec 2026, 16:10',
    [
      'Adding hardware or paint: “Scan the barcode”. Hold the camera to the bars on a box or bucket. The first time you type in what it is, and from then on the app knows that barcode: scan it, say how many are new, done.',
      '“Add and scan the next” goes straight on to the next box.',
      'For a barcode the app has never seen, it asks a free public list on the web, Open Products Facts, for the name. Only the number is sent. That list knows little about screws and paint, so often there will be no name.',
      'Something already on your list: scan it and choose “It is one I already have”, or use “Scan the barcode” at the bottom when editing it.',
      'Tinted paint often has the barcode of its white base. So several colours can share one barcode, and the app asks which one it is.',
      'If the camera can’t read it, take a photo or type the number below the bars.',
    ],
  ],
  [
    '0.65',
    '30 Dec 2026, 16:06',
    [
      'Hardware and paint: when the last one is gone, the app asks what to do with the item: “Keep and add to shopping list”, “Keep” or “Remove”. It asks once the number stays at zero, not while you are still counting.',
      'Closing the question keeps the item with none left. “Undo” takes back the answer, and after “The opened bucket is empty” the bucket comes back with it.',
    ],
  ],
  [
    '0.64',
    '30 Dec 2026, 16:00',
    [
      'Tap the colour on the page of a paint and it fills the screen, like a colour card from the paint shop: with the RAL code, its name in English and German, and the HEX, RGB, CMYK and HSL values.',
      'Tap the colour there to hide the text, so there is nothing but the colour. Another tap brings it back. The screen stays on meanwhile, so the phone can lean next to the tin.',
      'It opens while typing a RAL code too, by tapping the sample under the field.',
    ],
  ],
  [
    '0.63',
    '30 Dec 2026, 15:57',
    [
      'Hardware and paint: the switch “Running low” is gone. On the page of an item there is now “Put on the shopping list”, which asks how many, the same as for sheets. Once it is there, the page says how many and has “Take it off the list”.',
      'Nothing goes on the shopping list by itself any more, also not when the last one is gone. The message about the empty bucket or box offers “Buy more” beside “Undo”.',
      'What was on the shopping list stays there. In the lists it says “To buy”, and so does the filter “Status”.',
    ],
  ],
  [
    '0.62',
    '30 Dec 2026, 15:40',
    [
      'After something is put on the shopping list, the message at the bottom has “Open list” beside “Undo”. The same everywhere: “Buy more”, “Running low”, a project’s parts, and from Find.',
      'What the three dots lead to stays in the same place: “Buy more”, “Reserve”, “I used it” and “Move to another project” now sit in the sheet at the bottom and cover the buttons there. Pulling it down closes it.',
      'Tapping Reserved or Used in the switch on a piece’s page works as before, and the switch stays in view.',
    ],
  ],
  [
    '0.61',
    '30 Dec 2026, 15:40',
    [
      'Paint can have a RAL code: a new question when adding (“No RAL code” skips it, “Transparent” is for varnish, wax and oil), and a line under Edit for paint that is there already. Type the number or the name on the label, in English or German: “1016”, “sulfur” and “schwefel” all lead to the same yellow.',
      'My paint shows a round sample of the colour beside the picture, or alone where there is no picture. It is also on the page of the paint, on the shopping list and in the picture for sharing.',
      'My paint: a new filter “Colour”, with the colours you have. A colour in between counts for several, so “Red” finds everything from pink to purple. Varnish, wax and oil are under “Transparent”.',
      'The search in My paint finds a RAL code or the name of the colour, such as 7016 or anthracite.',
      'New among the samples: a tin of yellow Capacryl PU-Satin.',
      'The sample is close, not exact: every screen is a little different, and metallic or luminous paint can’t be shown.',
    ],
  ],
  [
    '0.60',
    '30 Dec 2026, 14:56',
    [
      'Adding several pieces: after saving, “Add another” keeps material, thickness and location and asks only for the size. All of it can still be changed under “Check and save”.',
      'Found a piece with a size and tapped “I used it”: what is left of the sheet is worked out and offered as “Keep 1250 × 995 mm”. The sizes can still be corrected before saving.',
      'New: a magnifier at the top of My stock, My hardware and My paint. It searches for a number on the wood, a material, a size, a location or words from the note, and the list follows every letter.',
      'A number that is still on the wood although the piece was marked as used shows up under “Used”.',
      'When nothing fits and the material or thickness doesn’t matter, Find can put it on the shopping list too. It asks first which one to buy.',
      'An empty list has a big button to add the first piece, paint or hardware.',
    ],
  ],
  [
    '0.59',
    '30 Dec 2026, 14:57',
    [
      '“Buy more” behind the three dots of every sheet, offcut, paint and hardware item puts more of it on the shopping list.',
      'Sheets: material and thickness are filled in. It suggests one full sheet, and “Another size” asks for length, width and number of pieces. A material without a full sheet size asks for that right away.',
      'Hardware and paint: only how many. In the menu of the list it takes the place of “Running low”, which is still on the page of the item. Both make the same entry on the shopping list.',
      'What is on the list already is changed instead of added twice. Ticking off paint or hardware suggests the number you wanted.',
      'Shopping list: a full sheet says so, and is counted and priced as a whole sheet, with nothing to cut.',
    ],
  ],
  [
    '0.58.2',
    '30 Dec 2026, 14:53',
    [
      'Find: the line between the facts of a piece and its drawing is there on every card, also in a search without a size.',
    ],
  ],
  [
    '0.58.1',
    '30 Dec 2026, 14:33',
    [
      'Picking a project for “Reserved”, “Used” or “Move to another project”: the projects stay where they are, a tap only moves the tick. The one that was tapped used to jump to the top.',
      'The project picked last is still ticked at the start, now at its own place in the list. In a long list it is scrolled into view.',
      'The same goes for the list of projects when something from Find is put on the shopping list.',
    ],
  ],
  [
    '0.58',
    '30 Dec 2026, 14:40',
    [
      'Sharing a piece is one thing again: “Share” behind the three dots sends the picture together with a line and the link to its page.',
      'On a computer it saves the picture and copies the line with the link.',
      'Hardware and paint are shared as a picture, without a link.',
    ],
  ],
  [
    '0.57',
    '30 Dec 2026, 14:35',
    [
      'New: “Share link” behind the three dots of a piece. It sends a line such as “Look at this piece of 9 mm birch ply” with a link to a page of its own: the drawing to turn with a finger or the mouse, number, all sizes, area, how many, grain, and whether it is reclaimed.',
      'Whoever opens it needs no app and no account, and sees only this one piece as it was on that day, without location, note or photo.',
      '“Share” is now called “Share picture”. A browser that can’t share copies the link.',
    ],
  ],
  [
    '0.56',
    '30 Dec 2026, 14:20',
    [
      'New: “Share” behind the three dots of a piece, in every list and on its page. It makes a picture with number, size, drawing, material, thickness, how many, grain and the first photo, and the phone asks where to send it, such as a chat. A computer downloads it.',
      'Hardware and paint can be shared the same way.',
      'Location, note, projects and what is reserved are not in the picture. Of several alike it says how many are free.',
    ],
  ],
  [
    '0.55',
    '30 Dec 2026, 14:10',
    [
      'How many there are of a piece stands as “2 pieces” beside its thickness, instead of in a bubble on the drawing.',
      'The filters on top of My stock, My hardware and My paint stay in one row. When the answers get longer, the row can be pushed sideways.',
    ],
  ],
  [
    '0.54.1',
    '30 Dec 2026, 14:04',
    [
      'Separate cards in lists are here to stay, so the switch for the old look is gone from App settings.',
      'When nothing fits, the outline of an empty card shows again.',
    ],
  ],
  [
    '0.54',
    '30 Dec 2026, 13:58',
    [
      'Lists are easier to scan: every piece, reserved cut, bucket, box and project is a card of its own, with thin lines between its facts, like on top of a piece’s page.',
      'What something is reserved for, and what is running low, always stands in a strip at the bottom of its card.',
      'To compare: “Items in lists” in App settings brings back the old look with one card per group.',
    ],
  ],
  [
    '0.53.1',
    '30 Dec 2026, 14:03',
    [
      'Shopping list: one button, “Share shopping list”, instead of two. The phone then offers where to send it, or to copy it. A browser that can’t share copies the list right away.',
      'What is shared is the whole list now. Items typed in by hand come last, so they are easy to take out before it goes to a supplier. Ticked ones are left out.',
    ],
  ],
  [
    '0.53',
    '30 Dec 2026, 13:49',
    [
      'Syncing now brings the pictures along: of pieces, hardware, paint and projects. The stock comes first, then the pictures one after the other.',
      'The maintenance checklist is shared as well: ticks, own items and removed ones.',
      'New pictures are saved a bit smaller, 960 instead of 1280 pixels on the longer side. Still sharp full screen on a phone.',
      'Receipts and the app settings stay on each device.',
    ],
  ],
  [
    '0.52',
    '30 Dec 2026, 13:25',
    [
      'New: “Sync between devices” in the main menu. Sign in with email and password on two devices, and both show the same stock, hardware, paint, projects and shopping list. Changes arrive within about ten seconds while the app is open.',
      'It works without a connection too and catches up later. When two people change the same piece, both changes count.',
      'Photos, receipts, the maintenance checklist and the app settings stay on each device.',
      'Without signing in everything stays as it was, and nothing leaves the phone.',
    ],
  ],
  [
    '0.51.2',
    '30 Dec 2026, 13:02',
    [
      'Reserved cuts: the letters of the project no longer show twice. With cuts that have their own label (MB1) the project stands there by name only.',
      'A piece that is reserved as a whole has no label in front of its size any more, as it has its own number. The letters stand with the name of the project.',
    ],
  ],
  [
    '0.51.1',
    '30 Dec 2026, 12:59',
    [
      'Maintenance checklist: the samples now bring made-up dates, from a few days to over a year ago, to show how the list looks in use. A real tick replaces them, and “Remove samples” clears them.',
    ],
  ],
  [
    '0.51',
    '30 Dec 2026, 13:01',
    [
      'App settings: “Size reference in lists” picks what lies on the small drawings: banana, ping-pong bat, beer bottle or hammer, each in its real size.',
      'The banana looks less like a cartoon: round, with light and shade, and a soft shadow on the wood instead of a dark outline.',
      'On a piece so small that the banana would hide it, the banana lies in front of it.',
      'Where the middle of a piece is reserved, it moves to a free spot closer by, away from the three dots.',
    ],
  ],
  [
    '0.50',
    '30 Dec 2026, 12:53',
    [
      'Samples for hardware and paint: 21 instead of 8, most with a drawn picture, so that every filter finds something. Some are opened, running low or used up.',
      'They appear by themselves where samples are still in use. Own entries stay as they are, and removed samples do not come back.',
    ],
  ],
  [
    '0.49.1',
    '30 Dec 2026, 12:52',
    [
      'Adding hardware and paint: Cancel offers to carry on, as with a piece of wood. The same after coming back to the app later.',
      'My hardware and My paint: filters are cleared when you go back to the home screen, as in My stock. The sorting stays.',
    ],
  ],
  [
    '0.49',
    '30 Dec 2026, 12:50',
    [
      'Maintenance checklist: every day starts with a fresh list. What was ticked yesterday is unticked today. “Untick all” is gone.',
      'Each item always says when it was last done: today, yesterday, then in days, weeks, months and years. Without a tick so far it says “Not done yet”.',
      'Unticking something ticked by mistake brings back the time before that.',
      'Long names in the bar at the top, such as “Materials and locations”, have more room and stay on one line.',
    ],
  ],
  [
    '0.48',
    '30 Dec 2026, 12:47',
    [
      'Adding hardware and paint goes step by step, like adding a piece of wood: one question at a time, the step in the bar at the top, Cancel at the right, and “Check and save” at the end.',
      'Paint: name, bucket size, type, location. Hardware: how it is counted, name, size for screws, location. What isn’t needed can be skipped.',
      'Editing opens the same summary. A tap on a line changes that one answer.',
      'A new location can be added on the way.',
    ],
  ],
  [
    '0.47.1',
    '30 Dec 2026, 12:46',
    [
      'Home screen: the big buttons are the same size for sheet wood, hardware and paint. With hardware and paint the lowest place stays empty.',
    ],
  ],
  [
    '0.47',
    '30 Dec 2026, 12:52',
    [
      'Shopping list: a box to tick instead of the “Got it” button. Tapping anywhere on the item ticks it.',
      'What is ticked stays in its place, struck through, and is gone after a day. Until then another tap takes the tick back.',
      'The list of a single project keeps everything that was bought for it, also struck through.',
      'Hardware and paint: ticking asks how many you bought, in a small window over the list, and adds them to your stock.',
      'The number on the cart counts only what is still to buy.',
    ],
  ],
  [
    '0.46',
    '30 Dec 2026, 12:42',
    [
      'My hardware and My paint: a tap opens the page of that item, built like the page of a piece. The three dots in the list still have the menu for counting.',
      'On that page: type, size, location and quantity at the top, then the pictures, opening a new one, “Running low” and the details. −1 and +1 are at the bottom.',
      'Both lists have filters and sorting, in the same place as in My stock. Paint: type and status. Hardware: kind and status. Status is unopened, opened or running low.',
      'Paint can be water-based or solvent-based now, in “Edit paint”. It is optional.',
    ],
  ],
  [
    '0.45.1',
    '30 Dec 2026, 12:36',
    [
      'Home screen: when switching between sheet wood, hardware and paint, the big buttons on show still leave with the finger, but the next ones fade in where they stay instead of coming in from the side.',
      'Adding or editing hardware and paint: the bar at the top says so, and the page no longer repeats it.',
      'Repair: the text fields for hardware, paint and project details no longer sit in a frame that cut them off.',
    ],
  ],
  [
    '0.45',
    '30 Dec 2026, 12:34',
    [
      'My stock is one list again. The switch “All pieces / Reserved” and “Hide reserved” are gone.',
      'New filter “Status” instead: Free, Reserved and Used, as many as you like. Without a pick you see all that is there.',
      '“Used” shows what was used, when and for which project, in a part of its own below the list. It goes back to version 0.24, and used sample pieces are not kept.',
      'With “Reserved” picked, “Tick off what was cut” leads to the list of all reserved cuts, by project.',
      'My hardware and My paint: slimmer rows. Size and place stand side by side, and “Running low” beside the amount.',
    ],
  ],
  [
    '0.44',
    '30 Dec 2026, 12:33',
    [
      'Changing the state of a piece no longer leads away from its page. “Reserved” and “Used” open a small dialog above the switch, which shows already what was tapped. Closing the dialog puts it back.',
      'The dialog has everything in one place: how many, if there are several, and the project. The one picked last is ticked, so one tap is enough.',
      '“No project” is the first entry in the list for “Used”, no longer the big button. If that was the last answer, it is ticked the next time.',
      'After “Used” the piece stays on the screen, greyed out, with “Add an offcut” and “Done”. A tap on “Free” or “Reserved” takes it back, and so does Undo.',
      'The three dots in the lists and the buttons after a search open the same dialog, right there in the list. So does “Move to another project”.',
    ],
  ],
  [
    '0.43.1',
    '30 Dec 2026, 12:30',
    [
      'The bar at the top always names the part of the app that is open, never “Panel Pantry”: Maintenance checklist, App settings, Materials and locations, Backup and export, What changed, Sync between devices.',
      'These pages no longer repeat that name as a heading below it. Editing a piece doesn’t either.',
      'The shopping list of one project says “Shopping list” at the top and the project below. It said “My projects”.',
      'Maintenance checklist: ticking an item at the bottom moves it up when “Untick all” appears, so it stays in view. The same goes for ticking cuts in the “Reserved” list.',
    ],
  ],
  [
    '0.43',
    '30 Dec 2026, 12:28',
    [
      'My hardware and My paint are lists to read now, built like My stock: the name, how many there are, then size and place. A picture stands at the right.',
      'Everything that changes something is behind the three dots, or a tap on the item: −1 and +1, opening a new box or bucket, an empty one, running low, pictures and Edit. It stays open while counting.',
      '“Running low” is a yellow label in the list, only there when it is so. “To buy” means that none is left.',
      'How many there are includes the opened ones: “2 buckets, 1 opened”.',
      'Adding is the plus at the top right in all three lists, with the main menu beside it. The big button at the bottom is gone.',
      'The shopping list is no longer on top of these two lists. It is on the home screen, for everything.',
    ],
  ],
  [
    '0.42',
    '30 Dec 2026, 12:24',
    [
      'Every list in the app is built from the same item now. Number and size stand together on the first line, as on the page of a piece, then material and thickness, then where it is.',
      'Similar pieces have the three dots too, with the same menu as in My stock.',
      'The drawing fades out in the corner behind the three dots, and is always in the same place, however much text there is.',
      'Project > Reserve from my stock: the pieces have their drawing, the box at the left reserves, and a tap on the rest opens the piece.',
      'Page of a piece: the reserved cuts have three dots at the top right, not an arrow.',
      'How many there are is the same light badge in every list, and only there for more than one.',
      'Back from a piece, a list is where you left it and no longer at the top.',
    ],
  ],
  [
    '0.41.1',
    '30 Dec 2026, 12:20',
    [
      '“Reserved” in the switch on the page of a piece always asks for which project. Before, it took the project that was picked last without saying so.',
      'Afterwards the project’s name stands on the switch. When all of it is reserved, a tap on “Reserved” offers to move it to another project or to remove the reservation.',
    ],
  ],
  [
    '0.41',
    '30 Dec 2026, 12:22',
    [
      'My stock: a banana for scale lies on every small drawing, always in its real size (180 mm). Tiny banana, huge sheet; huge banana, tiny offcut. Similar pieces and near misses in Find have one too.',
      'It lies in the middle, or beside what is reserved where there is room. Drawings with sizes written on them have no banana.',
    ],
  ],
  [
    '0.40',
    '30 Dec 2026, 12:14',
    [
      'The drawing on the page of a piece is a good deal bigger. It floats behind the card at the top, which may cover a corner of it, and the empty space around it is mostly gone.',
      'While that page scrolls, the drawing slips under the card a little faster than the rest moves, and tips flatter.',
      'Pulled past its end, the page no longer stretches as a whole: the cards move apart and the drawing comes closer. On an iPhone, whose pages bounce by themselves, only the drawing grows.',
      'Both sides of the drawing still scroll the page. With “reduce motion” switched on in the phone, none of this moves.',
    ],
  ],
  [
    '0.39.1',
    '30 Dec 2026, 12:11',
    [
      'The “Details” card on the page of a piece is always there, with a dash where nothing is entered. Before, a piece without details had only the title and “Edit”.',
    ],
  ],
  [
    '0.39',
    '30 Dec 2026, 12:11',
    [
      'Home screen: a swipe to the left or right across the big buttons switches between sheet wood, hardware and paint too. The buttons follow the finger, and the pills turn along.',
      'The next buttons slide in as a whole, two or three of them, so nothing jumps or changes its size on the way. Tapping a pill moves them the same way.',
      'New order: finding and looking first, adding always at the bottom.',
      'The pills each have their icon, the same one as on “See my …” below.',
    ],
  ],
  [
    '0.38.1',
    '30 Dec 2026, 12:04',
    [
      'My stock: the drawings are much bigger again, and their edges are slimmer, so a strip, a square, a thin and a thick sheet look different. The text beside them is slightly smaller.',
      'The three dots are always in the top right corner of a list item, no longer halfway down.',
      'My stock > Reserved: a tap on an item opens the piece, as in every other list. Only the box at the left ticks it.',
      'All lists have the same text sizes and weights, and an item under Reserved is laid out like one under All pieces.',
      'Labels are one system: M33 has a frame, MB1 is filled, and size, shape and lettering are the same. “Reserved” in a list has no frame any more.',
      'A project’s letters stand behind its name, in My stock, on the page of a piece, in My projects and on the shopping list, so it is clear what MB1 belongs to.',
      'Home screen: the number on the cart has a dark outline, so it stands out from the cart, and is slightly smaller. Above 99 it says “99+”.',
    ],
  ],
  [
    '0.38',
    '30 Dec 2026, 11:58',
    [
      'The page of a piece has a switch at the bottom, “Free”, “Reserved” and “Used”, in place of the two buttons. It shows how things are, and a tap changes it.',
      '“Reserved” asks for the project, unless one is picked already; its name is then on the switch. When only some of it is reserved, the switch says how much, and another tap reserves more.',
      '“Free” removes the reservation. With several on one piece it asks first.',
      '“Used” asks how many and about offcuts, as “I used it” did. Undo works for all three.',
      'A piece opened from Find with a size keeps “Reserve” and “I used it”, because there it is about one cut and not the whole piece.',
    ],
  ],
  [
    '0.37.1',
    '30 Dec 2026, 11:55',
    [
      'The page of a piece has only one “Edit”, beside “Details”. The note is a line in that card, without a pencil of its own, and “+ Add a note” is gone.',
      'The top of that page is a grid with thin lines: number and size in the first line, below them material and thickness, location and quantity, each in its own place. A last line appears when something is reserved.',
      'The three dots for one piece moved from the bar at the top into that grid, beside the size. In the bar they looked like the main menu.',
      'The main menu has three lines as its icon again, on the home screen and in My stock. Three dots always mean the options for one item.',
      'The note is written, changed and spoken where everything else about a piece is edited. The field is open there right away.',
    ],
  ],
  [
    '0.37',
    '30 Dec 2026, 11:36',
    [
      'The page of a piece is sorted anew. At the top only what helps to find the wood: size, material, number, how many, location, and whether something is reserved.',
      '“Reserved” is one card, grouped by project, so a project’s name stands there once. A tap on a cut opens its options as before.',
      '“Details” is one card with the note, the grain direction, reclaimed or not, and when it was added or edited. “Edit” is beside its title, no longer a big button in the middle of the page.',
      '“Reserve for a project” and “I used it” look equally important now. Only for a piece from Find with a size, “Reserve” is the bright button.',
      'New at the top right of the page: the same three dots as in the lists, with reserve, reserve for another project, “I used it” and edit. “Change project” above the buttons is gone, it is in there.',
      'Repair: the menu behind the three dots could open with its first line cut off and an empty strip at the bottom.',
    ],
  ],
  [
    '0.36',
    '30 Dec 2026, 11:31',
    [
      'Groundwork for “Sync between devices”. It isn’t switched on yet, and nothing leaves this phone. Everything should work as before.',
    ],
  ],
  [
    '0.35',
    '30 Dec 2026, 11:27',
    [
      'New in the main menu: “Maintenance checklist”, for what gets forgotten in the workshop. Seven items are there to start with, such as “Bleed the compressor”.',
      'A tap on an item ticks it, another tap takes the tick off again. Below it stands when it was last done.',
      'The field at the top adds your own items, typed or spoken, one after another. The newest is on top.',
      '“Untick all” at the bottom clears the ticks for the next maintenance day. The dates stay, and there is Undo.',
      '“Remove items” above the list takes out what doesn’t fit, also the ready-made ones, with Undo.',
      'While something is ticked, the main menu shows how many are done.',
      'The checklist is in the backup. Loading an older backup leaves the checklist as it is.',
    ],
  ],
  [
    '0.34',
    '30 Dec 2026, 11:26',
    [
      'Hardware and paint: each one can have up to six pictures, taken on the spot (“Photo”) or picked from the phone (“Gallery”), right below the name instead of at the end of the form.',
      'In the list, a tap on the picture shows it full screen, with a swipe to the next one. A small number says how many there are.',
      'Boxes of screws have their own fields for length and thickness, both optional. The list and the shopping list show them as on the box: “Screws 4 × 50 mm”, short ones before long ones.',
      'Adding hardware first asks “Single pieces” or “Boxes of screws”. For screws the name is already filled in, so the length is the first thing to type.',
      'Repair: a bucket of 2.5 litres no longer claims it “Will be rounded to 3 mm”.',
      'Typing the size into the name works too: “Screws 4x50” fills in both fields.',
    ],
  ],
  [
    '0.33',
    '30 Dec 2026, 11:25',
    [
      'New in the main menu: “App settings”, for how the app looks and behaves on this phone.',
      '“Thickness in drawings” is set there once, for every drawing in the app: “Exaggerated” (as before) or “Realistic”. The example above it changes at once.',
      'The switch under the full screen drawing is gone. Full screen used to start with the real thickness, now it follows the setting.',
      '“Options on a piece” (menu or swipe) moved from the top of the main menu to App settings.',
    ],
  ],
  [
    '0.32',
    '30 Dec 2026, 11:01',
    [
      'Every reserved cut has a label: the letters of its project and a number, for example MB1 and MB2 for “Murphy bed”. It stands on the grey area in the drawing and in every list. Labels and piece numbers are never given twice.',
      'A project’s letters come from its name. “Edit details” on its page changes them.',
      'A tap on a grey area in the drawing says its size and project, also full screen, with “I cut this”, “Change size”, “Move to another project” and “Remove reservation”.',
      'The page of a piece lists what is reserved on it, with the same options.',
      '“Remove reservation” frees the area for other projects and takes the part off its project’s list, so it won’t end up on the shopping list. Undo brings it back.',
      '“I used it” on a piece with reserved cuts asks which ones you cut. The whole piece is still possible.',
      'My stock has a second view, “Reserved”: everything that is reserved, by project. Tick several and mark them as cut in one go. A project’s page leads there too.',
      'After cutting, the size of the offcut is suggested. After several sheets at once, one screen asks for all of them.',
      'Cuts that are still reserved move to the offcut together, so fewer reservations get lost.',
    ],
  ],
  [
    '0.31',
    '30 Dec 2026, 10:29',
    [
      'Shopping list: a field at the top adds anything else, for example sandpaper. Type it or say it, then “Add”. Several can follow one after another.',
      'These items stand under “Other items”. “Got it” takes one off the list, with Undo, and nothing goes into the stock. They count in the number on the cart.',
      'They are not in the text for the supplier. As long as there are any, the button says “Copy for supplier” or “Send to supplier”.',
      'They are in the backup as well.',
    ],
  ],
  [
    '0.30',
    '30 Dec 2026, 09:42',
    [
      'Every piece in My stock and in the results of Find has a button with three dots: reserve, reserve for another project, “I used it” and edit, without opening the piece.',
      'With a size in Find, it says which cut is reserved, for example “Reserve 3× 600 × 400 mm”, and for which project.',
      'To try out: the menu has a switch “Options on a piece”. With “Swipe” the three dots are gone, and pushing a piece to the left shows the options, now in Find too. Only one of the two will stay.',
      'After reserving or editing from the list, the list is back at the same place.',
    ],
  ],
  [
    '0.29',
    '30 Dec 2026, 09:42',
    [
      'Find no longer mentions projects at the start. Which project it is for is asked only when “Reserve for a project” is tapped.',
      'The project picked last stays picked, and its name is on the Reserve button, in My stock too. “Change project” right above it reserves for another one, which is then remembered.',
      'Once that project is done or deleted, Reserve asks again.',
      'What isn’t in stock: “Put it on the shopping list” shows the project as well, with “Change project” above it.',
      'A project’s page: “Find a piece” starts a search for that project, and the back button leads there again. It replaces “Use in Find”.',
    ],
  ],
  [
    '0.28',
    '30 Dec 2026, 09:34',
    [
      'Home screen: a cart next to the menu opens the shopping list, whichever stock is picked. A small number says how much is on it.',
      'It opens with everything: all projects, what is for no project, and hardware and paint that are running low. The button in My projects is gone.',
      'New switch on the list: “By project” shows one project after another, each with its own rough price. “Got it” then counts only for that project.',
      'Copying and sending stays one list for the supplier, equal sizes added up, whichever way it is shown.',
      'A project’s page still has the button for its own list, and from there “See the whole list” leads to everything.',
    ],
  ],
  [
    '0.27',
    '30 Dec 2026, 09:32',
    [
      'Home screen, an experiment: “Sheet wood”, “Hardware” and “Paint” are now a row of pills to swipe, instead of the label with the switch icon. The chosen one always snaps to the middle, and the row goes round without an end.',
      'A short swipe is enough, and tapping a pill at the side brings it to the middle too.',
      'The row stays in one place. With hardware or paint, “Add” and “See” now share the room of all three buttons, so they are bigger there.',
      'Opening the app still starts on sheet wood.',
    ],
  ],
  [
    '0.26.2',
    '30 Dec 2026, 01:24',
    [
      'Saving an edited piece leads back to where Edit was tapped: to the piece’s own page, or to My stock after swiping a row. From the piece’s page it used to end on the home screen.',
    ],
  ],
  [
    '0.26.1',
    '30 Dec 2026, 01:20',
    [
      'A project set to “Done” stays open, like with the other two states. It used to close and show My projects.',
      'My projects: finished projects have their own section “Done” below the others. From six on, the older ones are behind “Everything done”.',
      '“Done” still frees the project’s reserved pieces and takes its parts off the shopping list, and a message says how many pieces, with Undo. New: going straight back to “Planning” or “In progress” brings all of that back.',
    ],
  ],
  [
    '0.26',
    '30 Dec 2026, 01:12',
    [
      'Home screen: a label above the buttons says which stock they are for, at first “Sheet wood”. Tapping it switches to “Hardware” or “Paint”, new, each with a list of its own.',
      'With hardware or paint picked, “Find a piece” goes, “Add” and “See” stay where they are and name what they are for. Opening the app always starts on sheet wood.',
      'Each entry has a big −1 and +1. Holding them counts quickly, as elsewhere.',
      'Hardware is counted by the piece (hinges) or by the box (screws). Paint, varnish and other liquids are counted in buckets, each with its size in litres or ml.',
      'Boxes and buckets are new or opened: “Open one” turns a new one into an opened one, “Empty” takes an opened one away. Both can be undone.',
      '“Running low” puts an entry on the shopping list, another tap takes it off. When the last one is gone, that happens by itself, and adding one takes it off again.',
      'Shopping list: supplies have their own section at the end of the full list, not in the list of a single project. “Got it” asks how many were bought and counts them in. They are in the copied list too, without a price.',
      'Adding: only a name is needed, and a size for paint. Location, product number and a picture are optional. Tap the name of an entry to change or remove it.',
      'Removing or renaming a location includes the supplies kept there.',
      'Backups include supplies. Changed ones count as not backed up, and loading a backup replaces them. The Excel table still holds only wood.',
      'Eight made-up sample entries, for everyone who still has samples. “Remove samples” and “Load samples” include them.',
    ],
  ],
  [
    '0.25.1',
    '30 Dec 2026, 01:10',
    [
      'Page of a piece: when it was added or edited now stands under its note, above “Edit”. It was at the very bottom, as if it belonged to the similar pieces.',
    ],
  ],
  [
    '0.25',
    '30 Dec 2026, 01:06',
    [
      'Reserving from Find with a length and width now reserves only that cut. The rest of the sheet stays free for other projects. The size is added to the project’s parts, unless it is there already. Reserving from My stock still takes the whole piece.',
      'Reserved areas are greyed out on every drawing, with the project’s name where there is room. Where they lie is only an example. New cuts are drawn beside them.',
      'When a cut doesn’t seem to fit beside what is reserved, the app says “May be tight” and still lets you reserve it. It tries one simple arrangement and ignores the grain, so another way of cutting may work.',
      'My stock says “Partly reserved” when something is left. “Hide reserved” hides only what is fully reserved.',
      'After “I used it” or “I cut this”, what other projects had reserved on that sheet moves to the offcut you add, if it fits. If it doesn’t, the app says so, and “Check my stock” looks for those parts again.',
      'Offcuts first, always: Find and “Check my stock” use up offcuts before they cut a full sheet, even if that takes more pieces. In Find, what is already reserved comes last.',
    ],
  ],
  [
    '0.24',
    '30 Dec 2026, 01:03',
    [
      'Adding a piece, “Check and save”: new switch “Reclaimed” below the location, off at first. It is for wood that comes from an earlier project. Leave it alone and nothing else changes. Edit has it too, to put it right later.',
      'A reclaimed piece says so beside its location: in My stock, in Find and on its page.',
      'An offcut of a reclaimed piece is reclaimed as well, without asking. The switch is not shown for offcuts, only later under Edit.',
      'A new piece that is reclaimed is not counted together with one just like it that isn’t: “You already have one of these” does not come up then.',
      'From now on the app remembers what was used: when, how much, reclaimed or not, and for which project. Offcuts that come back are taken off, and Undo takes the entry back. It is not shown anywhere yet; it is there so that a year can be summed up later.',
      'Pieces from before this version count as “not known”, not as new, until the switch is set under Edit.',
      'Backups include all of this. The CSV table has a new column “Reclaimed”: yes, no, or empty where it is not known.',
    ],
  ],
  [
    '0.23',
    '30 Dec 2026, 00:54',
    [
      'My stock: reserved pieces carry an outlined “Reserved” label with a bookmark and the project’s name, and their drawing is faded. Of several alike it says “1 of 3 reserved”, and the drawing stays as it was.',
      'The same label appears in Find, on a piece’s page and in “Reserve from my stock”.',
      'My stock: new filter “Hide reserved”, there as soon as something is reserved. Of several alike the entry stays as long as one is free, and the number of pieces counts only the free ones. “Show all” takes it off, and so does leaving My stock.',
    ],
  ],
  [
    '0.22',
    '30 Dec 2026, 00:56',
    [
      'A project has a status at the top of its page: Planning, In progress or Done. New ones start in Planning.',
      'My projects: sorted into “In progress” and “Planning”. Done moves a project to “Done” at the end of the list, with Undo; it replaces “Finish project”. Tapping another status there brings it back.',
      'Repaired: “Reserve for a project” only offered a new project when all others were done. It now lists the last five that are done as well, below the others. Picking one sets it back to In progress, and says so.',
      'The same list appears in Find, for the shopping list and after “I used it”. A used piece only joins the record of a project that is done, without opening it again.',
      'Four sample projects with made-up parts, for everyone, once. They say “Sample” until their details or parts are changed, or an own piece is reserved or anything is used for them.',
      'Menu: “Remove samples” takes out sample pieces and sample projects together, “Load samples” brings both back. Own and changed ones stay.',
      'A project: “Work on this project” is now called “Use in Find”, so it isn’t mixed up with the status.',
    ],
  ],
  [
    '0.21',
    '30 Dec 2026, 00:55',
    [
      'Menu > Receipts, new: photos of receipts and invoices in one place, the newest first, by month.',
      '“Take a photo” opens the camera. The receipt is saved at once, without any questions.',
      '“Choose a picture or PDF” takes files that are already on the phone, such as an invoice from an email; several at once too.',
      'The date is the day it was added to the app, not the date printed on it.',
      'Tap a receipt: it opens on its own page. Tap it again for full screen, and once more to get close to that spot.',
      'Photos of receipts are kept sharper than those of pieces, so that small print stays readable.',
      'A PDF shows as a tile with its file name, without a preview. “Open PDF” on its page hands it to the phone.',
      '“Send or save” passes a receipt on as a file. “Remove” can be undone.',
      'Backups include all receipts, PDFs too. The menu counts those not backed up yet, and they count for the red dot.',
      'Loading a backup replaces the receipts as well; the question before that says how many there are now and in the backup.',
    ],
  ],
  [
    '0.20',
    '30 Dec 2026, 00:46',
    [
      'Shopping list: a rough price at the top, such as “About €85”, rounded up to the next 5 or 10. Below it says what is not included: parts without a price, cutting costs as long as no price per cut metre is entered, and delivery.',
      'Each material on the list shows its own rough price. “Add a price” opens the page where it is entered.',
      '“Cut to size” uses the price for parts cut to size, by m². Without one it counts whole sheets, and says so. When whole sheets would be cheaper, it says that too.',
      '“Full sheets” uses the price of the sheet size it suggests, without cutting.',
      'Menu > Edit materials and locations > a material > a thickness: new section “Cut to size” with its own price per m² and product number. That number also goes into the copied list.',
      'With a price per cut metre entered, each part counts as one cut along and one across. The real bill may be lower when parts share a cut.',
      'The shopping list button on a project and in My projects shows the rough price as well.',
      'Nothing has a price until one is entered, so at first there is no total.',
    ],
  ],
  [
    '0.19',
    '30 Dec 2026, 00:42',
    [
      'Home screen: back to three buttons. My projects is now the first entry in the menu.',
      'Find a piece: once there is a project, a chip at the top of the first step and of the results says “Choose project”. The one picked stays until it is changed, cleared, finished or deleted.',
      'With a project picked, the button on a piece opened in Find names it, such as “Reserve for Kitchen”, and one tap is enough. In My stock it still asks, with that project first.',
      'Find: materials and thicknesses with none in stock keep their thin line, now say “none in stock”, and can be picked. The result then offers the shopping list for what is missing.',
      'That list asks for a project; “No project” puts it on the overall list only (My projects > Shopping list). “Got it” takes such a line off.',
      'With a project picked, “Put it on a shopping list” in Find goes straight to that project’s list.',
      'Tapping the chip opens the project; “Change” and “Clear” are at the top there, and Back returns to the search. “Work on this project” picks it from My projects.',
      'Every piece has “Reserve for a project” beside “I used it”. It asks for the project, or makes the first one on the way. Of several alike it asks how many, up to what no project has reserved yet.',
      'A reserved piece says so in My stock, in Find and on its page, with “Release from …” there. “Planned” is now called “reserved” everywhere.',
      '“I used it”, and “Used” after a swipe in My stock, ask for the project once there is one. “No project” is the big button at the bottom. A project that has the piece reserved comes first. Without projects nothing is asked.',
      'A project > Reserve from my stock: the whole stock as a list, a tap reserves a piece, another tap releases it. The materials of the project’s parts come first.',
      'A project > Add parts to cut: what “Add parts” was. A new project now opens on its own page with both buttons, instead of asking for a material straight away.',
      'A project lists its reserved pieces, each with “I used it” and “Release”, and what was used from stock for it. That record stays in the archive.',
      '“Check my stock” cuts from the pieces reserved for the project first. Reserved pieces that nothing is cut from stay reserved.',
      'Using a piece that has cuts planned for that project marks those parts as cut; the message says how many.',
      'My projects > New project: besides the title there is now a client, a date, a delivery date and one picture. Only the title is needed; Enter goes on to the client, and Next works straight away.',
      'The date is the day the project was created, and can be changed. Projects from before this version get today’s date.',
      'The picture can come from the camera or the photo library, such as a drawing. It is shown whole, never cropped; tap it on the project’s page for full screen.',
      'My projects: each project shows client, dates and picture, the newest date first.',
      'A project > Edit details, at the bottom: changes all of them. It replaces “Rename”.',
      'A project > Finish project: moves it to “Finished” at the end of My projects, sorted by year. It is the main button once every part is cut or bought. Undo and “Reopen” bring it back.',
      'Finishing releases its reserved pieces, and takes its parts off the shopping list.',
      'Two projects may have the same title.',
      'Backups include all of this, pictures too.',
    ],
  ],
  [
    '0.18.2',
    '30 Dec 2026, 00:41',
    ['Menu: “Share with your workshop” is now “Sync between devices”, with a new icon. It is still marked Soon.'],
  ],
  [
    '0.18.1',
    '30 Dec 2026, 00:40',
    [
      'Menu: “Colour scheme”, “Home photo” and “Piece numbers” are gone. The app is always softened maroon, with the workshop photo and with piece numbers.',
      'A phone that had chosen something else, such as the light scheme or no numbers, switches over by itself. Every piece has kept its number.',
    ],
  ],
  [
    '0.18',
    '30 Dec 2026, 00:25',
    [
      'Quantity in Find, in Add a piece and in “How many did you use?”: hold −1 or +1 down and it keeps counting, slowly at first, then faster. A tap still counts one.',
      'Length and width: −1 and +1 beside the size do the same, 1 mm at a time, and the ruler moves along.',
      'It stops when the finger lifts or slides off the button, and at the lowest and highest number.',
      'Android: a short tick for each number while it counts, a stronger one at every ten.',
    ],
  ],
  [
    '0.17',
    '30 Dec 2026, 00:23',
    [
      'Home: a fourth button, “My projects”. A project is one build, with its own parts and its own shopping list.',
      'My projects > New project: name it, pick material and thickness, then type length, width and pieces. Enter goes to the next field, and after the pieces the part is added and the cursor is back at the length.',
      'Same screen: material and thickness stay for the next part, “Change material” switches them. The name of a part is optional. “Done” also adds a part that is still in the fields.',
      'A project > Check my stock: shows which sheets the parts come from, with all cuts in red, and what is missing. Different parts can share a sheet. 5 mm per saw cut and 10 mm spare per sheet, as in Find.',
      'Same screen: “Leave this one out” works the plan out again without that piece. Nothing is saved before “Plan it like this”.',
      'A planned piece says “Planned for …” in My stock, in Find and on its own page. Other projects don’t count on it; Find still offers it.',
      'A project > “I cut this”: takes the sheet out of the stock, marks its parts as cut and asks for offcuts. Undo brings all of it back.',
      'If a planned piece is used, removed or made smaller elsewhere, it leaves the plan, and the project asks to check the stock again.',
      'Shopping list, for one project or for all together: as parts cut to size, or as the number of full sheets needed. “Copy list” or “Send list” gives plain text for an email.',
      'Same list: “Got it” moves a line to Bought, “Put back” returns it.',
      'Find, with one material, one thickness and a size: if something is missing, “Put it on a shopping list” adds it to a project.',
      'Tap a part to change or remove it. A project can be renamed or deleted at the bottom of its page.',
      'Backups include projects. Older backups still load, without any.',
      'Menu: “Cutting and shopping lists, Soon” is gone.',
    ],
  ],
  ['0.16.4', '30 Dec 2026, 00:23', ['Home, light colour scheme: the thin grey line where the photo ends is gone.']],
  [
    '0.16.3',
    '30 Dec 2026, 00:25',
    [
      'Open the app: the photo on the home screen fades in and zooms out a little until it fits. The buttons work straight away.',
      'It does the same when you come back to the app after more than five minutes, but not when you go back to the home screen inside the app.',
      'With less motion set on the phone, the photo is simply there.',
    ],
  ],
  [
    '0.16.2',
    '30 Dec 2026, 00:22',
    [
      'Message with Undo, on every screen: it floats over the page now, and nothing moves when it comes or goes. Easiest to see on the home screen, for example after adding a piece.',
      'Home: while it shows, it covers the small print and the lower edge of “See my stock”. The button still works above it, and a swipe takes the message away as before.',
      '“Any offcuts?”, where the message stays: on small screens the page can be scrolled clear of it.',
    ],
  ],
  [
    '0.16.1',
    '30 Dec 2026, 00:20',
    [
      'Add a piece > last step: the close-up of the corner fades in while it turns into view. With less motion set on the phone it is simply there.',
    ],
  ],
  [
    '0.16',
    '30 Dec 2026, 00:14',
    [
      'Home > version number: a red dot beside it says that the app was updated since the list of changes was last opened. Opening the list takes it away.',
      'A phone that starts the app for the first time gets no dot, only from its next update on.',
      'Same list: the newest version is always marked, “New” in a filled label until you have seen it, afterwards “Latest” in an outlined one.',
    ],
  ],
  [
    '0.15',
    '29 Dec 2026, 23:38',
    [
      'All sizes are in millimetres now, never centimetres: lists, piece page, 3D drawing, cut sizes, filters, full sheet sizes, messages and the CSV.',
      'Stock already on the phone keeps its real sizes: 207 × 140 cm now reads 2070 × 1400 mm. Prices per sheet size stay with their size. Worth a look at a few pieces.',
      'Backups saved before this version still load, and are converted the same way.',
      'Find or Add > length or width: typed sizes are exact to the millimetre, such as 1235.',
      'Same screens: the ruler moves in steps of 10 mm, and −1 and +1 change the size by 1 mm. It starts at 1000 and 500.',
      'Find > Say what you need: numbers without a unit are millimetres, so “800 by 300” is 800 × 300 mm. Very small ones, such as “2 by 1”, are still metres.',
      'Same place: a unit that is said still counts. “80 centimetres by 30” is 800 × 300 mm, “1 metre 20 by 60” is 1200 × 600 mm.',
      'What fits is worked out as before: 5 mm per saw cut and 10 mm spare per sheet. With less to spare the result says how much: “4 mm to spare, measure first”.',
      'Backup > CSV: the length and width columns are in mm.',
    ],
  ],
  [
    '0.14',
    '29 Dec 2026, 22:21',
    [
      'Menu > Edit materials and locations > a material: new field “Price per cut metre, €”, one for the whole material.',
      'Same page: tap a thickness to open its own page. There: “Price per m², €” and “Possling product number”, once for each full sheet size, because both differ by size.',
      'A thickness’ own page: Enter on the keyboard goes on to the next field.',
      'The material’s page: a thickness with a price shows it underneath, with “from” if its sheet sizes cost differently.',
      'Removing a thickness has moved from the ✕ on the button to the bottom of the thickness’ own page. Undo brings its prices back too.',
      'Prices: 42,50 and 42.50 both work, and an empty field deletes the price. Anything unclear, such as “1.234”, gets a message instead of a guess.',
      'Everything is optional. Backups include it; the CSV and the pieces themselves don’t show it yet.',
    ],
  ],
  [
    '0.13',
    '29 Dec 2026, 19:32',
    [
      'Add a piece > last step: the text about where to write the number is gone. A close-up of the top right corner shows it instead, on the face and on the edge beside it.',
      'Same close-up: it is in the wood of the piece, and turns into view once. It stands still if the phone is set to less motion.',
      'Same close-up: always the same shape and thickness, whatever the piece. No sizes.',
      'Offcuts, and pieces counted together with others, get the same close-up. “Cross out P2 if it’s still there” is now above it.',
      'Dark wood such as walnut: the number is white, here and on the 3D drawing.',
      'Small screens: the framed number is a little smaller, so the close-up and Done fit.',
    ],
  ],
  [
    '0.12',
    '29 Dec 2026, 19:18',
    [
      'My stock > tap an entry with several: every sheet is drawn as a stack, up to 10. With more there are 10 and a label such as “+40”.',
      'Same drawing: turning, tipping and the shadow treat the stack as one. The size labels sit on the lowest sheet, the thickness on the top one.',
      'Same drawing, opened from Find: the cuts in red and the piece number are only on the top sheet.',
      'Tap the drawing for full screen: the stack is there too, also with “Real thickness”.',
      'Lists and results: two lines under the drawing mean “several”, whatever the count. The number beside it is the exact one.',
      'Home > version number: this list of changes replaces the list of features. Versions you have not seen yet are marked “New”.',
    ],
  ],
  [
    '0.11',
    '29 Dec 2026, 19:14',
    [
      'Any larger drawing: the piece number is written on the wood, top right with the long side upright. It is left out where it would be too small or a cut runs through it.',
      'Add a piece > last step: the drawing shows where to write the number.',
      'Add a piece that matches one you have (material, thickness, size, grain and location): it asks whether to count them together or keep them separate.',
      'The same question comes up when you save an offcut. Undo brings back the old count.',
      'A new piece with its own note or photo is always kept separate, without asking.',
    ],
  ],
  [
    '0.10.4',
    '29 Dec 2026, 19:09',
    ['Piece numbers: every entry has one, full sheets included. Menu > Piece numbers switches all of them off or on.'],
  ],
  [
    '0.10.3',
    '29 Dec 2026, 19:07',
    [
      'Find > nothing fits > “Close, but not a match”: one label per problem, such as “68 cm too short”. A second label moves to the next line as a whole.',
    ],
  ],
  [
    '0.10.2',
    '29 Dec 2026, 19:05',
    [
      'Find or Add > tap an answer at the top: the other answers stay visible, and the one you are changing is highlighted.',
      'Next then goes straight back to where you were.',
      'Change the material to one that does not come in the chosen thickness: only the thickness is asked again, with the reason.',
      'Three or more materials are shortened to “3 materials”.',
      'Low screens: the drawing is hidden while you change a size.',
    ],
  ],
  [
    '0.10.1',
    '29 Dec 2026, 18:59',
    [
      'Menu > Piece numbers: new switch.',
      'Find > nothing fits: the empty card has the same layout as a real one.',
      'Full sheets had no number in this version. Changed again in 0.10.4.',
    ],
  ],
  [
    '0.10',
    '29 Dec 2026, 18:55',
    [
      'Add a piece > save: it says which number to write on the piece, such as P43.',
      'My stock, results and the page of a piece show that number. It is in the CSV export too.',
      'Find > nothing fits: first version of the new empty card.',
    ],
  ],
  ['0.9', '29 Dec 2026, 18:50', ['Home: copyright and version under the buttons. Tapping the version opens a page.']],
  [
    '',
    'Earlier on 29 Dec 2026, before there were version numbers',
    [
      '18:48 Home: new logo, a little larger.',
      '18:39 Home: darker photo that fades out at the top and reaches down to about half the screen.',
      '18:37 Menu: “Cutting and shopping lists”, marked Soon.',
      '18:35 Menu > Home photo: switch between the two photos.',
      '18:28 Page of a piece: the drawing floats well above its shadow. Softer shadow since 18:35.',
      '18:22 Add a piece: the grain direction is in words, with the real size of the side since 18:24.',
      '18:18 My stock: filter icon, and a filter for length, width or both.',
      '18:16 Menu: the backup reminder is only a dot on the icon.',
      '18:13 Page of a piece: a finger on the drawing always turns or tips it. Scroll beside it.',
      '18:10 Menu > Colour scheme: softened maroon is the standard.',
      '18:08 I used it, with several there: it asks how many.',
      '18:04 Drawings: thinner size labels. Ruler: a clean edge. Locations: a pin in front.',
      '18:00 Find, when only part of the job is covered: an amber notice says how many are missing.',
      '17:54 Results: cut sizes are written on the wood.',
      '17:48 Quantity and sizes: it says so when a number is limited or rounded.',
      '17:45 Drawings: new wood textures.',
      '17:34 Results: can be sorted, least waste first.',
      '17:31 Open the app again after five minutes: it starts on the home screen and offers a half-entered piece.',
      '17:28 Ruler: settles on a full centimetre.',
      '17:26 Find: “Doesn’t matter” turns into “Clear selection” once something is picked.',
      '17:24 My stock: separate button for the sorting direction.',
      '17:10 Voice input: shows whether it is listening, thinking or done.',
      '16:37 Results: a note about saw cuts, and a warning when it is tight.',
      '16:30 Quantity: plus and minus buttons.',
      '16:21 Android: a short buzz on taps and on every centimetre of the ruler.',
      '16:04 Menu: colour schemes. Voice input no longer stops at a pause.',
      '15:45 Find: say or type everything in one sentence.',
      '15:33 Page of a piece: similar pieces at the bottom.',
      '15:14 My stock: swipe a piece for Edit and Used. The menu opens from the bottom.',
      '14:46 I used it: add several offcuts, one after another.',
      '14:37 First version online.',
    ],
  ],
];
const VERSION = RELEASES[0][0];

// Which version this phone's list of changes was last opened at. '' if never, null if the browser stores nothing.
const CHANGES_KEY = STORAGE_KEY + '-changes';
const seenVersion = () => {
  try {
    return localStorage.getItem(CHANGES_KEY) || '';
  } catch {
    return null;
  }
};
const markVersionSeen = () => {
  try {
    localStorage.setItem(CHANGES_KEY, VERSION);
  } catch {}
};
// The dot beside the version on the home screen, until the list is opened.
const versionIsNew = () => ![VERSION, null].includes(seenVersion());

// Everything above the version seen last is new. If that is not known, only the newest one is.
let unseen = 0;
const openChangelog = () => {
  unseen = versionIsNew()
    ? Math.max(
        1,
        RELEASES.findIndex(([v]) => v && v === seenVersion()),
      )
    : 0;
  markVersionSeen();
};
