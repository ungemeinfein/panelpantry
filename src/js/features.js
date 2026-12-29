// The version in the small print of the home screen, and what the app can do, in the words of someone who uses it.
// With every update the number goes up: the last part for a repair or a small change (0.9.1), the middle one for something new (0.10).
// A feature shows as new for as long as the version it came with is the current one, apart from the last part.
const VERSION = '0.11';
// [since, icon, title, text], the most useful first
const FEATURES = [
  ['0.11', 'stock', 'Identical pieces', 'Add one just like those you have, and it offers to count them together.'],
  ['0.11', 'tag', 'Number on the drawing', 'It shows where to write it: top right, with the long side upright.'],
  [
    '0.10',
    'tag',
    'Piece numbers',
    'Every entry in your stock has a number, like P43. Write it on the edge and you can tell pieces apart in a stack. You can switch the numbers off in the menu.',
  ],
  ['0.9', 'grain', 'Grain in words', 'Adding a piece now says which side the grain runs along. Tap to switch it.'],
  ['0.9', 'size', 'Filter by size', 'In My stock, show only pieces from a certain length or width.'],
  ['0.9', 'tick', 'Used only some?', 'With several alike, it asks how many you used and keeps the rest.'],
  [
    '0.9',
    'warn',
    'What is missing',
    'When your stock only covers part of a job, it says how many pieces are still missing.',
  ],
  ['0.9', 'turn', 'Turn it with a finger', 'A big drawing floats above its shadow and follows your finger.'],
  ['0.9', 'camera', 'Your own workshop', 'It is on the home screen now. The menu has the old photo too.'],
  [
    '0.8',
    'find',
    'Find a piece',
    'Answer a few questions, or say or type it all at once: “4 pieces of birch ply, 60 by 30”.',
  ],
  ['0.8', 'cut', 'Where to cut', 'Shows the cuts in red, with 5 mm for each saw cut. The least waste comes first.'],
  ['0.8', 'add', 'Add a piece', 'Full sheet or cut piece, with photos and a note if you like.'],
  ['0.8', 'swap', 'Offcuts', 'After using a piece, what is left goes straight back into your stock.'],
  ['0.8', 'stock', 'My stock', 'Everything you have. Filter it, sort it, or swipe a piece to mark it as used.'],
  ['0.8', 'edit', 'Your materials and locations', 'Add your own, rename or remove them.'],
  ['0.8', 'down', 'Backup and export', 'Save everything to a file, or as a table for Excel.'],
  ['0.8', 'look', 'Colour schemes', 'Four dark ones and a light one.'],
  ['0.8', 'place', 'Works without internet', 'Your stock stays on this phone.'],
];
const isNewFeature = ([since]) => since === VERSION.split('.').slice(0, 2).join('.');
