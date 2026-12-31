// What a fresh app starts with.

// Starting presets: thicknesses (mm) and full sheets (mm) from the Holz Possling online price list.
// They are copied into the saved state, where the user adds, renames and removes them.
const startMaterials = () => [
  { n: 'MDF', t: [3, 4, 5, 6, 8, 10, 12, 16, 19, 22, 25], full: [[2800, 2070]] },
  {
    n: 'Birch ply',
    t: [4, 6.5, 9, 12, 15, 18, 21, 24, 27, 30],
    full: [
      [2500, 1250],
      [3000, 1500],
    ],
  },
  { n: 'Chipboard', t: [8, 10, 13, 16, 19, 22, 25], full: [[2800, 2070]] },
  { n: 'White chipboard', t: [12, 16, 19, 22, 25], full: [[2800, 2070]] },
  { n: 'OSB', t: [12, 15, 18, 22], full: [[2500, 1250]] },
  { n: 'Spruce 3-ply', t: [19, 22, 27], full: [[5000, 2050]] },
  { n: 'Oak panel', t: [19, 26, 27, 38], full: [] },
];
const startLocations = () => ['Workshop', 'Storage shed'];

// What the app came with is saved under its English name on every device, and shown in the language of this one. Once renamed, it is
// somebody's own and stays as typed.
const NAMES_SHOWN = {
  'Birch ply': tr('Birch ply'),
  Chipboard: tr('Chipboard'),
  'White chipboard': tr('White chipboard'),
  'Spruce 3-ply': tr('Spruce 3-ply'),
  'Oak panel': tr('Oak panel'),
  Workshop: tr('Workshop'),
  'Storage shed': tr('Storage shed'),
  'Bleed the compressor': tr('Bleed the compressor'),
  'Change the saw blades': tr('Change the saw blades'),
  'Empty the dust extractor': tr('Empty the dust extractor'),
  'Clean the extractor filters': tr('Clean the extractor filters'),
  'Sharpen chisels and plane blades': tr('Sharpen chisels and plane blades'),
  'Clean and wax the machine tables': tr('Clean and wax the machine tables'),
  'Check first aid kit and fire extinguisher': tr('Check first aid kit and fire extinguisher'),
};
const nameShown = (name) => (Object.hasOwn(NAMES_SHOWN, name) ? NAMES_SHOWN[name] : name);
