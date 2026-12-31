# Panel Pantry

A small web app for woodworking shops: which sheets and offcuts are in stock, where they are, and which of them a job fits on. It runs on the phone alone, without an account and without tracking, and works offline. Whoever signs in shares stock and projects between devices through a small database (Firebase); receipts never leave the device.

Live: https://ungemeinfein.github.io/panelpantry/

## Changing something

1. Edit the files in `src/`. **Never edit `index.html` or `sw.js` at the top level**: they are built.
2. `node build.mjs` puts everything together (Node 20 or newer, nothing to install).
3. `npm test` checks the rules and the sentence search. `npm run test:app` clicks through the app in a real browser (once before: `npm install && npx playwright install chromium`).
4. `npm run test:sync` checks syncing and who may read what, against Firebase's own test server on this computer (needs Java 21).
5. Commit the source and the built files together. GitHub runs all tests on every push (Actions tab) and also checks that the built files match, but does not hold a failing version back yet. GitHub Pages serves the top level of `main`, so a push is live after a minute or two, and installed copies update themselves.

**To hold failing versions back:** in the repository's Settings > Pages, set Source to “GitHub Actions”. From then on the job `publish` in `.github/workflows/test.yml` puts a version live only after all tests passed, about six minutes after the push. Setting it back to “Deploy from a branch” (main, root) undoes it. Nothing else has to change, the weekly prices follow by themselves.

`npx prettier --write src tests build.mjs` keeps the formatting the same.

The photo behind the logo is `src/home-workshop.jpg`. To swap it, save another under that name and build: a little higher than wide, about 860 px wide, around 100 KB, already dark, calm in the middle, and without location or camera data. The page darkens it a little more and fades it out by itself.

## Where things are

| Files in `src/js`                                                                                                                                                                                                                                                                                 | What they do                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `state.js`                                                                                                                                                                                                                                                                                        | All data in one object, how it is saved, and what every short field name means. **Start here.**                                                                                            |
| `stock.js`, `numbers.js`, `cutting.js`, `usage.js`, `days.js`, `projects.js`, `prices.js`, `sentence.js`                                                                                                                                                                                          | The rules: what fits, how many cuts a sheet gives, what a spoken sentence means. No screen involved, covered by `tests/rules.test.mjs`.                                                    |
| `screens.js`, `project-screens.js`, `results.js`, `list-item.js`, `parts.js`, `ruler.js`, `icons.js`                                                                                                                                                                                              | What is on each screen, as HTML text                                                                                                                                                       |
| `actions.js`, `project-actions.js`                                                                                                                                                                                                                                                                | What a tap does: `data-a="use"` on a button calls `actions.use`                                                                                                                            |
| `render.js`, `undo.js`, `events.js`, `start.js`, `resume.js`                                                                                                                                                                                                                                      | Drawing the current screen, the undo bar, listeners, start-up and conversion of old data, what shows when the app is opened again                                                          |
| `drawing.js`, `textures.js`, `reference.js`, `plan.js`                                                                                                                                                                                                                                            | The 3D piece, and the flat cutting plan of it                                                                                                                                              |
| `keyboard.js`, `speech.js`, `haptics.js`, `hold.js`, `swipe.js`, `wheel.js`, `stretch.js`, `menu.js`, `gallery.js`, `photos.js`, `share.js`, `share-link.js`, `search.js`, `receipts.js`, `supplies.js`, `colour-card.js`, `buy-more.js`, `tasks.js`, `statistics.js`, `settings.js`, `backup.js` | One phone feature each                                                                                                                                                                     |
| `ral.js`                                                                                                                                                                                                                                                                                          | The RAL Classic colours: code, name and the closest a screen gets                                                                                                                          |
| `samples.js`                                                                                                                                                                                                                                                                                      | Takes away what is left of the made-up samples that the app came with up to 0.78. Can go once no device or backup is that old                                                              |
| `changelog.js`                                                                                                                                                                                                                                                                                    | The version number and what changed in each                                                                                                                                                |
| `helpers.js`, `presets.js`                                                                                                                                                                                                                                                                        | Small tools without any knowledge of the app, and what a fresh app starts with                                                                                                             |
| `card-menu.js`, `ask.js`, `reserved.js`, `corner.js`, `delete.js`                                                                                                                                                                                                                                 | The three dots on a piece, the question behind Reserved and Used, everything about reserved cuts, where to write the number, deleting what was entered by mistake (hardware and paint too) |
| `supply-list.js`, `supply-form.js`, `similar.js`, `supply-twin.js`, `ran-out.js`                                                                                                                                                                                                                  | Hardware and paint: their lists, adding one, noticing one that is already there, and the last one being gone                                                                               |
| `shop.js`, `shop-line.js`, `extras.js`                                                                                                                                                                                                                                                            | The shopping list: where its lines lead, the three dots of a line, and what was marked as bought                                                                                           |
| `visitor.js`                                                                                                                                                                                                                                                                                      | The page for somebody who has nothing here yet, and what counts as somebody's own things                                                                                                   |
| `guests.js`                                                                                                                                                                                                                                                                                       | Guests, the owner's side: the reduced copy they may read, inviting and removing; and the way in with an invitation                                                                         |
| `guest-view.js`                                                                                                                                                                                                                                                                                   | Guests, their side: what they see and may tap, and going to somebody else's stock and back                                                                                                 |
| `platform.js`, `update.js`                                                                                                                                                                                                                                                                        | What depends on where the app runs                                                                                                                                                         |

