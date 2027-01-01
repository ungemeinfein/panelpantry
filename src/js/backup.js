// Export as a table, and loading a backup.

// The stock as a table. Semicolons, decimal commas and the mark at the start are what a German Excel expects.
// Text that starts like a formula gets an apostrophe, so it stays text.
function stockCsv() {
  const q = (v) => {
      let t = String(v ?? '')
        .replace(/\s+/g, ' ')
        .trim();
      if (/^[=+\-@]/.test(t)) t = "'" + t;
      return /[;"]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
    },
    n = (x) => String(x).replace('.', ',');
  return (
    '\ufeff' +
    [
      [
        tr('Number'),
        tr('Material'),
        tr('Thickness (mm)'),
        tr('Length (mm)'),
        tr('Width (mm)'),
        tr('Quantity'),
        tr('Location'),
        tr('Grain along (mm)'),
        tr('Reclaimed'),
        tr('Note'),
      ],
      ...state.stock.map((p) => [
        q(endsText(p)),
        q(nameShown(p.m)),
        n(p.t),
        n(p.l),
        n(p.w),
        p.q,
        q(nameShown(p.loc)),
        showsGrain(p.m) ? n(grainLength(p)) : '',
        [tr('no|answer'), tr('yes|answer')][p.re] || '',
        q(p.note),
      ]),
    ]
      .map((r) => r.join(';'))
      .join('\r\n') +
    '\r\n'
  );
}
const fileName = (type) => `panel-pantry-${new Date().toISOString().slice(0, 10)}.${type}`;
// prices and product numbers of a material in a backup; older backups have none
function readBuying(m) {
  const price = (x) => (typeof x === 'number' && x >= 0 && x < 1e6 ? x : undefined),
    buy = {};
  for (const [k, v] of Object.entries(m.buy || {})) {
    if (!/^\d+(\.\d+)?\|(\d+(\.\d+)?x\d+(\.\d+)?|cut)?$/.test(k) || !v) continue;
    const m2 = price(v.m2),
      no = typeof v.no === 'string' ? v.no.trim().slice(0, 40) : '';
    if (m2 !== undefined || no) buy[k] = { ...(m2 !== undefined && { m2 }), ...(no && { no }) };
  }
  const cut = price(m.cut);
  return { ...(cut !== undefined && { cut }), ...(Object.keys(buy).length && { buy }) };
}
// Receipts in a backup: "receipts" is the list, "files" holds each one as a data URL. They go into the file one by one, so
// that a phone never has to hold all of them as one text.
async function receiptsForBackup() {
  const receipts = [],
    files = [];
  for (const { u, ...r } of state.receipts) {
    const b = await receiptBlob(r.id);
    if (!b) continue;
    files.push(new Blob([`${files.length ? ',' : ',"files":{'}"${r.id}":"${await dataUrl(b)}"`]));
    receipts.push(r);
  }
  if (files.length) files.push('}');
  return { receipts, files };
}
const dataUrl = (blob) =>
  new Promise((ok, no) => {
    const f = new FileReader();
    f.onload = () => ok(f.result);
    f.onerror = no;
    f.readAsDataURL(blob);
  });
// files: [id, file] each, as writeReceipts() takes them; an entry without a proper file is left out
function readReceipts(list, all) {
  const receipts = [],
    files = [];
  for (const r of Array.isArray(list) ? list : []) {
    const id = String(r?.id),
      [, type, text] =
        /^data:(image\/jpeg|application\/pdf);base64,([\w+/]+=*)$/.exec(Object.hasOwn(all || {}, id) ? all[id] : '') ||
        [];
    if (!/^r[a-z0-9]{8,30}$/.test(id) || !type || !(toNumber(r.on) > 0) || receipts.some((x) => x.id === id)) continue;
    files.push([id, new Blob([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], { type })]);
    receipts.push({ id, on: Math.min(toNumber(r.on), 8e15), type, name: String(r.name || '').slice(0, 80) });
  }
  return { receipts, files };
}
// saved colours, see saved-colours.js; what comes from the server goes through here, too
const readSaved = (list) =>
  (Array.isArray(list) ? list : [])
    .map((x) => ({ c: String(x?.c), on: toNumber(x?.on) || 1 }))
    .filter((x, i, all) => isRal(x.c) && x.c !== CLEAR && all.findIndex((y) => y.c === x.c) === i);
// a backup is somebody's file: keep only what the app knows, with the right types
async function readBackup(file) {
  if (!file) return;
  let d;
  try {
    const o = JSON.parse(await file.text()),
      str = (x) => String(x).slice(0, 80);
    if (o.app !== 'sheet-stock' || !Array.isArray(o.stock)) throw 0;
    const pics = Object.fromEntries(
      Object.entries(o.pics || {}).filter(
        ([k, v]) => /^p\d+$/.test(k) && /^data:image\/(jpeg|png|webp|gif);base64,[\w+/=]+$/.test(v),
      ),
    );
    // everything gets a new id, and what refers to it follows
    const freshIds = (list) => (Array.isArray(list) ? list : []).map((x) => [x?.id, newId()]),
      pieceIds = freshIds(o.stock),
      projectIds = freshIds(o.projects);
    d = {
      at: str(o.at || ''),
      pics,
      stock: o.stock
        .map((p, i) => ({
          id: pieceIds[i][1],
          m: str(p.m),
          t: toNumber(p.t),
          l: toNumber(p.l),
          w: toNumber(p.w),
          g: p.g ? 1 : 0,
          q: pieceCount(p.q),
          loc: str(p.loc),
          ...readOrigin(p),
          note: String(p.note || '').slice(0, 300),
          ...(isNumber(p.no) && { no: p.no }),
          ...(readEnds(p.gone).length && { gone: readEnds(p.gone) }),
          ...(toNumber(p.on) > 0 && { on: toNumber(p.on) }),
          ...(toNumber(p.ed) > 0 && { ed: toNumber(p.ed) }),
          photos: (p.photos || []).filter((k) => pics[k]),
          ...(toNumber(p.sq) > 0 && { sq: Math.floor(toNumber(p.sq)) }),
          ...(Array.isArray(p.s) && { s: [String(p.s[0] || '').slice(0, 300)] }),
        }))
        .filter((p) => p.l && p.w && p.t),
      mats: o.mats.map((m) => ({
        n: str(m.n),
        ...(typeof m.as === 'string' && { as: m.as.slice(0, 80) }),
        t: sortedUnique(m.t.map(toNumber)),
        odd: (m.odd || []).map(toNumber),
        full: m.full.map((f) => [toNumber(f[0]), toNumber(f[1])]),
        ...readBuying(m),
      })),
      locs: unique(o.locs.map(str)),
      lastLoc: str(o.lastLoc || ''),
      work: 0, // the projects get new ids
      projects: readProjects(o.projects, new Map(pieceIds), pics, projectIds),
      uses: readUses(o.uses, new Map(projectIds)),
      days: readDays(o.days),
      ...(readSawWidth(o.saw) && { saw: readSawWidth(o.saw) }),
      lastNo: Math.min(999999, Math.floor(toNumber(o.lastNo) || 0)),
    };
    d.given = Object.fromEntries(
      Object.entries(o.given || {})
        .filter(([k]) => /^[A-Z]{1,2}$/.test(k))
        .map(([k, n]) => [k, Math.min(MOST_NUMBER, Math.floor(toNumber(n)))]),
    );
    d.extras = readExtras(o.extras);
    if (o.saved) d.saved = readSaved(o.saved); // older ones have none, then those on the phone stay
    Object.assign(d, readTasks(o.tasks));
    d.supplies = readSupplies(o.supplies, pics, d.locs);
    Object.assign(d, readReceipts(o.receipts, o.files));
    if (!d.locs.length) throw 0;
    if (!o.mm) toMillimetres(d);
  } catch {
    return showError(tr('This file is not a backup of this app.'));
  }
  pendingBackup = d;
  go('load');
}
