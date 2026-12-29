// the colour scheme belongs to the phone, not to the stock, so it has its own place
const LOOKS = [
  ['', 'Softened maroon', '#271413'], // the standard one; the splash screen and the icons have the same background
  ['charcoal', 'Warm charcoal', '#211716'],
  ['mahogany', 'Dusty mahogany', '#352322'],
  ['maroon', 'Brand maroon', '#2A0606'],
  ['light', 'Light', '#E0EDE4'],
];
const setLook = (k) => {
  const l = LOOKS.find((x) => x[0] === k) || LOOKS[0],
    h = document.documentElement;
  if (l[0]) h.dataset.look = l[0];
  else delete h.dataset.look;
  document.querySelector('meta[name=theme-color]').content = l[2];
  try {
    localStorage.setItem(STORAGE_KEY + '-look', l[0]);
  } catch {}
  document.querySelectorAll('canvas.box').forEach((c) => c.closest('.hid') || paintBox(c));
};
