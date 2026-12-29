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
        ...(showsNumbers() ? ['Number'] : []),
        'Material',
        'Thickness (mm)',
        'Length (mm)',
        'Width (mm)',
        'Quantity',
        'Location',
        'Grain along (mm)',
        'Note',
      ],
      ...state.stock.map((p) => [
        ...(showsNumbers() ? [p.no || ''] : []),
        q(p.m),
        n(p.t),
        n(p.l),
        n(p.w),
        p.q,
        q(p.loc),
        showsGrain(p.m) ? n(grainLength(p)) : '',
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
    if (!/^\d+(\.\d+)?\|(\d+(\.\d+)?x\d+(\.\d+)?)?$/.test(k) || !v) continue;
    const m2 = price(v.m2),
      no = typeof v.no === 'string' ? v.no.trim().slice(0, 40) : '';
    if (m2 !== undefined || no) buy[k] = { ...(m2 !== undefined && { m2 }), ...(no && { no }) };
  }
  const cut = price(m.cut);
  return { ...(cut !== undefined && { cut }), ...(Object.keys(buy).length && { buy }) };
}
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
    d = {
      at: str(o.at || ''),
      pics,
      stock: o.stock
        .map((p, i) => ({
          id: i + 1,
          m: str(p.m),
          t: toNumber(p.t),
          l: toNumber(p.l),
          w: toNumber(p.w),
          g: p.g ? 1 : 0,
          q: pieceCount(p.q),
          loc: str(p.loc),
          note: String(p.note || '').slice(0, 300),
          ...(isNumber(p.no) && { no: p.no }),
          ...(toNumber(p.on) > 0 && { on: toNumber(p.on) }),
          ...(toNumber(p.ed) > 0 && { ed: toNumber(p.ed) }),
          photos: (p.photos || []).filter((k) => pics[k]),
          ...(toNumber(p.sq) > 0 && { sq: Math.floor(toNumber(p.sq)) }),
          ...(Array.isArray(p.s) && { s: [String(p.s[0] || '').slice(0, 300)] }),
        }))
        .filter((p) => p.l && p.w && p.t),
      mats: o.mats.map((m) => ({
        n: str(m.n),
        t: sortedUnique(m.t.map(toNumber)),
        odd: (m.odd || []).map(toNumber),
        full: m.full.map((f) => [toNumber(f[0]), toNumber(f[1])]),
        ...readBuying(m),
      })),
      locs: unique(o.locs.map(str)),
      lastLoc: str(o.lastLoc || ''),
      projects: readProjects(o.projects, new Map(o.stock.map((p, i) => [p.id, i + 1]))),
      lastNo: Math.min(999999, Math.floor(toNumber(o.lastNo) || 0)),
    };
    if (!d.locs.length) throw 0;
    if (!o.mm) toMillimetres(d);
  } catch {
    return showError('This file is not a backup of this app.');
  }
  pendingBackup = d;
  go('load');
}
