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
const projectsText = (n) => trN(n, '1 project', '{0} projects');
const partsText = (n) => trN(n, '1 part', '{0} parts');
// the mark of a reserved piece, and for whom; on a project's own pages only what others have reserved
// short: without the names, where the page says more further down
// how much of a piece is reserved, in words
const plannedText = (p) => {
  const except = PROJECT_SCREENS.includes(state.v) ? state.pr : 0;
  if (!plannedFor(p.id, except).length) return '';
  const { full, partly } = reservedCount(p, except);
  return full === p.q
    ? tr('Reserved')
    : p.q === 1
      ? tr('Partly reserved')
      : full && partly
        ? tr`${full} reserved, ${partly} partly`
        : full
          ? tr`${full} of ${p.q} reserved`
          : tr`${partly} of ${p.q} partly reserved`;
};
const plannedHtml = (p, short) => {
  const by = plannedFor(p.id, PROJECT_SCREENS.includes(state.v) ? state.pr : 0);
  if (!by.length) return '';
  return `<span class="reserved"><span class="tag">${icon('mark')}<span>${plannedText(p)}</span></span>${short || isGuest() ? '' : `<span>${by.map(({ pr }) => `<span class="who">${projectHtml(pr)}</span>`).join('')}</span>`}</span>`;
};
// what has become of parts, one label each; nothing for what is still open
const statusTags = (s, q) => {
  const tag = (n, word, c = '') =>
    n ? `<span class="tag ${c}">${n === q ? upperFirst(word) : `${n} ${word}`}</span>` : '';
  const a =
    tag(s.buy, tr('to buy'), 'tobuy') +
    tag(s.planned, tr('from stock')) +
    tag(s.got, tr('bought')) +
    tag(s.cut, tr('cut'));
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
  const own = typeof s.p === 'object' ? s.p : pieceById(s.p),
    p = s.ends?.every(Boolean) ? withEnds(own, s.ends) : own, // not reserved yet: any of them
    parts = unique(s.cuts.map((c) => c[4])).map((id) => pr.parts.find((x) => x.id === id)),
    count = (x) => s.cuts.filter((c) => c[4] === x.id).length,
    label = (c) => (c[5] && s.times < 2 ? cutLabel(pr, c) : ''), // of several alike each has labels of its own
    marks = (x) => s.cuts.filter((c) => c[4] === x.id).map(label).filter(Boolean).map(markHtml).join(''); // prettier-ignore
  return `${bigCard(pieceText(p, pieceName(p)), `id="sheet-${s.at}" data-a="open" data-v="${p.id}"`, s.cuts.length ? `<span class="cuts"><span class="tag red">${s.times > 1 ? tr`Cut ${s.cuts.length} here, on ${s.times} sheets` : tr`Cut ${s.cuts.length} here`}</span></span>` : s.times > 1 ? `<span class="cuts"><span class="tag">${tr`${s.times} reserved`}</span></span>` : '')}</button>${cutsDrawing(
    p,
    s.cuts.map((c) => [...c.slice(0, 4), label(c)]),
    s.taken,
    s.ends?.[0] && endLabel(p, s.ends[0]),
  )}${s.tight || crowded(s.cuts) ? tightNote() : ''}${heldNote(s.taken)}${parts.length ? `<ul class="cutlist">${parts.map((x) => `<li>${marks(x) || `<b>${count(x)}×</b>`} <span class="nowrap">${escNoBreak(sizeText(x))}</span>${x.name ? `, ${esc(x.name)}` : ''}</li>`).join('')}</ul><span class="saw">${sawText()}</span>` : ''}<div class="cardlinks">${s.cuts.length ? actionButton('enlarge', '', icon('enlarge') + tr('Full screen'), 'link withicon') : ''}${links}</div></div></li>`;
};
const everyList = () => [...activeProjects(), ...state.projects.filter((pr) => pr.loose)];
// The filter of the shopping list. What belongs to no project, 0, is also hardware and paint and what was typed in
const shopOf = () => (state.shopOf || []).filter((id) => !id || projectById(id)),
  withOthers = () => !shopOf().length || shopOf().includes(0),
  shoppingScope = () =>
    shopOf().length
      ? [...shopOf().filter(Boolean).map(projectById), ...(withOthers() ? state.projects.filter((pr) => pr.loose) : [])]
      : everyList();
