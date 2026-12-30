# Panel Pantry

A small web app for woodworking shops: which sheets and offcuts are in stock, where they are, and which of them a job fits on. It runs on the phone alone. There is no server, no account and no tracking; stock and photos stay in the browser, and it works offline.

Live: https://ungemeinfein.github.io/panelpantry/

## Changing something

1. Edit the files in `src/`. **Never edit `index.html` or `sw.js` at the top level**: they are built.
2. `node build.mjs` puts everything together (Node 20 or newer, nothing to install).
3. `npm test` checks the rules and the sentence search. `npm run test:app` clicks through the app in a real browser (once before: `npm install && npx playwright install chromium`).
4. Commit the source and the built files together. GitHub runs all tests on every push (Actions tab) and also checks that the built files match, but does not hold a failing version back. GitHub Pages serves the top level of `main`, so a push is live after a minute or two, and installed copies update themselves.

`npx prettier --write src tests build.mjs` keeps the formatting the same.

The photo behind the logo is `src/home-workshop.jpg`. To swap it, save another under that name and build: a little higher than wide, about 860 px wide, around 100 KB, already dark, calm in the middle, and without location or camera data. The page darkens it a little more and fades it out by itself.

## Where things are

| Files in `src/js`                                                                                                                                                                                     | What they do                                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `state.js`                                                                                                                                                                                            | All data in one object, how it is saved, and what every short field name means. **Start here.**                                         |
| `stock.js`, `numbers.js`, `cutting.js`, `usage.js`, `projects.js`, `sentence.js`                                                                                                                      | The rules: what fits, how many cuts a sheet gives, what a spoken sentence means. No screen involved, covered by `tests/rules.test.mjs`. |
| `screens.js`, `project-screens.js`, `results.js`, `parts.js`, `ruler.js`, `icons.js`                                                                                                                  | What is on each screen, as HTML text                                                                                                    |
| `actions.js`, `project-actions.js`                                                                                                                                                                    | What a tap does: `data-a="use"` on a button calls `actions.use`                                                                         |
| `render.js`, `undo.js`, `events.js`, `start.js`, `resume.js`                                                                                                                                          | Drawing the current screen, the undo bar, listeners, start-up and conversion of old data, what shows when the app is opened again       |
| `drawing.js`, `textures.js`                                                                                                                                                                           | The 3D piece                                                                                                                            |
| `keyboard.js`, `speech.js`, `haptics.js`, `hold.js`, `swipe.js`, `wheel.js`, `stretch.js`, `menu.js`, `gallery.js`, `photos.js`, `receipts.js`, `supplies.js`, `tasks.js`, `settings.js`, `backup.js` | One phone feature each                                                                                                                  |
| `changelog.js`                                                                                                                                                                                        | The version number and what changed in each                                                                                             |
| `platform.js`, `update.js`                                                                                                                                                                            | What depends on where the app runs                                                                                                      |

`build.mjs` lists the files in the order they run. They share one scope, so a name may exist only once.

A tap goes this way: `events.js` finds the button's `data-a`, the action changes `state`, `render()` draws the screen anew and saves.

## Rules worth keeping

- **Saved data must stay readable.** Phones already hold it. Don't rename fields of `state`, the storage key `sheet-stock` or the backup's app id. If the shape has to change, convert old data in `start.js`.
- **Never give a piece number twice**, and never change one: it stands on the wood (`numbers.js`).
- **Never promise too much.** A cut costs 5 mm (`KERF`), and 10 mm per sheet stay free (`MARGIN`).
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
