// The screens of projects and shopping lists, see projects.js.

const PROJECT_SCREENS = [
  'projects',
  'archive',
  'p_name',
  'project',
  'p_stock',
  'p_mat',
  'p_thick',
  'p_part',
  'check',
  'shop',
  'p_pick',
];
const projectsText = (n) => (n === 1 ? '1 project' : n + ' projects');
const partsText = (n) => (n === 1 ? '1 part' : n + ' parts');
// the mark of a reserved piece, and for whom; on a project's own pages only what others have reserved
// short: without the names, where the page says more further down
const plannedHtml = (p, short) => {
  const except = PROJECT_SCREENS.includes(state.v) ? state.pr : 0,
    by = plannedFor(p.id, except);
  if (!by.length) return '';
  const { full, partly } = reservedCount(p, except),
    text =
      full === p.q
        ? 'Reserved'
        : p.q === 1
          ? 'Partly reserved'
          : full && partly
            ? `${full} reserved, ${partly} partly`
            : `${full || partly} of ${p.q} ${full ? '' : 'partly '}reserved`;
  return `<span class="reserved"><span class="tag">${icon('mark')}<span>${text}</span></span>${short ? '' : `<span>${by.map(({ pr }) => `<span class="who">${projectHtml(pr)}</span>`).join('')}</span>`}</span>`;
};
// what has become of parts, one label each; nothing for what is still open
const statusTags = (s, q) => {
  const tag = (n, word, c = '') =>
    n ? `<span class="tag ${c}">${n === q ? word[0].toUpperCase() + word.slice(1) : `${n} ${word}`}</span>` : '';
  const a = tag(s.buy, 'to buy', 'tobuy') + tag(s.planned, 'from stock') + tag(s.got, 'bought') + tag(s.cut, 'cut');
  return a ? `<span class="tags">${a}</span>` : '';
};
const partRow = (pr, x) =>
  listItem({
    id: `part-${x.id}`,
    open: ['editpart', x.id],
    title: bigSizeHtml(x),
    what: esc(x.name),
    extra: statusTags(partStatus(pr, x), x.q),
    amount: x.q,
  });
const byKind = (parts) =>
  unique(parts.map(kindOf))
    .map((k) => parts.filter((x) => kindOf(x) === k))
    .sort((a, b) => a[0].m.localeCompare(b[0].m) || a[0].t - b[0].t);
const partsHtml = (pr) =>
  byKind(pr.parts)
    .map(
      (a) =>
        `<section class="field"><h2>${esc(pieceName(a[0]))}</h2>${listHtml(a.map((x) => partRow(pr, x)))}</section>`,
    )
    .join('');
// one sheet with all its cuts; links = what can be done with it
const sheetCard = (pr, s, links) => {
  const p = typeof s.p === 'object' ? s.p : pieceById(s.p),
    parts = unique(s.cuts.map((c) => c[4])).map((id) => pr.parts.find((x) => x.id === id)),
    count = (x) => s.cuts.filter((c) => c[4] === x.id).length,
    label = (c) => (c[5] && s.times < 2 ? cutLabel(pr, c) : ''), // of several alike each has labels of its own
    marks = (x) => s.cuts.filter((c) => c[4] === x.id).map(label).filter(Boolean).map(markHtml).join(''); // prettier-ignore
  return `${bigCard(pieceText(p, pieceName(p)), `id="sheet-${s.at}" data-a="open" data-v="${p.id}"`, s.cuts.length ? `<span class="cuts"><span class="tag red">Cut ${s.cuts.length} here${s.times > 1 ? `, on ${s.times} sheets` : ''}</span></span>` : s.times > 1 ? `<span class="cuts"><span class="tag">${s.times} reserved</span></span>` : '')}</button>${cutsDrawing(
    p,
    s.cuts.map((c) => [...c.slice(0, 4), label(c)]),
    s.taken,
  )}${s.tight ? tightNote() : ''}${heldNote(s.taken)}${parts.length ? `<ul class="cutlist">${parts.map((x) => `<li>${marks(x) || `<b>${count(x)}×</b>`} <span class="nowrap">${escNoBreak(sizeText(x))}</span>${x.name ? `, ${esc(x.name)}` : ''}</li>`).join('')}</ul><span class="saw">Includes ${KERF} mm per saw cut</span>` : ''}<div class="cardlinks">${links}</div></div></li>`;
};
const everyList = () => [...activeProjects(), ...state.projects.filter((pr) => pr.loose)];
const shoppingScope = () => (state.shop ? [projectById(state.shop)].filter(Boolean) : everyList());
// what is on the list of all projects: wood and supplies
const toBuyCount = () =>
  sum(everyList(), (pr) => projectStatus(pr).buy) + lowSupplies().length + state.extras.filter((x) => !x.at).length;