const othersToBuy = () => lowSupplies().length + state.extras.filter((x) => !x.at).length;
// what is on the list of all projects: wood and supplies
const toBuyCount = () => sum(everyList(), (pr) => projectStatus(pr).buy) + othersToBuy();
// the list as it is on show, to share. Supplies and other items belong to no project; those come last, so they are easy to take out
// before it goes to the supplier
const listText = () =>
  [
    shoppingText(shoppingList(shoppingScope()), asSheets),
    ...(withOthers() ? [suppliesToBuy(lowSupplies()), extrasToBuy()] : []),
  ]
    .filter(Boolean)
    .join('\n\n');
const shopButton = (id, n) => {
  const { sum: price } = estimateAll(shoppingList(id ? [projectById(id)] : everyList()), asSheets);
  return actionButton(
    'shop',
    id,
    `${icon('list')}<span>${tr('Shopping list')}<small>${tr`${n} to buy`}${price === undefined ? '' : `, ${aboutPrice(price)}`}</small></span>`,
    'withicon entry',
  );
};
// a text field that may stay empty; go = what Enter does
const partField = (k, label, value, go, numeric) =>
  `<label class="lab">${label}<input type="text" autocomplete="off" ${numeric ? 'inputmode="numeric" maxlength="6"' : 'maxlength="60"'} enterkeyhint="next" id="n-part.${k}" data-in="part.${k}" data-go="${go}" value="${esc(value ?? '')}"></label>`;
