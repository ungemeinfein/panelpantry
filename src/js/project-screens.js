// The screens of projects and shopping lists, see projects.js.

const PROJECT_SCREENS = ['projects', 'p_name', 'project', 'p_mat', 'p_thick', 'p_part', 'check', 'shop', 'p_pick'];
const partsText = (n) => (n === 1 ? '1 part' : n + ' parts');
const plannedText = (p) =>
  plannedFor(p.id, PROJECT_SCREENS.includes(state.v) ? state.pr : 0)
    .map(({ pr, n }) => `${p.q > 1 ? n + ' planned' : 'Planned'} for ${pr.name}`)
    .join(', ');
const plannedHtml = (p) => {
  const t = plannedText(p);
  return t ? `<span class="facts planned">${factHtml('list', esc(t))}</span>` : '';
};
// what has become of parts, one label each; nothing for what is still open
const statusTags = (s, q) => {
  const tag = (n, word, c = '') =>
    n ? `<span class="tag ${c}">${n === q ? word[0].toUpperCase() + word.slice(1) : `${n} ${word}`}</span>` : '';
  const a = tag(s.buy, 'to buy', 'tobuy') + tag(s.planned, 'planned') + tag(s.got, 'bought') + tag(s.cut, 'cut');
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
    count = (x) => s.cuts.filter((c) => c[4] === x.id).length;
  return `<li><div class="piece card" id="sheet-${s.at}" data-a="open" data-v="${p.id}"><button>${factsHtml(p, pieceName(p), 1)}<span class="cuts"><span class="tag red">Cut ${s.cuts.length} here${s.times > 1 ? `, on ${s.times} sheets` : ''}</span></span></button>${cutsDrawing(p, s.cuts)}<ul class="cutlist">${parts.map((x) => `<li><b>${count(x)}×</b> ${escNoBreak(sizeText(x))}${x.name ? `, ${esc(x.name)}` : ''}</li>`).join('')}</ul><span class="saw">Includes ${KERF} mm per saw cut</span><div class="cardlinks">${links}</div></div></li>`;
};
const shoppingScope = () => (state.shop ? [projectById(state.shop)].filter(Boolean) : state.projects);
const shopButton = (id, n) =>
  actionButton('shop', id, `${icon('list')}<span>Shopping list<small>${n} to buy</small></span>`, 'withicon entry');