// the list as it is on show, to share. Supplies and other items belong to no project; those come last, so they are easy to take out
// before it goes to the supplier
const listText = () =>
  [
    shoppingText(shoppingList(shoppingScope()), !!state.shopFull),
    ...(state.shop ? [] : [suppliesToBuy(lowSupplies()), extrasToBuy()]),
  ]
    .filter(Boolean)
    .join('\n\n');
const shopButton = (id, n) => {
  const { sum: price } = estimateAll(shoppingList(id ? [projectById(id)] : everyList()), !!state.shopFull);
  return actionButton(
    'shop',
    id,
    `${icon('list')}<span>Shopping list<small>${n} to buy${price === undefined ? '' : `, ${aboutPrice(price)}`}</small></span>`,
    'withicon entry',
  );
};
// a text field that may stay empty; go = what Enter does
const partField = (k, label, value, go, numeric) =>
  `<label class="lab">${label}<input type="text" autocomplete="off" ${numeric ? 'inputmode="numeric" maxlength="6"' : 'maxlength="60"'} enterkeyhint="next" id="n-part.${k}" data-in="part.${k}" data-go="${go}" value="${esc(value ?? '')}"></label>`;
const dueText = (pr) => (pr.due ? `Delivery ${dayText(pr.due)}` : '');
const reservedText = (pr) => (pr.plan.length ? `${piecesText(pr.plan.length)} reserved` : '');
// Every project to pick from, always in the order of My projects; the one picked last is only marked. The last few that are done are there too, further down, or
// someone who has only those would think they are gone. Unless a used piece is just added to its record, picking one opens it again.
const projectChoice = (action, except) => {
  const button = (small) => (pr) =>
      actionButton(action, pr.id, `<span>${projectHtml(pr)}${small ? `<small>${small}</small>` : ''}</span>`, !record && pr.id === state.work ? 'on' : ''), // prettier-ignore
    done = archivedProjects().filter((pr) => pr !== except).slice(0, 5), // prettier-ignore
    record = action === 'forproject' && state.take.then === 'use';
  return `<div class="col1">${activeProjects()
    .filter((pr) => pr !== except)
    .map(button())
    .join('')}</div><div class="links">${actionButton('newproject', 'keep', '+ New project', 'link')}</div>${
    done.length
      ? `<section class="field"><h2>Done</h2><div class="col1">${done.map(button(record ? '' : 'Goes back to in progress')).join('')}</div></section>`
      : ''
  }`;
};
// one project in a list, with its picture on the right
const projectRow = (pr) => {
  const s = projectStatus(pr),
    pic = state.pics[pr.pic];
  return listItem({
    id: `project-${pr.id}`,
    open: ['openproject', pr.id],
    name: 1,
    title: projectHtml(pr),
    facts: [
      sideBySide(isSampleProject(pr) && 'Sample', esc(pr.client), dayText(pr.date), dueText(pr)),
      s.q && partsText(s.q),
      reservedText(pr),
    ],
    extra: pr.done ? '' : statusTags(s, s.q),
    pic: pic && `<img src="${esc(pic)}" alt="">`,
  });
};
const projectField = (k, label, value, go) =>
  `<label class="lab">${label}<input type="text" autocomplete="off" maxlength="60" enterkeyhint="next" id="n-np.${k}" data-in="np.${k}" data-go="${go}" value="${esc(value)}"></label>`;