`prices.js` holds the supplier's prices and product numbers. `tools/check-prices.mjs` compares them with the online list every Monday (Actions tab, “Prices”): changed prices go live by themselves, and the run turns red when something needs a look.

Every list uses the same item, `list-item.js`; which list shows what, and why, is in [docs/list-items.md](docs/list-items.md). How a button looks, and what stays at the bottom of the screen, is in [docs/buttons.md](docs/buttons.md). Switches, rows and the order in App settings and the main menu are in [docs/settings.md](docs/settings.md).

`src/piece/` is the page behind the link that “Share” sends along, built into `piece/index.html`. It borrows the drawing from the app and gets everything else from the link itself (`share-link.js`), so nothing is stored for it. Sent links must keep working: add to the link, never change what a letter in it means.

`build.mjs` lists the files in the order they run. They share one scope, so a name may exist only once.

A tap goes this way: `events.js` finds the button's `data-a`, the action changes `state`, `render()` draws the screen anew and saves.

## Moving to another address

The app does not care where it is served: every path in `src/` is relative, the tests run it at another address than the live one, and the address is written down once, as `ADDRESS` in `build.mjs` (plus the link at the top of this file). Changing that line and publishing somewhere else is all the code needs. What takes care is what the phones hold, because a browser keeps everything per address:

- **Stock, projects, hardware, pictures** come back by signing in at the new address, if the device was signed in and had a connection before. On a device that never signed in, they exist only there.
- **Receipts and App settings are never synced.** They, and everything on a device that was not signed in, move only with “Save a backup” at the old address and “Load a backup” at the new one.
- **Signing in** has to be done once more on every device. Should the key in `platform.js` ever be limited to certain websites in the Google Cloud console, the new address has to be added there.
- **Installed copies** keep opening the old address. Leave the old one in place for a while, with a version whose home screen says where the app is now and offers the backup; then install anew from the new address.
- **Links to shared pieces** that were already sent point to the old address. They carry everything after the `#`, so a small page left at `piece/` of the old address that passes the visitor on, `#` included, keeps them working.
- The saved names (`sheet-stock…`) and the syncing stay as they are.

Until then the app shares its address, and with it everything a browser stores, with the other pages under the same `github.io` name. Those pages could read the stock, the receipts and the sign-in on a device that opens them. Nothing inside the app can prevent that, only an address of its own can; so no page under that name should load scripts from elsewhere.

## Syncing

Each device keeps everything itself and compares notes with the server every few seconds: `sync.js` (what is sent and when, signing in), `merge.js` (what happens when two devices changed the same thing), `blocks.js` (numbers for labels, given to each device in advance so that no two devices use the same one).