// a text field that may stay empty; go = what Enter does
const partField = (k, label, value, go, numeric) =>
  `<label class="lab">${label}<input type="text" autocomplete="off" ${numeric ? 'inputmode="numeric" maxlength="6"' : 'maxlength="60"'} enterkeyhint="next" id="n-part.${k}" data-in="part.${k}" data-go="${go}" value="${esc(value ?? '')}"></label>`;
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
    const buy = sum(state.projects, (pr) => projectStatus(pr).buy);
    return {
      h: `<h1 class="vh">My projects</h1>${buy ? shopButton(0, buy) : ''}${
        state.projects.length
          ? `<ul class="rows">${[...state.projects]
              .reverse()
              .map((pr) => {
                const s = projectStatus(pr);
                return `<li><button class="piece plain" id="project-${pr.id}" data-a="openproject" data-v="${pr.id}"><span><b class="name">${esc(pr.name)}</b><span class="facts">${s.q ? partsText(s.q) : 'No parts yet'}</span>${statusTags(s, s.q)}</span>${icon('more')}</button></li>`;
              })
              .join('')}</ul>`
          : '<h2>No projects yet.</h2>'
      }`,
      b: '<button class="main" id="next" data-a="newproject">New project</button>',
    };
  },
  p_name() {
    return {
      h: `<h1>${state.np.id ? 'Rename project' : 'New project'}</h1><input type="text" autocomplete="off" maxlength="60" enterkeyhint="done" id="n-np.name" data-in="np.name" data-go="nameproject" value="${esc(state.np.name)}" placeholder="Project name" aria-label="Project name">`,
      b: `<button class="main" id="next" data-a="nameproject">${state.np.id ? 'Save' : 'Next'}</button>`,
    };
  },
  project() {
    const pr = currentProject(),
      s = projectStatus(pr),
      plan = groupSheets(pr.plan);
    return {
      h: `<div><h1>${esc(pr.name)}</h1>${s.q ? `<p class="soft">${partsText(s.q)}</p>` : ''}</div>${s.buy || s.got ? shopButton(pr.id, s.buy) : ''}${
        plan.length
          ? `<section class="field"><h2>Cut from stock</h2><ul class="list">${plan.map((x) => sheetCard(pr, x, actionButton('sawn', x.at, x.times > 1 ? 'I cut one of these' : 'I cut this', 'quiet'))).join('')}</ul></section>`
          : ''
      }${partsHtml(pr)}
${pr.parts.length ? actionButton('addparts', '', icon('add') + 'Add parts', 'quiet withicon') : ''}${s.planned || s.buy ? `<div class="links">${actionButton('check', '', 'Check stock again', 'link')}</div>` : ''}<div class="links">${actionButton('renameproject', '', 'Rename', 'link')}${actionButton('dropproject', '', 'Delete project', 'link')}</div>`,
      b: !pr.parts.length
        ? '<button class="main" id="next" data-a="addparts">Add parts</button>'
        : s.open
          ? '<button class="main" id="next" data-a="check">Check my stock</button>'
          : '',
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
      }${elsewhere ? `<p class="soft">${piecesText(elsewhere)} left out, planned for another project</p>` : ''}${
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
                return `<li><div class="piece plain"><span><b>${bigSizeHtml(x)}</b><span class="what">${esc(pieceName(x))}</span>${x.name ? `<span class="facts">${esc(x.name)}</span>` : ''}${near ? `<span class="facts">You have ${sizeText(near)}${near.no && showsNumbers() ? ` (${near.no})` : ''}. Measure first, it might just fit.</span>` : ''}</span><span class="times">${missing[x.id]}×</span></div></li>`;
              })
              .join('')}</ul>`
          : ''
      }`,
      b: `<button class="main" id="next" data-a="plan">${have ? 'Plan it like this' : 'Put it on the shopping list'}</button>`,
    };
  },
  shop() {
    const scope = shoppingScope(),
      groups = shoppingList(scope),
      bought = shoppingList(scope, 'got'),
      full = !!state.shopFull,
      row = (g, r, a, label) =>
        `<li><div class="piece plain"><span><b>${bigSizeHtml(r)}</b><span class="facts">${r.n}×${r.from.some(([, x]) => x.name) ? ' ' + esc(unique(r.from.map(([, x]) => x.name).filter(Boolean)).join(', ')) : ''}</span>${state.shop ? '' : `<span class="facts">${esc(unique(r.from.map(([pr]) => pr.name)).join(', '))}</span>`}</span><button class="quiet" data-a="${a}" data-v="${esc([g.m, g.t, r.l, r.w].join('|'))}">${label}</button></div></li>`,
      list = (gs, a, label) =>
        gs
          .map(
            (g) =>
              `<section class="field"><h2>${esc(pieceName(g))}</h2><ul class="rows">${g.rows.map((r) => row(g, r, a, label)).join('')}</ul></section>`,
          )
          .join(''),
      sheets = () =>
        groups
          .map((g) => {
            const s = fullSheetsFor(g);
            return `<section class="field"><h2>${esc(pieceName(g))}</h2><ul class="rows"><li><div class="piece plain">${
              s
                ? `<span><b>${bigSizeHtml({ l: s.f[0], w: s.f[1] })}</b><span class="facts">For ${partsText(countPieces(g.rows.map((r) => ({ q: r.n }))))}</span>${s.no ? `<span class="facts">Product number ${esc(s.no)}</span>` : ''}</span><span class="times">${s.n}×</span>`
                : `<span class="facts">${materialByName(g.m)?.full.length ? 'Too big for a full sheet' : 'No full sheet size entered'}</span>`
            }</div></li></ul></section>`;
          })
          .join('');
    const share = touchScreen.matches && navigator.share,
      copy = copiedText && copiedText === shoppingText(groups, full) ? 'Copied' : 'Copy list';
    return {
      h: `<div><h1>Shopping list</h1><p class="soft">${state.shop ? esc(scope[0].name) : 'All projects'}</p></div>${
        groups.length
          ? `<div class="seg" role="group" aria-label="Order as">${[
              ['', 'Cut to size'],
              ['1', 'Full sheets'],
            ]
              .map(
                ([v, t]) =>
                  `<button id="as-${v}" data-a="shopas" data-v="${v}" class="${!!v === full ? 'on' : ''}" aria-pressed="${!!v === full}">${t}</button>`,
              )
              .join('')}</div>${full ? sheets() : list(groups, 'bought', 'Got it')}`
          : '<p>Nothing left to buy.</p>'
      }${bought.length ? `<h2 class="part">Bought</h2>${list(bought, 'unbought', 'Put back')}` : ''}`,
      b: !groups.length
        ? ''
        : share
          ? actionButton('copylist', '', copy, 'link') +
            '<button class="main" id="next" data-a="sharelist">Send list</button>'
          : `<button class="main" id="next" data-a="copylist">${copy}</button>`,
    };
  },
  // from Find, when something is missing: which project is it for?
  p_pick() {
    const x = state.part;
    return {
      h: `${answerPills(pieceName(x), sizeText(x), piecesText(x.q))}<h1>For which project?</h1><div class="col1">${[
        ...state.projects,
      ]
        .reverse()
        .map((pr) => actionButton('pickproject', pr.id, esc(pr.name)))
        .join('')}</div><div class="links">${actionButton('newproject', 'keep', '+ New project', 'link')}</div>`,
    };
  },
});
