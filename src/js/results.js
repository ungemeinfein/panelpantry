function resultsHtml() {
  // when any material will do, solid wood goes last, so a quick jig doesn't eat the oak
  const f = state.find,
    n = neededSize(),
    good = (p) => !f.m.length && woodKind(p.m) === 'solid',
    asc = (a, b) => good(a) - good(b) || area(a) - area(b),
    want = (f.q || 1) - (f.got || 0),
    ul = (a) => `<ul class="list">${a.join('')}</ul>`;
  // once part of a job is cut, the rest has to come from the same material and thickness
  const lock = f.got && f.lock,
    pool = state.stock.filter(suitsFilter(f)).filter((p) => !lock || (p.m === lock.m && p.t === lock.t)),
    pcs = (k) => (k === 1 ? '1 piece' : k + ' pieces');
  const ok = pool.filter((p) => slack(p, n) >= MARGIN).sort(asc),
    tight = pool.filter((p) => slack(p, n) < MARGIN && slack(p, n) >= -TIGHT).sort(asc);
  const close = () =>
    ul(
      tight.map((p) =>
        resultCard(p, n, 0, slack(p, n) < 0 ? `${-slack(p, n)} cm short, measure first` : 'Exact fit, measure first'),
      ),
    );
  if (f.q > 1 && (ok.length || f.got)) {
    // one job, one material and thickness: if either doesn't matter, take the pair that covers most with the fewest sheets
    const ts = unique(ok.map(pieceName))
      .map((k) =>
        planCuts(
          ok.filter((p) => pieceName(p) === k),
          n,
          want,
        ),
      )
      .sort(
        (a, b) =>
          a.missing - b.missing || a.cuts.some((c) => good(c.p)) - b.cuts.some((c) => good(c.p)) || a.sheets - b.sheets,
      );
    const b = ts[0] || { cuts: [], missing: want, sheets: 0 },
      have = want - b.missing;
    let h =
      (f.got
        ? `<p class="where">${f.got} of ${f.q} done<i style="--p:${Math.min(100, (f.got / f.q) * 100)}%"></i></p>`
        : '') +
      `<h1>${!have ? `Nothing more in stock` : b.missing ? `You get ${have} of ${want}` : `${want === 1 ? 'The last one' : (f.got ? 'The other ' : 'All ') + want} from ${b.sheets === 1 ? 'one sheet' : b.sheets + ' sheets'}`}</h1>`;
    if (b.missing) h += `<p class="hint"><strong>${pcs(b.missing)} missing</strong></p>`;
    h += ul(
      b.cuts.map((c) =>
        resultCard(
          c.p,
          n,
          c.n,
          `Cut ${c.n} here${c.times > 1 ? `, on ${c.times} sheets` : ''}`,
          c.cap > c.n ? `Room for ${c.cap}` : '',
        ),
      ),
    );
    if (b.missing && ok.some((p) => cutLayout(p, n, 0).cap > cutLayout(p, n).cap))
      h += `<p>With no room to spare you might get more. Measure first.</p>`;
    if (b.missing && tight.length) h += `<h2>Might just work</h2>` + close();
    return h;
  }
  let h = '';
  const one = (p) => {
    const c = n[1] ? cutLayout(p, n).cap : 0;
    return resultCard(p, n, n[1] ? 1 : 0, c > 1 ? `Room for ${c}` : '');
  };
  if (ok.length)
    h = `<h1>${ok.length === 1 ? 'This one fits' : ok.length + ' fit, smallest first'}</h1>` + ul(ok.map(one));
  // an exact fit may still do; anything smaller is a miss and has to look like one
  if (tight.length && (ok.length || tight.some((p) => slack(p, n) >= 0)))
    h += (ok.length ? `<h2>Might just work</h2>` : `<h1>Might just fit</h1>`) + close();
  if (!h) {
    const off = (p) => Math.min(...f.t.map((t) => Math.abs(p.t - t))),
      off1 = (p) => {
        const t = [...f.t].sort((a, b) => Math.abs(p.t - a) - Math.abs(p.t - b))[0],
          d = toNumber(Math.round(Math.abs(p.t - t) * 10) / 10);
        return `${d} mm too ${p.t > t ? 'thick' : 'thin'}`;
      };
    const other = f.t.length
      ? state.stock
          .filter(
            (p) => allows(f.m, p.m) && !f.t.includes(p.t) && slack(p, n) >= MARGIN && off(p) <= Math.max(3, p.t * 0.35),
          )
          .sort((a, b) => off(a) - off(b) || asc(a, b))
          .slice(0, 2)
      : [];
    // what is missing on each side; far too small is no help and stays away
    const gap = (p) => [Math.max(0, n[0] - Math.max(p.l, p.w)), Math.max(0, (n[1] || 0) - Math.min(p.l, p.w))],
      says = (p) => {
        const [a, b] = gap(p);
        return [a && `${toNumber(a)} cm too short`, b && `${toNumber(b)} cm too narrow`].filter(Boolean).join(', ');
      };
    const small = pool
        .filter((p) => {
          const [a, b] = gap(p);
          return a <= n[0] * 0.4 && b <= (n[1] || 0) * 0.4;
        })
        .sort((a, b) => slack(b, n) - slack(a, n))
        .slice(0, 2),
      k = pool.reduce((a, p) => a + (p.q || 1), 0);
    const miss = (p, t, c) =>
      `<li><button class="piece" id="p-${p.id}" data-a="open" data-v="${p.id}" data-n="${c}"><span>${factsHtml(p, pieceName(p).replace(/ mm$/, '\u00a0mm'), 1)}<span class="tag">${t}</span></span><span class="pic">${miniDrawing(p)}${amountHtml(p)}</span></button></li>`;
    h = `<div class="nofit">${SADWOOD}<h1>Nothing fits</h1><p>${!pool.length ? 'None of that in your stock' : k === 1 ? 'The only one you have is too small' : k === 2 ? 'Both you have are too small' : `All ${k} you have are too small`}</p></div>`;
    if (small.length || other.length)
      h += `<section class="misses"><h2>Close, but not a match</h2><ul class="rows">${small.map((p) => miss(p, says(p), 0)).join('')}${other.map((p) => miss(p, off1(p), n[1] ? 1 : 0)).join('')}</ul></section>`;
  }
  return h;
}
