// Everything that depends on where the app runs. Another edition can bring its own version of this file.

// Installed from its own address: starts with a small sample stock, keeps the phone's back button in step.
const HOSTED = true;
// The storage name and the backup's app id keep the old working name, so nothing already saved is lost. Never change it.
const STORAGE_KEY = 'sheet-stock';
// Placeholder photos for the sample pieces, by piece number. None here.
const DEMO_PHOTOS = {};

// Gives a file to the person: the phone's share sheet or a download. text = what goes along where it is shared.
// 'shared' or 'saved', false when it was called off.
async function saveFile(f, text) {
  const all = { files: [f], ...(text && { text }) };
  if (touchScreen.matches && navigator.canShare?.(all))
    try {
      await navigator.share(all);
      return 'shared';
    } catch (e) {
      if (e.name === 'AbortError') return false;
    }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(f);
  a.download = f.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
  return 'saved';
}

// where the page behind a shared link is, see share-link.js. Links already sent stop working when the app moves to another address
const PIECE_PAGE = 'piece/';

const boot = () => start();

// The database for syncing, see sync.js. The key only says which project is meant and is no secret: what protects the data is
// firestore.rules on the server. null = no syncing, the menu then says "Soon" beside "Sign in". The page may only talk to addresses named in this file.
const SYNC = {
  project: 'panelpantry-cd35c',
  key: 'AIzaSyAxeBjUVskkSDzJgxgzTqb1G5nAZT4YjpI',
  signIn: 'https://identitytoolkit.googleapis.com/v1',
  token: 'https://securetoken.googleapis.com/v1',
  data: 'https://firestore.googleapis.com/v1',
};

// Scanning barcodes, see scan.js: the reader, a file of our own beside the page, loaded when it is first needed, and the public list
// that is asked for the name of an unknown product. null = no scanning.
// The list is Open Food Facts asked for all kinds of products: it passes the question on to its sister lists (anything from a shop,
// cosmetics, pet food), which the page therefore has to be allowed to talk to as well.
const SCANNER = {
  engine: 'scanner-3.1.9.wasm',
  list: 'https://world.openfoodfacts.org/api/v2/product/',
  sisters: [
    'https://world.openproductsfacts.org',
    'https://world.openbeautyfacts.org',
    'https://world.openpetfoodfacts.org',
  ],
};