// so many finished projects are shown under the others, older ones have a page of their own
const DONE_SHOWN = 5;
let copiedText = ''; // the shopping list as it was last copied, where nothing can be shared
// how many pieces of a search can't come from stock; 0 as long as the answers don't say exactly what to buy
const missingInSearch = () => {
  const f = state.find,
    n = neededSize();
  if (f.m.length !== 1 || f.t.length !== 1 || !n[1]) return 0;
  const pool = state.stock.filter(suitsFilter(f)).filter((p) => slack(p, n) >= MARGIN);
  return planCuts(pool, n, (f.q || 1) - (f.got || 0)).missing;
};

// Nothing in stock is big enough, but the search left open which material or thickness: before that goes on a shopping list, it is asked
const nothingFits = () => {
  const f = state.find,
    n = neededSize();
  return !!n[1] && !f.got && !state.stock.some((p) => suitsFilter(f)(p) && slack(p, n) >= MARGIN);
};
const toBuyThicknesses = (m) => {
  const all = allThicknesses([m]),
    asked = all.filter((t) => state.find.t.includes(t));
  return asked.length ? asked : all;
};

Object.assign(screens, {
  b_mat() {
    const { m } = state.find;
    return {
      h: `${searchPills(4)}<h1>Which material to buy?</h1><div class="col2">${(m.length ? m : materialNames()).map((x) => actionButton('buymat', x, escNoBreak(x))).join('')}</div>`,
    };
  },
  b_thick() {
    const { m } = state.find.buy;
    return {
      h: `${searchPills(4)}<h1>Which thickness to buy?</h1><p class="soft">${esc(m)}</p><div class="col3">${toBuyThicknesses(
        m,
      )
        .map((t) => actionButton('buythick', t, `${t} mm`))
        .join('')}</div>`,
    };
  },
  projects() {
    const active = activeProjects(),
      done = archivedProjects();
    return {
      h: `<h1 class="vh">My projects</h1>${
        active.length || done.length
          ? [
              ['In progress', active.filter((pr) => pr.on)],
              ['Planning', active.filter((pr) => !pr.on)],
              ['Done', done.slice(0, DONE_SHOWN)],
            ]
              .filter(([, list]) => list.length)
              .map(([t, list]) => `<section class="field"><h2>${t}</h2>${listHtml(list.map(projectRow))}</section>`)
              .join('')
          : '<h2>No projects yet.</h2>'
      }${done.length > DONE_SHOWN ? actionButton('go', 'archive', `${icon('stock')}<span>Everything done<small>${projectsText(done.length)}</small></span>`, 'withicon entry') : ''}`,
      b: '<button class="main" id="next" data-a="newproject">New project</button>',
    };
  },
  // every project that is done, by year
  archive() {
    const all = archivedProjects();
    return {
      h: `<h1>Done</h1>${unique(all.map((pr) => pr.date.slice(0, 4)))
        .map(
          (y) =>
            `<section class="field"><h2>${y}</h2>${listHtml(all.filter((pr) => pr.date.startsWith(y)).map(projectRow))}</section>`,
        )
        .join('')}`,
    };
  },
  p_name() {
    const np = state.np,
      pic = state.pics[np.pic];
    return {
      h: `<h1>${np.id ? 'Edit project' : 'New project'}</h1><div class="partin details">${projectField('name', 'Project title', np.name, 'nextdetail')}${projectField('client', 'Client (optional)', np.client, np.id ? 'nextletters' : 'saveproject')}${np.id ? projectField('let', `Letters on its cuts, as in ${esc(np.let) || 'AB'}1`, np.let, 'saveproject') : ''}</div>
<label class="lab">Date<input type="date" id="n-np.date" data-in="np.date" value="${esc(np.date)}"></label>
<label class="lab">Delivery date (optional)<input type="date" id="n-np.due" data-in="np.due" value="${esc(np.due)}"></label>
${
  pic
    ? `<div class="pics"><div><img src="${esc(pic)}" alt="Picture of the project"><button data-a="nopicture">Remove picture</button></div></div>`
    : ''
}<label class="pick">${icon('camera')}${pic ? 'Choose another picture' : 'Add a picture'}<input type="file" accept="image/*" id="picture"></label>`,
      b: `<button class="main" id="next" data-a="saveproject">${np.id ? 'Save' : 'Next'}</button>`,
    };
  },
  project() {
    const pr = currentProject(),
      s = projectStatus(pr),
      all = groupSheets(planSheets(pr)),
      plan = all.filter((x) => x.cuts.length),
      held = all.filter((x) => !x.cuts.length),
      release = (x) =>
        actionButton(
          'release',
          x.at,
          x.times > 2 ? `Release all ${x.times}` : x.times > 1 ? 'Release both' : 'Release',
          'link',
        ),
      ready = s.q > 0 && s.cut + s.got === s.q, // nothing left to plan, buy or cut
      pic = state.pics[pr.pic];
    return {
      h: `<div><h1>${projectHtml(pr)}</h1><p class="soft">${[isSampleProject(pr) && 'Sample', esc(pr.client), dayText(pr.date), dueText(pr), s.q && partsText(s.q)].filter(Boolean).join('<br>')}</p></div><div class="seg three" role="group" aria-label="Status">${[
        ['0', 'Planning', !pr.done && !pr.on],
        ['1', 'In progress', !pr.done && pr.on],
        ['done', 'Done', pr.done],
      ]
        .map(
          ([v, t, now]) =>
            `<button id="is-${v}" data-a="setstatus" data-v="${v}" class="${now ? 'on' : ''}" aria-pressed="${!!now}">${t}</button>`,
        )
        .join(
          '',
        )}</div>${pic ? `<button class="projectpic" data-a="look" data-v="0" aria-label="Show the picture full screen"><img src="${esc(pic)}" alt="Picture of the project"></button>` : ''}${s.buy || s.got ? shopButton(pr.id, s.buy) : ''}${
        plan.length
          ? `<section class="field"><h2>Reserved cuts</h2>${plan.length > 1 || plan[0].times > 1 ? actionButton('reservedof', pr.id, `${icon('tick')}<span>Mark several as cut</span>`, 'withicon entry') : ''}<ul class="list">${plan.map((x) => sheetCard(pr, x, actionButton('sawn', x.at, x.times > 1 ? 'I cut one of these' : x.cuts.length > 1 ? `I cut these ${x.cuts.length}` : 'I cut this', 'main') + (x.times < 2 && x.cuts.length > 1 ? actionButton('reservedof', pr.id, 'Only some of them', 'link') : '') + release(x))).join('')}</ul></section>`
          : ''
      }${
        held.length
          ? `<section class="field"><h2>${plan.length ? 'Reserved whole' : 'Reserved'}</h2><ul class="list">${held.map((x) => sheetCard(pr, x, actionButton('useheld', x.at, x.times > 1 ? 'I used one of these' : 'I used it', 'main') + release(x))).join('')}</ul></section>`
          : ''
      }${partsHtml(pr)}${
        pr.used.length
          ? `<section class="field"><h2>Used from stock</h2>${listHtml(pr.used.map((x) => listItem({ title: bigSizeHtml(x), what: esc(pieceName(x)), amount: x.q })))}</section>`
          : ''
      }
${pr.done ? '' : `<div class="col1">${actionButton('findfor', '', icon('find') + '<span>Find a piece</span>', 'withicon entry')}${actionButton('fromstock', '', icon('stock') + '<span>Reserve from my stock</span>', 'withicon entry')}${actionButton('addparts', '', icon('add') + '<span>Add parts to cut</span>', 'withicon entry')}</div>`}${!pr.done && (s.planned || s.buy) ? `<div class="links">${actionButton('check', '', 'Check stock again', 'link')}</div>` : ''}<div class="links">${actionButton('editproject', '', 'Edit details', 'link')}${actionButton('dropproject', '', 'Delete project', 'link')}</div>`,
      b: pr.done
        ? ''
        : ready
          ? '<button class="main" id="next" data-a="setstatus" data-v="done">Done</button>'
          : s.open
            ? '<button class="main" id="next" data-a="check">Check my stock</button>'
            : '',
    };
  },
  // the whole stock: the box reserves a piece for the project, or releases it again
  p_stock() {
    const pr = currentProject(),
      wanted = pr.parts.map(kindOf),
      row = (p) => {
        const own = heldCount(pr, p.id);
        return listItem({
          id: `p-${p.id}`,
          open: ['open', p.id],
          tick: { a: 'hold', v: p.id, on: own, id: `hold-${p.id}`, off: !own && freeCount(p) <= 0, label: `Reserve ${p.no || ''} ${sizeText(p)}` }, // prettier-ignore
          ...pieceText(p, '', { tags: own && p.q > 1 ? [`${own} reserved`] : [] }),
          pic: miniDrawing(p),
        });
      };
    return {
      h: `<div><h1>Reserve from my stock</h1><p class="soft">${projectHtml(pr)}</p></div>${
        byKind(state.stock)
          .sort((a, b) => wanted.includes(kindOf(b[0])) - wanted.includes(kindOf(a[0])))
          .map(
            (a) =>
              `<section class="field"><h2>${esc(pieceName(a[0]))}</h2>${listHtml(a.sort((x, y) => area(y) - area(x)).map(row))}</section>`,
          )
          .join('') || '<h2>No stock yet.</h2>'
      }`,
      b: '<button class="main" id="next" data-a="held">Done</button>',
    };
  },
  // after "I used it" or "Reserve for a project"; the project that has the piece reserved comes first
  p_mat() {
    return {
      h: `<h1>Specify material</h1><div class="col2">${materialNames()
        .map((m) => actionButton('partmat', m, escNoBreak(m), state.part.m === m ? 'on' : ''))
        .join('')}</div><div class="links">${actionButton('go', 'presets', 'Add or rename', 'link')}</div>`,
    };
  },
  p_thick() {
    const x = state.part,
      a = sortedUnique([...(materialByName(x.m)?.t || []), ...state.stock.filter((p) => p.m === x.m).map((p) => p.t)]);
    return {
      h: `${answerPills(x.m)}<h1>Specify thickness</h1><div class="col3">${a.map((t) => actionButton('partthick', t, t + ' mm', x.t === t ? 'on' : '')).join('')}</div><div class="links">${actionButton('mat', x.m, 'Add or remove', 'link')}</div>`,
    };
  },
  // one part after another: material and thickness stay, the cursor goes back to the length
  p_part() {
    const x = state.part,
      pr = currentProject();
    return {
      h: `<h1>${esc(pieceName(x))}</h1><div class="chosen"><button data-a="go" data-v="p_mat" id="j-p_mat">Change material</button></div>
<div class="partin"><div class="sizes">${partField('l', 'Length, mm', x.l, 'onward', 1)}${partField('w', 'Width, mm', x.w, 'onward', 1)}${partField('n', 'Pieces', x.n, 'onward', 1)}</div>${partField('name', 'Name (optional)', x.name, 'savepart')}<p class="limit" id="limit" role="status" hidden></p>${x.added ? `<p class="added" role="status">${icon('tick')}<span>${esc(x.added)}</span></p>` : ''}</div>${x.id ? actionButton('droppart', '', 'Remove this part', '') : partsHtml(pr)}`,
      b: `<button class="main" id="next" data-a="savepart">${x.id ? 'Save' : 'Add part'}</button>`,
    };
  },
  check() {
    const pr = currentProject(),
      { sheets, missing, elsewhere } = checkProject(pr),
      buy = sum(Object.values(missing), (n) => n),
      have = sum(sheets, (s) => s.cuts.length),
      all = buy + have;
    return {
      h: `${
        !have
          ? `<h1>None of it is in stock</h1>`
          : buy
            ? `<div class="short">${icon('warn')}<div><h1>${have} of ${all} from stock</h1><p>${buy} to buy</p></div></div>`
            : `<h1>${all === 1 ? 'It is' : `All ${all} are`} in stock</h1>`
      }${elsewhere ? `<p class="soft">${piecesText(elsewhere)} left out, reserved for another project</p>` : ''}${
        pr.skip.length
          ? `<div class="links"><p class="soft">${piecesText(pr.skip.length)} left out by you</p>${actionButton('unskip', '', 'Use again', 'link')}</div>`
          : ''
      }${
        have
          ? `<ul class="list">${groupSheets(sheets)
              .map((s) => sheetCard(pr, s, actionButton('skippiece', s.p.id, 'Leave this one out', 'link')))
              .join('')}</ul>`
          : ''
      }${
        buy
          ? `<h2>To buy</h2>${listHtml(
              pr.parts
                .filter((x) => missing[x.id])
                .map((x) => {
                  const near = nearFit(pr, x);
                  return listItem({
                    title: bigSizeHtml(x),
                    what: esc(pieceName(x)),
                    facts: [
                      esc(x.name),
                      near &&
                        `You have ${sizeText(near)}${near.no ? ` (${near.no})` : ''}. Measure first, it might just fit.`,
                    ],
                    amount: missing[x.id],
                  });
                }),
            )}`
          : ''
      }`,
      b: `<button class="main" id="next" data-a="plan">${have ? 'Reserve these pieces' : 'Put it on the shopping list'}</button>`,
    };
  },
  shop() {
    const scope = shoppingScope(),
      groups = shoppingList(scope),
      ticked = shoppingList(scope, tickedCount),
      supplies = state.shop ? [] : state.supplies.filter((s) => s.low || justTicked(s)).sort(bySupplyName),
      full = !!state.shopFull,
      byProject = !state.shop && !!state.shopBy,
      // the list as it is on show: in one, or one after another for each project that has something on it. What is ticked stays
      // in its place between the rest, except with full sheets, where the parts are not on show
      split = (many) =>
        (byProject ? scope : [null])
          .map((pr) => ({ pr, groups: shoppingList(pr ? [pr] : scope, many) }))
          .filter((x) => x.groups.length)
          .map((x) => ({ ...x, open: shoppingList(x.pr ? [x.pr] : scope) }))
          .map((x) => ({ ...x, costs: estimateAll(x.open, full) })),
      lists = split(full ? undefined : (x) => x.buy + tickedCount(x)),
      // the whole of it is bought in one go, so its price is the same either way
      costs = estimateAll(groups, full),
      // the price of one material, or the way to enter it
      costLine = (g, e) => {
        const no = full ? '' : cutNumber(g);
        return `<p class="cost">${
          e
            ? [
                aboutPrice(e.sum).replace('a', 'A') +
                  (!full && e.sheets
                    ? `, priced as ${e.sheets === 1 ? '1 full sheet' : e.sheets + ' full sheets'}`
                    : ''),
                e.cheaper !== undefined && `Full sheets: ${aboutPrice(e.cheaper)}`,
              ]
                .filter(Boolean)
                .join('<br>')
            : materialByName(g.m)
              ? actionButton('setprice', `${g.m}|${g.t}`, 'Add a price', 'link')
              : 'No price'
        }${no ? `<br>Product number ${esc(no)}` : ''}</p>`;
      },
      leftOut = [
        costs.unpriced && `${partsText(costs.unpriced)} without a price`,
        !costs.cutting && 'cutting costs',
        'delivery',
      ].filter(Boolean),
      total =
        costs.sum === undefined
          ? ''
          : `<div class="total"><b>${aboutPrice(costs.sum).replace('a', 'A')}</b><p>Not included: ${leftOut.join(', ')}</p></div>`,
      row = (g, r, on, pr) => {
        const key = [g.m, g.t, r.l, r.w, pr?.id || ''].join('|');
        return listItem({
          id: `${on ? 'got' : 'buy'}-${esc(key)}`,
          kind: on ? 'ticked' : '',
          title: bigSizeHtml(r),
          what: esc(unique(r.from.map(([, x]) => x.name).filter(Boolean)).join(', ')),
          facts: [
            isWholeSheet(g.m, r) && 'Full sheet',
            isWholeSheet(g.m, r) && sheetNumber(g.m, g.t, r) && `Product number ${esc(sheetNumber(g.m, g.t, r))}`,
            !state.shop && !pr && unique(r.from.map(([pr]) => pr)).map((pr) => projectHtml(pr)).join(', '), // prettier-ignore
          ],
          amount: r.n,
          tick: { a: on ? 'unbought' : 'bought', v: key, on },
        });
      },
      list = ({ groups, open, costs, pr }) => {
        const got = shoppingList(pr ? [pr] : scope, tickedCount),
          same = (g) => (x) => x.m === g.m && x.t === g.t;
        return groups
          .map((g) => {
            const at = open.findIndex(same(g)),
              rows = [[open[at], 0], [got.find(same(g)), 1]].flatMap(([x, on]) => (x ? x.rows.map((r) => [r, on]) : [])); // prettier-ignore
            rows.sort(([a], [b]) => area(b) - area(a) || b.l - a.l);
            return `<section class="field"><div><h2>${esc(pieceName(g))}</h2>${at < 0 ? '' : costLine(open[at], costs.all[at])}</div>${listHtml(rows.map(([r, on]) => row(g, r, on, pr)))}</section>`;
          })
          .join('');
      },
      sheets = ({ groups, costs }) =>
        groups
          .map((g, i) => {
            const s = fullSheetsFor(g),
              cut = g.rows.filter((r) => !isWholeSheet(g.m, r));
            return `<section class="field"><div><h2>${esc(pieceName(g))}</h2>${costLine(g, costs.all[i])}</div>${listHtml(
              s
                ? s.map((x) =>
                    listItem({
                      title: bigSizeHtml({ l: x.f[0], w: x.f[1] }),
                      facts: [s.length === 1 && cut.length && `For ${partsText(countPieces(g.rows.map((r) => ({ q: r.n }))))}`, x.no && `Product number ${esc(x.no)}`], // prettier-ignore
                      amount: x.n,
                    }),
                  )
                : [
                    listItem({
                      name: 1,
                      title: materialByName(g.m)?.full.length
                        ? 'Too big for a full sheet'
                        : 'No full sheet size entered',
                    }),
                  ],
            )}</section>`;
          })
          .join('');
    const name = ({ pr, costs }, priced) =>
        pr
          ? `<div class="forproject"><h2 class="part">${projectHtml(pr)}</h2>${priced && costs.sum !== undefined ? `<p class="soft">${aboutPrice(costs.sum).replace('a', 'A')}</p>` : ''}</div>`
          : '',
      seg = (label, id, a, now, choices) =>
        `<div class="seg" role="group" aria-label="${label}">${choices.map(([v, t]) => `<button id="${id}-${v}" data-a="${a}" data-v="${v}" class="${!!v === now ? 'on' : ''}" aria-pressed="${!!v === now}">${t}</button>`).join('')}</div>`,
      text = listText();
    return {
      h: `${
        state.shop
          ? `<h1>${projectHtml(scope[0])}</h1>`
          : `<h1 class="vh">Shopping list</h1>${oneByOneField('extra.text', 'addextra')}${extrasHtml()}`
      }${
        !state.shop && (groups.length || ticked.length)
          ? seg('Show', 'show', 'shopby', byProject, [
              ['', 'Everything'],
              ['1', 'By project'],
            ])
          : ''
      }${
        groups.length
          ? `${seg('Order as', 'as', 'shopas', full, [
              ['', 'Cut to size'],
              ['1', 'Full sheets'],
            ])}${total}`
          : ''
      }${lists.map((x) => name(x, 1) + (full ? sheets(x) : list(x))).join('')}${
        lists.length || supplies.length || (!state.shop && state.extras.length) ? '' : '<p>Nothing left to buy.</p>'
      }${
        supplies.length
          ? `<section class="field"><h2${byProject ? ' class="part"' : ''}>Supplies</h2>${listHtml(
              supplies.map((s) =>
                listItem({
                  name: 1,
                  title: nameHtml(s),
                  id: `low-${s.id}`,
                  kind: s.low ? '' : 'ticked',
                  facts: [
                    inPaint(s) && volumeText(s.ml),
                    ralHtml(s.ral),
                    supplyTotal(s) ? `In stock: ${amountText(s)}` : amountText(s),
                    s.no && `Product number ${esc(s.no)}`,
                  ],
                  amount: s.low ? wanted(s) : s.n,
                  tick: { a: s.low ? 'gotsupply' : 'ungotsupply', v: s.id, on: !s.low },
                }),
              ),
            )}</section>`
          : ''
      }${state.shop ? `<div class="links">${actionButton('shop', 0, 'See the whole list', 'link')}</div>` : ''}`,
      b:
        text &&
        `<button class="main" id="next" data-a="sharelist">${text === copiedText ? 'Copied' : 'Share shopping list'}</button>`,
    };
  },
  // from Find, when something is missing: which project is it for?
  p_pick() {
    const x = state.part;
    return {
      h: `${answerPills(pieceName(x), sizeText(x), piecesText(x.q))}<h1>For which project?</h1>${projectChoice('pickproject')}`,
      b: '<button class="main" id="next" data-a="noproject">No project</button>',
    };
  },
});
