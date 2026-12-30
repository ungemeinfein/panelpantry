// Taking photos and making them small.

// the picture on a canvas, its longest side no longer than that
const shrinkImage = (file, side) =>
  new Promise((ok, no) => {
    const url = URL.createObjectURL(file),
      im = new Image();
    im.onload = () => {
      const k = Math.min(1, side / Math.max(im.width, im.height)),
        c = document.createElement('canvas'),
        x = c.getContext('2d');
      c.width = im.width * k;
      c.height = im.height * k;
      x.fillStyle = '#fff'; // behind a see-through picture, which a JPEG would turn black
      x.fillRect(0, 0, c.width, c.height);
      x.imageSmoothingQuality = 'high';
      x.drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c);
    };
    im.onerror = () => {
      URL.revokeObjectURL(url);
      no();
    };
    im.src = url;
  });
const shrinkPhoto = async (file) =>
  (await shrinkImage(file, photoDb ? 1280 : 640)).toDataURL('image/jpeg', photoDb ? 0.7 : 0.6);
// the one picture of a project or of a supply; from the photo library too, as it may well be a drawing
async function addProjectPicture(file) {
  const at = state.v,
    form = () => (at === 'u_form' ? state.sup : state.np),
    np = form();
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
  if (form() !== np || state.v !== at) return; // left the screen meanwhile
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
