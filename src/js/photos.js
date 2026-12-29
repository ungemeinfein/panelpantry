// Taking photos and making them small.

const shrinkPhoto = (file) =>
  new Promise((ok, no) => {
    const url = URL.createObjectURL(file),
      im = new Image();
    im.onload = () => {
      const k = Math.min(1, (photoDb ? 1280 : 640) / Math.max(im.width, im.height)),
        c = document.createElement('canvas');
      c.width = im.width * k;
      c.height = im.height * k;
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', photoDb ? 0.7 : 0.6));
    };
    im.onerror = () => {
      URL.revokeObjectURL(url);
      no();
    };
    im.src = url;
  });
// the one picture of a project; from the photo library too, as it may well be a drawing
async function addProjectPicture(file) {
  const np = state.np;
  if (!file || !np) return;
  let id,
    err = '';
  try {
    const d = await shrinkPhoto(file),
      had = Object.values(state.pics).includes(d);
    id = addPic(d);
    if (!save() || !(await savePhotos())) {
      if (!had) delete state.pics[id];
      id = '';
      err = 'No room for more photos in this browser.';
    }
  } catch {
    err = 'That photo could not be read.';
  }
  if (state.np !== np || state.v !== 'p_name') return; // left the screen meanwhile
  if (id) np.pic = id;
  state.err = err;
  render();
}
async function addPhotos(files) {
  const f = state.form;
  let err = '';
  for (const file of files) {
    if (f.photos.length >= MAXPICS) {
      err = `${MAXPICS} photos per piece is the limit.`;
      break;
    }
    let d;
    try {
      d = await shrinkPhoto(file);
    } catch {
      err = 'That photo could not be read.';
      continue;
    }
    if (state.form !== f) return; // left the screen meanwhile
    const had = Object.values(state.pics).includes(d),
      id = addPic(d);
    if (f.photos.includes(id)) continue;
    f.photos.push(id);
    if (!save() || !(await savePhotos())) {
      f.photos.pop();
      if (!had) delete state.pics[id];
      err = 'No room for more photos in this browser.';
      break;
    }
  }
  if (state.form === f) {
    state.err = err;
    render();
  }
}
