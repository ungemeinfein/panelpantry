// what to say about a piece with hardly anything to spare, or slightly too small
const tightText = (mm) =>
  mm < 0
    ? tr`${-mm} mm short, measure first`
    : mm
      ? tr`${mm} mm to spare, measure first`
      : tr('Exact fit, measure first');
const allFrom = (n, more, sheets) =>
  sheets === 1
    ? n === 1
      ? tr('The last one from one sheet')
      : more
        ? tr`The other ${n} from one sheet`
        : tr`All ${n} from one sheet`
    : more
      ? tr`The other ${n} from ${sheets} sheets`
      : tr`All ${n} from ${sheets} sheets`;
// What fits: whole pieces, several cuts from as few sheets as possible, and near misses. As [heading, what is below it]: the switch for
// the drawings goes in between, so the heading and the sorting stay where they are when the stack, which has no such switch, takes over
function resultsHtml() {
  // when any material will do, solid wood goes last, so a quick jig doesn't eat the oak
  const f = state.find,
    n = neededSize(),
    good = (p) => !f.m.length && woodKind(p.m) === 'solid',
    // offcuts first, then full sheets, and last what is reserved already
    rank = new Map(state.stock.map((p) => [p, freeCount(p) ? +isFullSheet(p) : 2])),
    first = (a, b) => good(a) - good(b) || rank.get(a) - rank.get(b),
    asc = (a, b) => first(a, b) || area(a) - area(b),
    want = (f.q || 1) - (f.got || 0),
    ul = (a) => `<ul class="list">${a.join('')}</ul>`;
  // once part of a job is cut, the rest has to come from the same material and thickness
  const lock = f.got && f.lock,
    pool = state.stock.filter(suitsFilter(f)).filter((p) => !lock || (p.m === lock.m && p.t === lock.t));
  const ok = pool.filter((p) => slack(p, n) >= MARGIN).sort(asc),
    tight = pool.filter((p) => slack(p, n) < MARGIN && slack(p, n) >= -TIGHT).sort(asc);
  const close = () => ul(tight.map((p) => resultCard(p, n, 0, tightText(slack(p, n)))));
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
        ? `<p class="where">${tr`${f.got} of ${f.q} done`}<i style="--p:${Math.min(100, (f.got / f.q) * 100)}%"></i></p>`
        : '') +
      (b.missing
        ? `<div class="short">${icon('warn')}<div><h1>${have ? tr`${have} of ${want} fit` : tr('Nothing more in stock')}</h1><p>${tr`${b.missing} still missing`}</p></div></div>`
        : `<h1>${allFrom(want, f.got, b.sheets)}</h1>`);
    let below = ul(
      b.cuts.map((c) =>
        resultCard(
          c.p,
          n,
          c.n,
          c.times > 1 ? tr`Cut ${c.n} here, on ${c.times} sheets` : tr`Cut ${c.n} here`,
          c.cap > c.n ? tr`Room for ${c.cap}` : '',
          1,
        ),
      ),
    );
    if (b.missing && ok.some((p) => cutLayout(p, n, 0).cap > cutLayout(p, n).cap))
      below += `<p>${tr('With no room to spare you might get more. Measure first.')}</p>`;
    if (b.missing && tight.length) below += `<h2>${tr('Might just work')}</h2>` + close();
    return [h, below];
  }
  let h = '',
    below = '';
  const more = (p) => {
      const [room] = n[1] ? roomsOf(p, n) : [],
        c = room && room.tier < 3 ? room.cap : 0;
      return c > 1 ? tr`Room for ${c}` : '';
    },
    one = (p) => resultCard(p, n, n[1] ? 1 : 0, more(p));
  if (ok.length === 1) [h, below] = [`<h1>${tr('This one fits')}</h1>`, ul(ok.map(one))];
  if (ok.length > 1) {
    const { by, compare } = sorting();
    ok.sort((a, b) => (by === 'waste' && first(a, b)) || compare(a, b) || asc(a, b));
    const k = countPieces(ok),
      text = tr`${ok.length} fit`;
    h = `<div class="links sort"><h1>${k === ok.length ? text : countButton(text)}</h1>${sortButtons(1)}${deckSwitch()}${countNote(ok.length, k)}</div>`;
    // as a stack, what might just work stands at the end of the row, with the same words below it
    if (deckOn())
      return [
        h,
        `<div id="hits">${deckHtml([...deckGroups(ok, 1), ...(tight.length ? [tight] : [])], (p) =>
          tight.includes(p)
            ? { tag: tightText(slack(p, n)) }
            : { count: n[1] ? 1 : 0, tag: n[1] && tightFit(p, n, 1), extra: more(p) },
        )}</div>`,
      ];
    below = `<div id="hits">${ul(ok.map(one))}</div>`;
  }
  // an exact fit may still do; anything smaller is a miss and has to look like one
  if (tight.length && (ok.length || tight.some((p) => slack(p, n) >= 0))) {
    if (ok.length) below += `<h2>${tr('Might just work')}</h2>${close()}`;
    else [h, below] = [`<h1>${tr('Might just fit')}</h1>`, close()];
  }
  if (!h) {
    const off = (p) => Math.min(...f.t.map((t) => Math.abs(p.t - t))),
      off1 = (p) => {
        const t = [...f.t].sort((a, b) => Math.abs(p.t - a) - Math.abs(p.t - b))[0],
          d = toNumber(Math.round(Math.abs(p.t - t) * 10) / 10);
        return p.t > t ? tr`${decimal(d)} mm too thick` : tr`${decimal(d)} mm too thin`;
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
    const gap = (p) => [Math.max(0, n[0] - longSide(p)), Math.max(0, (n[1] || 0) - shortSide(p))],
      says = (p) => {
        const [a, b] = gap(p);
        return [a && tr`${toNumber(a)} mm too short`, b && tr`${toNumber(b)} mm too narrow`].filter(Boolean);
      };
    const small = pool
        .filter((p) => {
          const [a, b] = gap(p);
          return a <= n[0] * 0.4 && b <= (n[1] || 0) * 0.4;
        })
        .sort((a, b) => slack(b, n) - slack(a, n))
        .slice(0, 2),
      k = countPieces(pool);
    const miss = (p, tags, count) => stockRow(p, pieceName(p), { tags, count });
    h = `<div class="nofit"><h1>${tr('Nothing fits')}</h1><p>${!pool.length ? tr('None of that in your stock') : k === 1 ? tr('The only one you have is too small') : k === 2 ? tr('Both you have are too small') : tr`All ${k} you have are too small`}</p>${emptyCard()}</div>`;
    if (small.length || other.length)
      h += `<section class="misses"><h2>${tr('Close, but not a match')}</h2>${listHtml([...small.map((p) => miss(p, says(p), 0)), ...other.map((p) => miss(p, [off1(p)], n[1] ? 1 : 0))])}</section>`;
  }
  return [h, below];
}