const dueText = (pr) => (pr.due ? tr`Delivery ${dayText(pr.due)}` : '');
const reservedText = (pr) => (pr.plan.length ? tr`${piecesText(pr.plan.length)} reserved` : '');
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
    .join('')}</div><div class="links">${actionButton('newproject', 'keep', tr('+ New project'), 'link')}</div>${
    done.length
      ? `<section class="field"><h2>${tr('Done')}</h2><div class="col1">${done.map(button(record ? '' : tr('Goes back to in progress'))).join('')}</div></section>`
      : ''
  }`;
};
// planning, in progress or done
const STATUSES = [
  ['0', tr('Planning')],
  ['1', tr('In progress')],
  ['done', tr('Done')],
];
const statusOf = (pr) => (pr.done ? 'done' : pr.on ? '1' : '0');
// behind the three dots of a project, where a tap changes it, and in the form for its details, where Save does
const statusSwitch = (pr, action, now = statusOf(pr)) =>
  `<div class="seg three" role="group" aria-label="${tr('Status')}">${STATUSES.map(
    ([v, t]) =>
      `<button id="${action === 'pickstatus' ? 'is' : 'to'}-${v}" data-a="${action}" data-v="${v}" data-n="${pr.id}" class="${v === now ? 'on' : ''}" aria-pressed="${v === now}">${t}</button>`,
  ).join('')}</div>`;
// The top of a project's page, built like that of a piece. The status is only shown: it changes once or twice in months
const projectCard = (pr, s) =>
  summaryCard(
    `<h1 class="dim name">${projectHtml(pr)}</h1><button id="pieceopts" data-a="projectmenu" data-v="${pr.id}"><span class="vh">${tr('Options for this project')}</span>${icon('menu')}</button>`,
    [
      [tr('Client'), esc(pr.client)],
      [tr('Status'), STATUSES.find(([v]) => v === statusOf(pr))[1]],
      [tr('Parts'), s.q],
      [tr('Delivery'), pr.due && dayTextShort(pr.due)],
      [tr('Reserved'), pr.plan.length],
      [tr('Created'), dayTextShort(pr.date)],
      [tr('Note'), esc(pr.note || ''), 1],
    ],
    '',
    'even',
  );
// one project in a list, with its picture on the right
const projectRow = (pr) => {
  const s = projectStatus(pr),
    pic = state.pics[pr.pic];
  return listItem({
    id: `project-${pr.id}`,
    open: ['openproject', pr.id],
    name: 1,
    title: projectHtml(pr),
    facts: [sideBySide(esc(pr.client), dayText(pr.date), dueText(pr)), s.q && partsText(s.q), reservedText(pr)],
    extra: remarkHtml(pr) + (pr.done ? '' : statusTags(s, s.q)),
    pic: pic && `<img src="${esc(pic)}" alt="">`,
    dots: dotsButton('projectmenu', pr.id, esc(pr.name), { id: `more-project-${pr.id}` }),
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
      h: `${searchPills(4)}<h1>${tr('Which material to buy?')}</h1><div class="col2">${(m.length ? m : materialNames()).map((x) => actionButton('buymat', x, escNoBreak(x))).join('')}</div>`,
    };
  },
  b_thick() {
    const { m } = state.find.buy;
    return {
      h: `${searchPills(4)}<h1>${tr('Which thickness to buy?')}</h1><p class="soft">${esc(m)}</p><div class="col3">${toBuyThicknesses(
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
      h: `<h1 class="vh">${tr('My projects')}</h1>${
        active.length || done.length
          ? [
              [tr('In progress'), active.filter((pr) => pr.on)],
              [tr('Planning'), active.filter((pr) => !pr.on)],
              [tr('Done'), done.slice(0, DONE_SHOWN)],
            ]
              .filter(([, list]) => list.length)
              .map(([t, list]) => `<section class="field"><h2>${t}</h2>${listHtml(list.map(projectRow))}</section>`)
              .join('')
          : `<h2>${tr('No projects yet.')}</h2>`
      }${done.length > DONE_SHOWN ? actionButton('go', 'archive', `${icon('stock')}<span>${tr('Everything done')}<small>${projectsText(done.length)}</small></span>`, 'withicon entry') : ''}`,
      b: `<button class="main" id="next" data-a="newproject">${tr('New project')}</button>`,
    };
  },
  // every project that is done, by year
  archive() {
    const all = archivedProjects();
    return {
      h: `<h1>${tr('Done')}</h1>${unique(all.map((pr) => pr.date.slice(0, 4)))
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
      h: `<h1>${np.id ? tr('Edit project') : tr('New project')}</h1><div class="partin details">${projectField('name', tr('Project title'), np.name, 'nextdetail')}${projectField('client', tr('Client (optional)'), np.client, np.id ? 'nextletters' : 'saveproject')}${np.id ? projectField('let', tr`Letters on its cuts, as in ${`${esc(np.let) || 'AB'}1`}`, np.let, 'saveproject') : ''}</div>
${np.id ? `<div class="lab">${tr('Status')}${statusSwitch(np, 'pickstatus', np.status || statusOf(projectById(np.id) || {}))}</div>` : ''}<label class="lab">${tr('Created')}<input type="date" id="n-np.date" data-in="np.date" value="${esc(np.date)}"></label>
<label class="lab">${tr('Delivery date (optional)')}<input type="date" id="n-np.due" data-in="np.due" value="${esc(np.due)}"></label>
${
  pic
    ? `<div class="pics"><div><img src="${esc(pic)}" alt="${tr('Picture of the project')}"><button data-a="nopicture">${tr('Remove picture')}</button></div></div>`
    : ''
}<label class="pick">${icon('camera')}${pic ? tr('Choose another picture') : tr('Add a picture')}<input type="file" accept="image/*" id="picture"></label>
${noteField('np.note', np.note, tr('Note'))}`,
      b: `<button class="main" id="next" data-a="saveproject">${np.id ? tr('Save') : tr('Next')}</button>`,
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
          x.times > 2 ? tr`Release all ${x.times}` : x.times > 1 ? tr('Release both') : tr('Release'),
          'link',
        ),
      ready = s.q > 0 && s.cut + s.got === s.q, // nothing left to plan, buy or cut
      pic = state.pics[pr.pic];
    return {
      h: `${projectCard(pr, s)}${pic ? `<button class="projectpic still" data-a="look" data-v="0" aria-label="${tr('Show the picture full screen')}"><img src="${esc(pic)}" alt="${tr('Picture of the project')}"></button>` : ''}<div class="links still">${editLink('editproject', '')}</div>${s.buy || s.got ? shopButton(pr.id, s.buy) : ''}${
        plan.length
          ? `<section class="field"><div class="headswitch"><h2>${tr('Reserved cuts')}</h2>${planSwitch()}</div>${plan.length > 1 || plan[0].times > 1 ? actionButton('reservedof', pr.id, `${icon('tick')}<span>${tr('Mark several as cut')}</span>`, 'withicon entry') : ''}<ul class="list">${plan.map((x) => sheetCard(pr, x, actionButton('sawn', x.at, x.times > 1 ? tr('I cut one of these') : x.cuts.length > 1 ? tr`I cut these ${x.cuts.length}` : tr('I cut this'), 'main') + (x.times < 2 && x.cuts.length > 1 ? actionButton('reservedof', pr.id, tr('Only some of them'), 'link') : '') + release(x))).join('')}</ul></section>`
          : ''
      }${
        held.length
          ? `<section class="field"><h2>${plan.length ? tr('Reserved whole') : tr('Reserved')}</h2><ul class="list">${held.map((x) => sheetCard(pr, x, actionButton('useheld', x.at, x.times > 1 ? tr('I used one of these') : tr('I used it'), 'main') + release(x))).join('')}</ul></section>`
          : ''
      }${partsHtml(pr)}${
        pr.used.length
          ? `<section class="field"><h2>${tr('Used from stock')}</h2>${listHtml(pr.used.map((x) => listItem({ title: bigSizeHtml(x), what: esc(pieceName(x)), amount: x.q })))}</section>`
          : ''
      }
${pr.done ? '' : `<div class="col1">${actionButton('findfor', '', icon('find') + `<span>${tr('Find a piece')}</span>`, 'withicon entry')}${actionButton('fromstock', '', icon('stock') + `<span>${tr('Reserve from my stock')}</span>`, 'withicon entry')}${actionButton('addparts', '', icon('add') + `<span>${tr('Add parts to cut')}</span>`, 'withicon entry')}</div>`}${!pr.done && (s.planned || s.buy) ? `<div class="links">${actionButton('check', '', tr('Check stock again'), 'link')}</div>` : ''}`,
      b: pr.done
        ? ''
        : ready
          ? `<button class="main" id="next" data-a="projectdone">${tr('Done')}</button>`
          : s.open
            ? `<button class="main" id="next" data-a="check">${tr('Check my stock')}</button>`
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
          tick: { a: 'hold', v: p.id, on: own, id: `hold-${p.id}`, off: !own && freeCount(p) <= 0, label: tr`Reserve ${p.no || ''} ${sizeText(p)}` }, // prettier-ignore
          ...pieceText(p, '', { tags: own && p.q > 1 ? [tr`${own} reserved`] : [] }),
          pic: miniDrawing(p),
        });
      };
    return {
      h: `<div><h1>${tr('Reserve from my stock')}</h1><p class="soft">${projectHtml(pr)}</p></div>${
        byKind(state.stock)
          .sort((a, b) => wanted.includes(kindOf(b[0])) - wanted.includes(kindOf(a[0])))
          .map(
            (a) =>
              `<section class="field"><h2>${esc(pieceName(a[0]))}</h2>${listHtml(a.sort((x, y) => area(y) - area(x)).map(row))}</section>`,
          )
          .join('') || `<h2>${tr('No stock yet.')}</h2>`
      }`,
      b: `<button class="main" id="next" data-a="held">${tr('Done')}</button>`,
    };
  },
  // after "I used it" or "Reserve for a project"; the project that has the piece reserved comes first
  p_mat() {
    return {
      h: `<h1>${tr('Specify material')}</h1><div class="col2">${materialNames()
        .map((m) => actionButton('partmat', m, escNoBreak(m), state.part.m === m ? 'on' : ''))
        .join('')}</div><div class="links">${actionButton('go', 'presets', tr('Add or rename'), 'link')}</div>`,
    };
  },
  p_thick() {
    const x = state.part,
      a = sortedUnique([...(materialByName(x.m)?.t || []), ...state.stock.filter((p) => p.m === x.m).map((p) => p.t)]);
    return {
      h: `${answerPills(x.m)}<h1>${tr('Specify thickness')}</h1><div class="col3">${a.map((t) => actionButton('partthick', t, mmText(t), x.t === t ? 'on' : '')).join('')}</div><div class="links">${actionButton('mat', x.m, tr('Add or remove'), 'link')}</div>`,
    };
  },
  // one part after another: material and thickness stay, the cursor goes back to the length
  p_part() {
    const x = state.part,
      pr = currentProject();
    return {
      h: `<h1>${esc(pieceName(x))}</h1><div class="chosen"><button data-a="go" data-v="p_mat" id="j-p_mat">${tr('Change material')}</button></div>
<div class="partin"><div class="sizes">${partField('l', tr('Length, mm'), x.l, 'onward', 1)}${partField('w', tr('Width, mm'), x.w, 'onward', 1)}${partField('n', tr('Pieces'), x.n, 'onward', 1)}</div>${partField('name', tr('Name (optional)'), x.name, 'savepart')}<p class="limit" id="limit" role="status" hidden></p>${x.added ? `<p class="added" role="status">${icon('tick')}<span>${esc(x.added)}</span></p>` : ''}</div>${x.id ? actionButton('droppart', '', tr('Remove this part'), '') : partsHtml(pr)}`,
      b: `<button class="main" id="next" data-a="savepart">${x.id ? tr('Save') : tr('Add part')}</button>`,
    };
  },
  check() {
    const pr = currentProject(),
      { sheets, missing, elsewhere } = checkProject(pr),
      buy = sum(Object.values(missing), (n) => n),
      have = sum(sheets, (s) => s.cuts.length),
      all = buy + have;
    return {
      h: `<div class="headswitch">${
        !have
          ? `<h1>${tr('None of it is in stock')}</h1>`
          : buy
            ? `<div class="short">${icon('warn')}<div><h1>${tr`${have} of ${all} from stock`}</h1><p>${tr`${buy} to buy`}</p></div></div>`
            : `<h1>${trN(all, 'It is in stock', 'All {0} are in stock')}</h1>`
      }${have ? planSwitch() : ''}</div>${elsewhere ? `<p class="soft">${tr`${piecesText(elsewhere)} left out, reserved for another project`}</p>` : ''}${
        pr.skip.length
          ? `<div class="links"><p class="soft">${tr`${piecesText(pr.skip.length)} left out by you`}</p>${actionButton('unskip', '', tr('Use again'), 'link')}</div>`
          : ''
      }${
        have
          ? `<ul class="list">${groupSheets(sheets)
              .map((s) => sheetCard(pr, s, actionButton('skippiece', s.p.id, tr('Leave this one out'), 'link')))
              .join('')}</ul>`
          : ''
      }${
        buy
          ? `<h2>${tr('To buy')}</h2>${listHtml(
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
                        tr`You have ${sizeText(near)}${near.no ? ` (${near.no})` : ''}. Measure first, it might just fit.`,
                    ],
                    amount: missing[x.id],
                  });
                }),
            )}`
          : ''
      }`,
      b: `<button class="main" id="next" data-a="plan">${have ? tr('Reserve these pieces') : tr('Put it on the shopping list')}</button>`,
    };
  },
  // a plain list. What can be done with a line besides ticking it: shop.js
  shop() {
    const scope = shoppingScope(),
      picked = shopOf(),
      others = withOthers(),
      open = shoppingList(scope),
      // what was bought a short while ago stays in its place between the rest
      groups = shoppingList(scope, (x) => x.buy + tickedCount(x)),
      got = shoppingList(scope, tickedCount),
      costs = estimateAll(open, asSheets),
      supplies = others ? state.supplies.filter((s) => s.low || justTicked(s)).sort(bySupplyName) : [],
      price = (n) => capital(aboutPrice(n)),
      // above the lines of one material: its price, and what the supplier needs to know. g is missing once all of it is ticked
      groupHead = (kind, g, e) => {
        const full = g && asSheets(g),
          more = g
            ? [
                e && !full && e.sheets && trN(e.sheets, 'Priced as 1 full sheet', 'Priced as {0} full sheets'),
                e && !full && e.cheaper !== undefined && tr`Full sheets: ${aboutPrice(e.cheaper)}`,
                !full && cutNumber(g) && tr`No. ${esc(cutNumber(g))}`,
              ].filter(Boolean)
            : [];
        return `<div class="group"><div class="grouphead"><h2>${esc(pieceName(kind))}</h2>${e ? `<b>${price(e.sum)}</b>` : ''}</div>${more.length ? `<p class="cost">${more.map((x) => `<span>${x}</span>`).join('')}</p>` : ''}${g ? dotsButton('groupmenu', esc(groupKey(g)), esc(pieceName(g)), { id: `how-${esc(groupKey(g))}` }) : ''}</div>`;
      },
      count = sum(scope, (pr) => projectStatus(pr).buy) + (others ? othersToBuy() : 0),
      total =
        open.length && costs.sum !== undefined
          ? `<div class="total"><p>${tr`Wood, ${oneDecimal(costs.m2)} m²`}</p><span>${euroText(euros(costs.sum) - euros(costs.sawing))}</span>${costs.sawing ? `<p>${tr`Saw cuts, about ${Math.ceil(costs.metres)} m`}</p><span>${euroText(euros(costs.sawing))}</span>` : ''}<h2>${tr('Total')}</h2><b>${price(costs.sum)}</b><p class="small">${tr`Including ${VAT * 100}% VAT, ${euroText(euros(costs.sum / (1 + VAT)))} without`}</p><p class="small">${tr('Not included: delivery')}</p><p class="small">${tr`Prices from ${dayText(PRICES_FROM)}, unless you typed your own`}</p></div>`
          : '',
      // r = one size, f = the full sheets it takes, rows = the parts these are for
      row = (g, { r, f, rows = [r], n, no }, on, e, other) => {
        const keys = esc(rows.map((x) => [g.m, g.t, x.l, x.w].join('|')).join('\n')),
          from = rows.flatMap((x) => x.from),
          size = f ? { l: f[0], w: f[1] } : r,
          whole = isWholeSheet(g.m, size);
        return listItem({
          id: `${on ? 'got' : 'buy'}-${keys}`,
          kind: on ? 'ticked' : '',
          open: ['openline', keys],
          apart: 0,
          title: bigSizeHtml(size),
          facts: [
            other && esc(pieceName(g)),
            e && price(e.sum),
            esc(unique(from.map(([, x]) => x.name).filter(Boolean)).join(', ')),
            whole && tr('Full sheet'),
            whole && (no || sheetNumber(g.m, g.t, size)) && tr`No. ${esc(no || sheetNumber(g.m, g.t, size))}`,
            ...(picked.length === 1 ? [] : unique(from.map(([y]) => y)).filter((y) => !y.loose).map((y) => projectHtml(y))), // prettier-ignore
          ],
          count: n,
          dots: lineDots('part', keys, sizeText(size), `${on ? 'got' : 'buy'} ${size.l}x${size.w}`),
        });
      },
      // only where several share the price beside the material, and not where that is for full sheets of all of them together
      linePrice = (g, { r, rows = [r] }, all) =>
        all && g.rows.length > rows.length && (asSheets(g) || !all.sheets)
          ? estimate({ ...g, rows }, asSheets(g))
          : undefined,
      linesOfGroup = (g, on) =>
        !g
          ? []
          : (asSheets(g) ? fullSheetsFor(g) : g.rows.map((r) => ({ r, n: r.n }))).map((x) => [
              x,
              on,
              x.f || [x.r.l, x.r.w],
            ]),
      // each material with all of its lines and what it costs, which is missing where nobody entered a price
      materials = groups.map((kind) => {
        const same = (g) => groupKey(g) === groupKey(kind),
          at = open.findIndex(same),
          lines = [...linesOfGroup(open[at], 0), ...linesOfGroup(got.find(same), 1)];
        lines.sort(([, , a], [, , b]) => b[0] * b[1] - a[0] * a[1] || b[0] - a[0]);
        return { kind, g: open[at], e: costs.all[at], lines, priced: !!(at < 0 ? estimate(kind, asSheets(kind)) : costs.all[at]) }; // prettier-ignore
      }),
      withPrice = materials
        .filter((x) => x.priced)
        .map(
          ({ kind, g, e, lines }) =>
            `<section class="field">${groupHead(kind, g, e)}${listHtml(lines.map(([y, on]) => row(kind, y, on, !on && linePrice(g, y, e))))}</section>`,
        ),
      // what is in no total: sizes without a price, hardware and paint, and what was typed in
      rest = [
        ...(others ? extraItems() : []),
        ...materials
          .filter((x) => !x.priced)
          .flatMap(({ kind, lines }) => lines.map(([y, on]) => row(kind, y, on, 0, 1))),
        ...supplies.map((s) =>
          listItem({
            name: 1,
            title: nameHtml(s),
            id: `low-${s.id}`,
            kind: s.low ? '' : 'ticked',
            open: ['opensupply', s.id],
            apart: 0,
            facts: [
              inPaint(s) && sizeBeside(s),
              esc(inPaint(s) ? paintKind(s) : kindBeside(s)),
              ralHtml(typeOf(s).clear === 2 ? '' : s.ral, sheenLook(s)) ||
                (toneOf(s) && `<span class="fact">${colourDot(s)}<span>${esc(colourText(s))}</span></span>`) ||
                esc(s.col || ''),
              !inPaint(s) && esc(headAndDrive(s)),
              supplyTotal(s) ? tr`In stock: ${amountText(s)}` : amountText(s),
              s.no && tr`No. ${esc(s.no)}`,
            ],
            count: wanted(s) || s.n || s.want || 1,
            dots: lineDots('supply', s.id, nameHtml(s), s.low ? 'buy' : 'got'),
          }),
        ),
      ],
      name = (id) => (id ? projectById(id).name : tr('No project'));
    return {
      h: `<h1 class="vh">${tr('Shopping list')}</h1>${
        picked.length || shopSources().length > 1
          ? filterChips([['shopfilter', '', tr('Project'), picked.length > 1 ? tr`${picked.length} projects` : picked.length ? escNoBreak(name(picked[0])) : '']]) // prettier-ignore
          : ''
      }${
        withPrice.length || rest.length || picked.length
          ? `<div class="group" id="listhead"><div class="grouphead"><p id="count">${tr`${count} to buy`}</p>${picked.length ? actionButton('shopall', '', tr('Show all'), 'link') : ''}</div>${withPrice.length || rest.length ? dotsButton('listmenu', '', tr('the shopping list'), { id: 'listopts' }) : ''}</div>`
          : ''
      }${withPrice.length || rest.length ? '' : `<p>${tr('Nothing left to buy.')}</p>`}${withPrice.join('')}${total}${
        rest.length || others
          ? `<section class="field others"><h2>${tr('Other items')}</h2>${others ? oneByOneField('extra.text', 'addextra') : ''}${rest.length ? listHtml(rest) : ''}</section>`
          : ''
      }`,
    };
  },
  // from Find, when something is missing: which project is it for?
  p_pick() {
    const x = state.part;
    return {
      h: `${answerPills(pieceName(x), sizeText(x), piecesText(x.q))}<h1>${tr('For which project?')}</h1>${projectChoice('pickproject')}`,
      b: `<button class="main" id="next" data-a="noproject">${tr('No project')}</button>`,
    };
  },
});
