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
// enough to recognise a sheet or a bucket, also full screen; small, as every device gets them all
const shrinkPhoto = async (file) =>
  (await shrinkImage(file, photoDb ? 960 : 640)).toDataURL('image/jpeg', photoDb ? 0.65 : 0.6);
// the one picture of a project; from the photo library too, as it may well be a drawing
async function addProjectPicture(file) {
  const at = state.v,
    np = state.np;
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
      err = tr('No room for more photos in this browser.');
    }
  } catch {
    err = tr('That photo could not be read.');
  }
  if (state.np !== np || state.v !== at) return; // left the screen meanwhile
  if (id) np.pic = id;
  state.err = err;
  render();
}
// of a piece or a supply, whichever is being typed in
async function addPhotos(files) {
  const form = () => (state.v === 'u_form' ? state.sup : state.form),
    f = form();
  if (!f) return;
  const list = f.pics || f.photos;
  let err = '';
  for (const file of files) {
    if (list.length >= MAXPICS) {
      err = tr`${MAXPICS} is the limit.`;
      break;
    }
    let d;
    try {
      d = await shrinkPhoto(file);
    } catch {
      err = tr('That photo could not be read.');
      continue;
    }
    if (form() !== f) return; // left the screen meanwhile
    const had = Object.values(state.pics).includes(d),
      id = addPic(d);
    if (list.includes(id)) continue;
    list.push(id);
    if (!save() || !(await savePhotos())) {
      list.pop();
      if (!had) delete state.pics[id];
      err = tr('No room for more photos in this browser.');
      break;
    }
  }
  if (form() === f) {
    state.err = err;
    render();
  }
}
