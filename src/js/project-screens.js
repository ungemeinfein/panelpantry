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
  `<li><button class="piece plain" id="part-${x.id}" data-a="editpart" data-v="${x.id}"><span><b>${bigSizeHtml(x)}</b>${x.name ? `<span class="what">${esc(x.name)}</span>` : ''}${statusTags(partStatus(pr, x), x.q)}</span><span class="times">${x.q}×</span></button></li>`;
const byKind = (parts) =>
  unique(parts.map(kindOf))
    .map((k) => parts.filter((x) => kindOf(x) === k))
    .sort((a, b) => a[0].m.localeCompare(b[0].m) || a[0].t - b[0].t);
const partsHtml = (pr) =>
  byKind(pr.parts)
    .map(
      (a) =>
        `<section class="field"><h2>${esc(pieceName(a[0]))}</h2><ul class="rows">${a.map((x) => partRow(pr, x)).join('')}</ul></section>`,
    )
    .join('');
// one sheet with all its cuts; links = what can be done with it
const sheetCard = (pr, s, links) => {
  const p = typeof s.p === 'object' ? s.p : pieceById(s.p),
    parts = unique(s.cuts.map((c) => c[4])).map((id) => pr.parts.find((x) => x.id === id)),
    count = (x) => s.cuts.filter((c) => c[4] === x.id).length,
    label = (c) => (c[5] && s.times < 2 ? cutLabel(pr, c) : ''), // of several alike each has labels of its own
    marks = (x) => s.cuts.filter((c) => c[4] === x.id).map(label).filter(Boolean).map(markHtml).join(''); // prettier-ignore
  return `<li><div class="piece card" id="sheet-${s.at}" data-a="open" data-v="${p.id}"><button>${factsHtml(p, pieceName(p), 1)}${s.cuts.length ? `<span class="cuts"><span class="tag red">Cut ${s.cuts.length} here${s.times > 1 ? `, on ${s.times} sheets` : ''}</span></span>` : s.times > 1 ? `<span class="cuts"><span class="tag">${s.times} reserved</span></span>` : ''}</button>${cutsDrawing(
    p,
    s.cuts.map((c) => [...c.slice(0, 4), label(c)]),
    s.taken,
  )}${s.tight ? tightNote() : ''}${heldNote(s.taken)}${parts.length ? `<ul class="cutlist">${parts.map((x) => `<li>${marks(x) || `<b>${count(x)}×</b>`} <span class="nowrap">${escNoBreak(sizeText(x))}</span>${x.name ? `, ${esc(x.name)}` : ''}</li>`).join('')}</ul><span class="saw">Includes ${KERF} mm per saw cut</span>` : ''}<div class="cardlinks">${links}</div></div></li>`;
};
const everyList = () => [...activeProjects(), ...state.projects.filter((pr) => pr.loose)];
const shoppingScope = () => (state.shop ? [projectById(state.shop)].filter(Boolean) : everyList());
// what is on the list of all projects: wood and supplies
const toBuyCount = () => sum(everyList(), (pr) => projectStatus(pr).buy) + lowSupplies().length + state.extras.length;
// the list as it is on show, to copy or send; supplies belong to no project
const listText = () =>
  [shoppingText(shoppingList(shoppingScope()), !!state.shopFull), state.shop ? '' : suppliesToBuy(lowSupplies())]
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
// Every project to pick from: first = those that come before the others. The last few that are done are there too, further down, or
// someone who has only those would think they are gone. Unless a used piece is just added to its record, picking one opens it again.
const projectChoice = (action, first = [], except) => {
  const button = (small) => (pr) =>
      actionButton(action, pr.id, `<span>${projectHtml(pr)}${small ? `<small>${small}</small>` : ''}</span>`, !record && pr.id === state.work ? 'on' : ''), // prettier-ignore
    done = archivedProjects().filter((pr) => pr !== except).slice(0, 5), // prettier-ignore
    record = action === 'forproject' && state.take.then === 'use';
  return `<div class="col1">${unique([...first, ...activeProjects()].filter((pr) => pr && pr !== except))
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
    facts = [
      isSampleProject(pr) && 'Sample',
      esc(pr.client),
      dayText(pr.date),
      dueText(pr),
      s.q && partsText(s.q),
      reservedText(pr),
    ].filter(Boolean);
  return `<li><button class="piece plain" id="project-${pr.id}" data-a="openproject" data-v="${pr.id}"><span><b class="name">${projectHtml(pr)}</b><span class="facts lines">${facts.map((x) => `<span>${x}</span>`).join('')}</span>${pr.done ? '' : statusTags(s, s.q)}</span>${state.pics[pr.pic] ? `<img src="${esc(state.pics[pr.pic])}" alt="">` : icon('more')}</button></li>`;
};
const projectField = (k, label, value, go) =>
  `<label class="lab">${label}<input type="text" autocomplete="off" maxlength="60" enterkeyhint="next" id="n-np.${k}" data-in="np.${k}" data-go="${go}" value="${esc(value)}"></label>`;
// so many finished projects are shown under the others, older ones have a page of their own
const DONE_SHOWN = 5;
let copiedText = '';
// how many pieces of a search can't come from stock; 0 as long as the answers don't say exactly what to buy
const missingInSearch = () => {
  const f = state.find,
    n = neededSize();
  if (f.m.length !== 1 || f.t.length !== 1 || !n[1]) return 0;
  const pool = state.stock.filter(suitsFilter(f)).filter((p) => slack(p, n) >= MARGIN);
  return planCuts(pool, n, (f.q || 1) - (f.got || 0)).missing;
};

Object.assign(screens, {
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
              .map(
                ([t, list]) =>
                  `<section class="field"><h2>${t}</h2><ul class="rows">${list.map(projectRow).join('')}</ul></section>`,
              )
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
            `<section class="field"><h2>${y}</h2><ul class="rows">${all
              .filter((pr) => pr.date.startsWith(y))
              .map(projectRow)
              .join('')}</ul></section>`,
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
          ? `<section class="field"><h2>Used from stock</h2><ul class="rows">${pr.used.map((x) => `<li><div class="piece plain"><span><b>${bigSizeHtml(x)}</b><span class="what">${esc(pieceName(x))}</span></span><span class="times">${x.q}×</span></div></li>`).join('')}</ul></section>`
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
  // the whole stock: a tap reserves a piece for the project, or releases it again
  p_stock() {
    const pr = currentProject(),
      wanted = pr.parts.map(kindOf),
      row = (p) => {
        const own = heldCount(pr, p.id);
        return `<li><button class="piece plain${own ? ' held' : ''}" id="hold-${p.id}" data-a="hold" data-v="${p.id}" aria-pressed="${!!own}"${own || freeCount(p) > 0 ? '' : ' disabled'}><span>${factsHtml(p, '', 1)}${own ? `<span class="tags"><span class="tag">${p.q > 1 ? own + ' reserved' : 'Reserved'}</span></span>` : ''}</span>${own ? icon('tick') : ''}</button></li>`;
      };
    return {
      h: `<div><h1>Reserve from my stock</h1><p class="soft">${projectHtml(pr)}</p></div>${
        byKind(state.stock)
          .sort((a, b) => wanted.includes(kindOf(b[0])) - wanted.includes(kindOf(a[0])))
          .map(
            (a) =>
              `<section class="field"><h2>${esc(pieceName(a[0]))}</h2><ul class="rows">${a
                .sort((x, y) => area(y) - area(x))
                .map(row)
                .join('')}</ul></section>`,
          )
          .join('') || '<h2>No stock yet.</h2>'
      }`,
      b: '<button class="main" id="next" data-a="held">Done</button>',
    };
  },
  // after "I used it" or "Reserve for a project"; the project that has the piece reserved comes first
  whichproject() {
    const p = pieceById(state.id),
      { q, then } = state.take,
      mine = plannedFor(p.id).map((x) => x.pr);
    return {
      h: `${answerPills(pieceName(p), sizeText(p), ...(q > 1 ? [piecesText(q)] : []))}<h1>${then === 'reserve' ? 'Reserve for which project?' : then === 'move' ? 'Move to which project?' : 'Used for which project?'}</h1>${projectChoice('forproject', [...(then === 'use' ? mine : []), ...(then === 'move' ? [] : [workProject()])], then === 'move' ? linesOf([state.take.key])[0]?.pr : null)}`,
      b: then !== 'use' ? '' : '<button class="main" id="next" data-a="forproject" data-v="0">No project</button>',
    };
  },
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
          ? `<h2>To buy</h2><ul class="rows">${pr.parts
              .filter((x) => missing[x.id])
              .map((x) => {
                const near = nearFit(pr, x);
                return `<li><div class="piece plain"><span><b>${bigSizeHtml(x)}</b><span class="what">${esc(pieceName(x))}</span>${x.name ? `<span class="facts">${esc(x.name)}</span>` : ''}${near ? `<span class="facts">You have ${sizeText(near)}${near.no ? ` (${near.no})` : ''}. Measure first, it might just fit.</span>` : ''}</span><span class="times">${missing[x.id]}×</span></div></li>`;
              })
              .join('')}</ul>`
          : ''
      }`,
      b: `<button class="main" id="next" data-a="plan">${have ? 'Reserve these pieces' : 'Put it on the shopping list'}</button>`,
    };
  },
  shop() {
    const scope = shoppingScope(),
      groups = shoppingList(scope),
      bought = shoppingList(scope, 'got'),
      supplies = state.shop ? [] : lowSupplies(),
      full = !!state.shopFull,
      byProject = !state.shop && !!state.shopBy,
      // the list as it is on show: in one, or one after another for each project that has something on it
      split = (field) =>
        (byProject ? scope : [null])
          .map((pr) => ({ pr, groups: shoppingList(pr ? [pr] : scope, field) }))
          .filter((x) => x.groups.length)
          .map((x) => ({ ...x, costs: estimateAll(x.groups, full) })),
      lists = split('buy'),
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
      row = (g, r, a, label, pr) =>
        `<li><div class="piece plain"><span><b>${bigSizeHtml(r)}</b><span class="facts">${r.n}×${r.from.some(([, x]) => x.name) ? ' ' + esc(unique(r.from.map(([, x]) => x.name).filter(Boolean)).join(', ')) : ''}</span>${
          state.shop || pr
            ? ''
            : `<span class="facts">${unique(r.from.map(([pr]) => pr))
                .map(projectHtml)
                .join(', ')}</span>`
        }</span><button class="quiet" data-a="${a}" data-v="${esc([g.m, g.t, r.l, r.w, pr?.id || ''].join('|'))}">${label}</button></div></li>`,
      list = ({ groups, costs, pr }, a, label, priced) =>
        groups
          .map(
            (g, i) =>
              `<section class="field"><div><h2>${esc(pieceName(g))}</h2>${priced ? costLine(g, costs.all[i]) : ''}</div><ul class="rows">${g.rows.map((r) => row(g, r, a, label, pr)).join('')}</ul></section>`,
          )
          .join(''),
      sheets = ({ groups, costs }) =>
        groups
          .map((g, i) => {
            const s = fullSheetsFor(g);
            return `<section class="field"><div><h2>${esc(pieceName(g))}</h2>${costLine(g, costs.all[i])}</div><ul class="rows"><li><div class="piece plain">${
              s
                ? `<span><b>${bigSizeHtml({ l: s.f[0], w: s.f[1] })}</b><span class="facts">For ${partsText(countPieces(g.rows.map((r) => ({ q: r.n }))))}</span>${s.no ? `<span class="facts">Product number ${esc(s.no)}</span>` : ''}</span><span class="times">${s.n}×</span>`
                : `<span class="facts">${materialByName(g.m)?.full.length ? 'Too big for a full sheet' : 'No full sheet size entered'}</span>`
            }</div></li></ul></section>`;
          })
          .join('');
    const name = ({ pr, costs }, priced) =>
        pr
          ? `<div class="forproject"><h2 class="part">${projectHtml(pr)}</h2>${priced && costs.sum !== undefined ? `<p class="soft">${aboutPrice(costs.sum).replace('a', 'A')}</p>` : ''}</div>`
          : '',
      seg = (label, id, a, now, choices) =>
        `<div class="seg" role="group" aria-label="${label}">${choices.map(([v, t]) => `<button id="${id}-${v}" data-a="${a}" data-v="${v}" class="${!!v === now ? 'on' : ''}" aria-pressed="${!!v === now}">${t}</button>`).join('')}</div>`;
    const share = touchScreen.matches && navigator.share,
      apart = !state.shop && state.extras.length, // those are not in the text
      copy = copiedText && copiedText === listText() ? 'Copied' : apart ? 'Copy for supplier' : 'Copy list';
    return {
      h: `${
        state.shop
          ? `<div><h1>Shopping list</h1><p class="soft">${projectHtml(scope[0])}</p></div>`
          : `<h1 class="vh">Shopping list</h1>${oneByOneField('extra.text', 'addextra')}${extrasHtml()}`
      }${
        !state.shop && (groups.length || bought.length)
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
            ])}${total}${lists.map((x) => name(x, 1) + (full ? sheets(x) : list(x, 'bought', 'Got it', 1))).join('')}`
          : supplies.length || (!state.shop && state.extras.length)
            ? ''
            : '<p>Nothing left to buy.</p>'
      }${
        supplies.length
          ? `<section class="field"><h2${byProject ? ' class="part"' : ''}>Supplies</h2><ul class="rows">${supplies
              .map(
                (s) =>
                  `<li><div class="piece plain"><span><b class="name">${nameHtml(s)}</b><span class="facts lines">${[
                    inPaint(s) && volumeText(s.ml),
                    s.k === 'box' && 'Boxes',
                    leftText(s),
                    s.no && `Product number ${esc(s.no)}`,
                  ]
                    .filter(Boolean)
                    .map((x) => `<span>${x}</span>`)
                    .join('')}</span></span>${actionButton('gotsupply', s.id, 'Got it', 'quiet')}</div></li>`,
              )
              .join('')}</ul></section>`
          : ''
      }${
        bought.length
          ? `<h2 class="part">Bought</h2>${split('got')
              .map((x) => list(x, 'unbought', 'Put back'))
              .join('')}`
          : ''
      }${state.shop ? `<div class="links">${actionButton('shop', 0, 'See the whole list', 'link')}</div>` : ''}`,
      b:
        !groups.length && !supplies.length
          ? ''
          : share
            ? actionButton('copylist', '', copy, 'link') +
              '<button class="main" id="next" data-a="sharelist">' +
              (apart ? 'Send to supplier' : 'Send list') +
              '</button>'
            : `<button class="main" id="next" data-a="copylist">${copy}</button>`,
    };
  },
  // from Find, when something is missing: which project is it for?
  p_pick() {
    const x = state.part;
    return {
      h: `${answerPills(pieceName(x), sizeText(x), piecesText(x.q))}<h1>For which project?</h1>${projectChoice('pickproject', [workProject()])}`,
      b: '<button class="main" id="next" data-a="noproject">No project</button>',
    };
  },
});