- **`firestore.rules` is what protects the data**, not the key in `platform.js`, which is public by design. Only the people on a workspace's member list can read or write it, and that list can only be changed in the Firebase console. Changed rules have to be published there by hand; run `npm run test:sync` first.
- A workspace is a document `workspaces/<name>` with `name` (text) and `members` (a list of user ids). Everything in it is under `shared`, one entry per piece, project and so on, and the pictures one by one under `photos` (`sync-photos.js`). `items` is where the entries were up to 0.52 and can only be read. One account, one stock: each person is on the list of one workspace only. The list can hold several people, for a workshop that wants that one day.
- Whatever is added to `state` and should be shared has to be named in `sync.js`; anything else stays on the device. **Receipts are never sent.** Pictures are called differently on each device: a new kind of thing with pictures needs its field in `withPictures()` and `picturesShared()`.
- **Signed out** there are two cases (`visitor.js`). A device with nothing of its own shows one page with the way in; a device that has been used without signing in keeps the whole app for good. Nothing somebody entered may ever end up behind the sign-in.
- **Guests** may look at a stock and change nothing (`guests.js`, `guest-view.js`). They never read `shared`, only `window`, a reduced copy the owner's devices write once somebody was invited, and single pictures by name. **A new field stays hidden from guests until it is named in `windowItems()` and `readWindowPiece()`, a new button or screen until it is on the lists in `guest-view.js`.** An invitation (`invites/<code>`) is used up in the same step that puts the person on the list (`guests/<uid>`). On the device, somebody else's stock has a storage place of its own (`SLOT` in `state.js`), so it never mixes with one's own. New accounts have to be allowed in the Firebase console (Authentication, Settings, User actions); an account alone opens nothing, and no rule lets it create a workspace.
- **Giving an account another workspace** is done in the console: create the new one with that person as its only member, then take the person off the old list. Nothing is copied or erased. The devices notice it at the next round and go over (`moveToOwn()`), except one with changes that were never sent, which asks first.
- Signing out sends what is waiting first and needs a connection. What went into the shared list doesn't come back on the device, or it would be added twice.
- What happened on which day (`days.js`) is worked out by comparing the stock before and after, so whatever replaces the stock as a whole has to call `forgetDay()`, and `removeSamples()` if it can be from before 0.79.
- New things get their id from `newId()`, never "the highest one + 1".
- `tidyProjects()` runs on every device and has to come to the same result everywhere, or two devices would correct each other forever.

## Barcodes

`scan.js` has the camera and the screens, `barcode.js` the rules. The reader is [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) (MIT, with ZXing-C++, Apache 2.0): `src/vendor/zxing-reader.js` goes into the page, `scanner-3.1.9.wasm` beside it is loaded once and kept through updates (`sw.js`). For a newer version replace both, and the number in `platform.js`, `sw.js` and the file's name.

A known barcode is found in the app's own list (`eans`). Only an unknown one is looked up, at Open Food Facts asked for all kinds of products, which covers its sister lists for shop goods, cosmetics and pet food (free, no key, data under the Open Database License), and nothing but the number is sent. Those lists know groceries well and screws and paint hardly at all. Bars that are not black on white (white on red, blue on red) are read from a grey picture mixed so that they stand out, see `clearestMix()` in `barcode.js`.

## Rules worth keeping

- **Saved data must stay readable.** Phones already hold it. Don't rename fields of `state`, the storage key `sheet-stock` or the backup's app id. If the shape has to change, convert old data in `start.js`.
- **Never give a piece number twice**, and never change one: it stands on the wood (`numbers.js`).
- **Never promise too much.** A cut costs what the saw blade is wide (`sawWidth()`, 5 mm unless set in App settings), and 10 mm per sheet stay free (`MARGIN`).
- **Millimetres everywhere, never centimetres**, on screen and in saved data. Up to version 0.14 sizes were saved in cm; data without the mark `mm` is converted once by `toMillimetres()`.
- **Anything a person typed goes through `esc()`** before it becomes HTML. The page's security policy also blocks any script but its own.
- **Every update raises the version** with an entry on top of `changelog.js`, in the same commit: the last part for a small change, the middle one for a new feature. One line per change, small ones too, saying where to look and what should happen.
- **Big and simple.** Main buttons are at least 76 px high, and each screen asks one question.
- Other apps share this address. Storage and cache names keep their own prefix, and only those are touched.

- **Receipts have a database of their own** (`receipts.js`) and are read one at a time: there will be hundreds, while the photos of pieces are all in memory. No real receipts in this repository, its files or its tests.

## Oddities that are there on purpose

- Speech recognition restarts itself, because Android stops at the first pause and repeats what it already sent.
- `fixMishearings` has to run before materials are looked up.
- Opening the menu or a photo adds a step to the history, so that the phone's back button closes it.
- An iPhone app on the home screen gets no speech recognition; the keyboard's own microphone stands in.
