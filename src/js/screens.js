// the drawing first, then the photos; a tap shows either full screen
const galleryHtml = (a, draw) => {
  const d = `<button class="stage" data-a="look" data-v="-1" aria-label="Show the drawing full screen">${draw}</button>`;
  return a.length
    ? `<div><div class="swipe gal">${d}${a.map((x, i) => `<button data-a="look" data-v="${i}" aria-label="Show photo ${i + 1} of ${a.length} full screen"><img src="${esc(x)}" alt=""></button>`).join('')}</div>${dotsHtml(a.length + 1)}</div>`
    : d;
};
// planned for version 2, like the stocktake in the menu
const soonShape = `<button class="soonshape" disabled>${icon('lshape')}<span>Irregular shape</span>${SOON}</button>`;
// One function per screen. h = content, b = button in the bottom bar, nobar = no way back.
const screens = {
  home() {
    if (isVisitor()) return visitorPage();
    if (isGuest()) return guestHome();
    return {
      h: `<div class="brand"><h1>${LOGO}</h1>${factOnHome()}</div><div class="big">${wheelHtml()}${pagesHtml()}</div><footer>© Norris Bespoke<i aria-hidden="true">|</i><button id="version" data-a="changes"${versionIsNew() ? ' class="fresh"' : ''}>Version ${VERSION}${versionIsNew() ? '<span class="vh">, updated, see what changed</span>' : ''}</button></footer>`,
    };
  },
  // find a piece
  f_mat() {
    const a = materialsInStock(),
      f = state.find;
    return {
      h: `${!f.fix && !f.got ? searchField() : ''}${f.fix ? searchPills(0) : ''}<h1>Specify material</h1>${tickButtons('find.m', materialNames(), f.m, escNoBreak, a)}`,
      b:
        (f.fix || f.got ? '' : `<button class="main" id="done" data-a="ask">Show pieces</button>`) +
        nextOrSkip(f.m.length),
    };
  },
  f_thick() {
    const f = state.find;
    return {
      h: `${searchPills(1)}<div><h1>Specify thickness</h1>${lostThicknessHtml(f)}</div>${tickButtons('find.t', sortedUnique([...allThicknesses(f.m), ...f.t]), f.t, (t) => t + ' mm', thicknessesInStock(f.m))}`,
      b: nextOrSkip(f.t.length),
    };
  },
  f_len() {
    const f = state.find;
    return {
      h: `${searchPills(2)}<h1>Specify length</h1>${sizeInput('find.l', f.l)}`,
      b: nextOrSkip(),
    };
  },
  f_wid() {
    const f = state.find;
    return {
      h: `${searchPills(3)}<h1>Specify width</h1>${sizeInput('find.w', f.w)}`,
      b: nextOrSkip(),
    };
  },
  f_qty() {
    const f = state.find;
    return {
      h: `${searchPills(3)}<h1>Specify quantity</h1>${countInput('find.q', f.q, 'next')}`,
      b: nextButton('Show pieces'),
    };
  },
  results() {
    const f = state.find,
      found = resultsHtml();
    return {
      h:
        (f.heard && !f.got ? `<p class="heard">“${esc(f.say.trim())}”</p>` : '') +
        searchPills(4) +
        (f.heard && !f.got ? f.open.map((x) => `<p class="hint">${esc(x)}.</p>`).join('') : '') +
        planSwitchFor(found) +
        found,
      b:
        missingInSearch() || nothingFits()
          ? `${workProject() ? actionButton('tolist', 'ask', 'Change project', 'link') : ''}<button class="main" id="next" data-a="tolist"><span>Put it on ${workProject() ? `the shopping list<small>${esc(workProject().name)}</small>` : 'a shopping list'}</span></button>`
          : '',
    };
  },
  piece() {
    const p = pieceById(state.id),
      n = neededSize(),
      c = state.cut,
      cut = c && n[1], // from Find with a size: reserving that cut is what he came for, so there it is a bright button
      drawing = drawingHtml(p, c ? n : 0, c, 1);
    return {
      h: `${summaryHtml(p, cut)}
${galleryHtml(photosOf(p), drawing + (c ? `<p class="cutkey">Cut ${piecesText(c)}, ${n[0]} × ${n[1]} mm</p>` : '') + sawNote(p, n, c))}${drawingTools(drawing)}
${linesHtml(p, drawnAreas(p, c ? n : 0, c).held)}${detailsHtml(p)}${similarHtml(p)}`,
      b: isGuest()
        ? actionButton('askfor', '', icon('share') + '<span>Ask for this piece</span>', 'main withicon')
        : cut
          ? `${reservable(p, c).can ? `<button id="reserve" data-a="reserve" class="main">${icon('mark')}<span>Reserve for ${workProject() ? `<small>${esc(workProject().name)}</small>` : 'a project'}</span></button>` : ''}<button id="use" data-a="use">${icon('tick')}<span>I used it</span></button>`
          : stateSwitch(p),
    };
  },
  howmany() {
    const p = pieceById(state.id),
      most = mostOf('take.q');
    return {
      h: `${answerPills(`${pieceName(p)}, ${sizeText(p)}`)}<h1>How many to reserve?</h1>${countInput('take.q', state.take.q, 'typed')}`,
      b:
        actionButton(
          'takeall',
          '',
          most < p.q ? `All ${most} that are free` : most === 2 ? 'Both of them' : `All ${most} of them`,
          'link',
        ) + nextButton(),
    };
  },
  // after adding a piece: its number, to be written on the wood
  label() {
    const p = pieceById(state.label.id),
      { left, old, n = p.q } = state.label,
      more = p.q > n;
    return {
      h: `<div class="write"><h1>Write this on ${n === 1 ? `the ${more ? 'new one' : left ? 'offcut' : 'piece'}` : n === 2 ? `both ${more ? 'new ones' : 'of them'}` : `all ${n} ${more ? 'new ones' : 'of them'}`}</h1><p class="number">${p.no}</p>${old ? `<p>Cross out ${old} if it’s still there.</p>` : ''}${cornerHtml(p)}</div>`,
      b: `${left ? '' : actionButton('another', '', `<span>Add another<small>${escNoBreak(p.m)}, ${mmText(p.t)}</small></span>`, 'quiet')}<button class="main" id="next" data-a="written">Done</button>`,
      nobar: 1,
    };
  },
  // Just marked as used: still the page of the piece, with the switch at the bottom on "Used". Leaving it is the answer that nothing is left
  used() {
    const p = state.used,
      kept = (p.kept || []).map(([id, q]) => ({ ...pieceById(id), q })).filter((x) => x.l),
      rest = (p.rest || []).filter(([l, w]) => !kept.some((x) => x.l === l && x.w === w)),
      facts = [
        kept.length &&
          `Added: ${kept.map((x) => escNoBreak(sizeText(x)) + (x.q > 1 ? ` (${x.q} pieces)` : '')).join(', ')}`,
        ...(p.waiting || []).map((x) => `Still reserved: ${escNoBreak(waitingText(x))}`),
      ].filter(Boolean);
    return {
      h: `${summaryHtml(p, 0, p.n)}${facts.length || rest.length ? `<section class="field offcuts"><h2>Offcuts</h2>${facts.map((t) => `<p>${t}</p>`).join('')}${rest.map((r) => actionButton('suggested', p.rest.indexOf(r), `<span>Keep ${r[0]} × ${r[1]} mm<small>Calculated</small></span>`, 'quiet')).join('')}</section>` : ''}<div class="stage gone">${drawingHtml({ ...p, q: p.n }, 0, 0, 1)}</div>`,
      b: `<div class="after">${actionButton('left', '', kept.length || rest.length ? 'Add another offcut' : 'Add an offcut')}${actionButton('finish', '', 'Done')}</div>${stateSwitch(p, 1)}`,
    };
  },
  // add or edit a piece
  a_mat() {
    const f = state.form;
    return {
      h: `${f.fix ? formPills(0) : ''}<h1>Specify material</h1><div class="col2">${materialNames()
        .map((m) => actionButton('am', m, escNoBreak(m), f.m === m ? 'on' : ''))
        .join(
          '',
        )}</div><div class="links">${actionButton('anew', 'a_matnew', '+ New material', 'link')}${actionButton('go', 'presets', 'Rename or remove', 'link')}</div>`,
    };
  },
  a_matnew() {
    return {
      h: `${state.form.fix ? formPills(0) : ''}<h1>New material</h1>${textInput('form.m', state.form.m, 'New material')}`,
      b: nextButton(),
    };
  },
  a_thick() {
    const f = state.form,
      a = thicknessChoices(f); // its own odd thickness shows as picked
    return {
      h: `${formPills(1)}<div><h1>Specify thickness</h1>${lostThicknessHtml(f)}</div><div class="col3">${a.map((t) => actionButton('at', t, t + ' mm', f.t === t ? 'on' : '')).join('')}</div><div class="links">${actionButton('anew', 'a_thicknew', '+ New thickness', 'link')}</div>`,
    };
  },
  a_thicknew() {
    const f = state.form;
    return { h: `${formPills(1)}<h1>New thickness</h1>${numberInput('form.t', f.t, 'mm')}`, b: nextButton() };
  },
  a_size() {
    const f = state.form;
    return {
      h: `${formPills(2)}<h1>Specify size</h1><div class="col1">${(materialByName(f.m)?.full || []).map(([l, w]) => actionButton('full', l + 'x' + w, `Full sheet<br><span style="font-weight:400">${l} × ${w} mm</span>`)).join('')}${actionButton('cut', '', 'Cut piece')}</div>`,
    };
  },
  a_len() {
    const f = state.form;
    return {
      h: `${formPills(2)}<h1>Specify length</h1>${sizeInput('form.l', f.l)}${f.id ? '' : soonShape}`,
      b: nextButton(),
    };
  },
  a_wid() {
    const f = state.form;
    return {
      h: `${formPills(3)}<h1>Specify width</h1>${showsGrain(f.m) ? `<button class="pill" id="swap" data-a="swap">${icon('swap')}<span><span class="vh">Switch, now: </span>Grain <span id="grainside">${grainHtml(f)}</span></span></button>` : ''}${sizeInput('form.w', f.w)}`,
      b: nextButton(),
    };
  },
  a_loc() {
    const f = state.form;
    return {
      h: `${formPills(3)}<h1>Specify storage location</h1><div class="col1">${state.locs.map((l) => placeButton('al', l, f.loc === l ? 'on' : '')).join('')}</div><div class="links">${actionButton('anew', 'a_locnew', '+ New location', 'link')}${actionButton('go', 'presets', 'Rename or remove', 'link')}</div>`,
    };
  },
  a_locnew() {
    return { h: `<h1>New location</h1>${textInput('form.loc', state.form.loc, 'New location')}`, b: nextButton() };
  },
  a_done() {
    const f = state.form,
      m = materialByName(f.m),
      L = toNumber(f.l),
      W = toNumber(f.w),
      grain = { l: L, w: W, g: f.g },
      r = (v, k, t) =>
        `<button id="r-${v}" data-a="fix" data-v="${v}" aria-label="Change ${k}: ${esc(t)}"><small>${k}</small><span>${esc(t)}</span>${icon('more')}</button>`;
    return {
      h: `${f.id ? '<h1 class="vh">Edit piece</h1>' : '<h1>Check and save</h1>'}<div class="check">${r('a_mat', 'Material', f.m)}${r('a_thick', 'Thickness', mmText(f.t))}${r('a_len', 'Size', sizeText({ l: L, w: W }))}${showsGrain(f.m) ? `<button id="r-grain" data-a="swap" aria-label="Grain ${grainSide(grain)}. Switch"><small>Grain</small><span>${grainHtml(grain).replace('a', 'A')}</span>${icon('swap')}</button>` : ''}${r('a_loc', 'Location', f.loc)}${f.left ? '' : `<button id="reclaimed" data-a="reclaimed" role="switch" aria-checked="${!!f.re}"><span>Reclaimed</span><i class="switch"></i></button>`}</div>
<h2>Quantity</h2>${countInput('form.q', f.q, 'typed')}
${
  photosOf(f).length
    ? `<h2>Photos</h2><div class="col2 pics">${photosOf(f)
        .map(
          (d, i) =>
            `<div><button data-a="look" data-v="${i}" aria-label="Show photo ${i + 1} full screen"><img src="${esc(d)}" alt=""></button><button data-a="nophoto" data-v="${i}" aria-label="Remove photo ${i + 1}">Remove</button></div>`,
        )
        .join('')}</div>`
    : ''
}${photosOf(f).length < MAXPICS ? `<label class="pick">${icon('camera')}${photosOf(f).length ? 'Take another photo' : 'Take a photo'}<input type="file" accept="image/*" capture="environment" id="camera"></label>` : ''}
${noteField('form.note', f.note, 'Note')}
${!f.left && !f.id && !(m && m.full.length) ? `<button id="rem" data-a="rem" class="${f.rem ? 'on' : ''}" aria-pressed="${!!f.rem}">${f.rem ? 'Will be remembered as a full sheet' : `Remember ${sizeText({ l: L, w: W })} as a full sheet`}</button>` : ''}`,
      b: nextButton('Save'),
    };
  },
  // a new piece just like one that is there
  a_twin() {
    const f = state.form,
      l = toNumber(f.l),
      w = toNumber(f.w),
      n = pieceCount(f.q),
      x = twinOf({
        ...f,
        t: toNumber(f.t),
        l: Math.max(l, w),
        w: Math.min(l, w),
        g: f.g && showsGrain(f.m),
        note: '',
        q: n,
      });
    return {
      h: x
        ? `<div><h1>You already have ${x.q === 1 ? 'one' : x.q} of these</h1></div>${listHtml([listItem({ ...pieceText(x, pieceName(x)), pic: miniDrawing(x), apart: true })])}<p class="soft">Together that makes ${x.q + n}.</p>`
        : '',
      b:
        actionButton('twin', 'apart', 'Keep separate', 'link') +
        `<button class="main" id="next" data-a="twin" data-v="join">Add to ${x?.q === 1 ? 'it' : 'them'}</button>`,
    };
  },
  // only for an offcut, and only if the piece it came from had a note
  a_note() {
    return {
      h: `<div><h1>Keep the original note?</h1><p class="quote">${esc(state.used?.note || '')}</p></div><div class="big">${actionButton('keep', '1', 'Yes, keep it')}${actionButton('keep', '', 'No, leave it out')}</div>`,
    };
  },
  // my stock and its filters
  stock() {
    const { by: k, cmp, compare } = sorting(),
      f = state.sf,
      flat = k !== 'm' && k !== 'loc',
      g = flat ? [] : [...(k === 'm' ? materialNames() : state.locs)].sort(cmp),
      row = (p) => stockRow(p, k === 'm' ? p.t + ' mm' : pieceName(p), { place: k !== 'loc' }),
      all = state.stock
        .filter(suitsFilter(f))
        .filter(atLeast(toNumber(f.l), toNumber(f.w)))
        .filter(suitsStatus(f.st)),
      found = searchIn(all, stockWords, f.txt),
      there = !f.st.length || f.st.some((x) => x !== 'used'),
      gone = searchIn(
        state.uses.filter(suitsFilter(f)).filter(atLeast(toNumber(f.l), toNumber(f.w))),
        pieceWords,
        f.txt,
      ),
      // a number that is still on the wood, although the piece was marked as used: say so
      showUsed = f.st.includes('used') || (!f.st.length && !!f.txt?.trim() && !found.length && gone.length > 0),
      cuts = f.st.includes('reserved') ? reservedLines().length : 0,
      size = minSizeText(f.l, f.w),
      any = f.m.length || f.t.length || size || f.st.length || !!f.txt?.trim();
    if (!state.stock.length && !state.uses.length)
      return {
        h: '<h1 class="vh">My stock</h1><h2>No stock yet.</h2>',
        b: '<button class="main" id="next" data-a="addhere">Add your first piece</button>',
      };
    return {
      h: `<h1 class="vh">My stock</h1>${searchHtml()}${filterChips([
        ['spick', 'm', 'Material', f.m.length > 1 ? f.m.length + ' materials' : f.m.length ? escNoBreak(f.m[0]) : ''],
        ['spick', 't', 'Thickness', f.t.length > 4 ? f.t.length + ' picked' : f.t.length ? sortedUnique(f.t).join(', ') + ' mm' : ''], // prettier-ignore
        ['ssize', '', 'Size', size],
        ...(state.stock.length || state.uses.length ? [['spick', 'st', 'Status', orList(Object.keys(STATES).filter((x) => f.st.includes(x)).map((x) => STATES[x]))]] : []), // prettier-ignore
      ])}
${listTools(!state.stock.length || !there ? '' : any ? `${sum(found, statusCount(f.st))} of ${countPieces(state.stock)}` : piecesText(countPieces(state.stock)), any, state.stock.length > 1)}${cuts ? `<div class="check"><button id="tickoff" data-a="reservedof" data-v="0"><small>${cuts === 1 ? '1 reservation' : `${cuts} reservations`}</small><span>Tick off what was cut</span>${icon('more')}</button></div>` : ''}
<div id="hits">${
        !there
          ? ''
          : flat && found.length
            ? listHtml([...found].sort((a, b) => compare(a, b) || area(b) - area(a)).map(row))
            : g
                .map((x) => {
                  const a = found
                    .filter((p) => p[k] === x)
                    .sort((p, q) => (k === 'm' ? p.t - q.t || area(q) - area(p) : area(q) - area(p)));
                  return a.length ? `<section class="field"><h2>${esc(x)}</h2>${listHtml(a.map(row))}</section>` : '';
                })
                .join('') || `<h2>${any ? 'No piece like that in stock.' : 'No stock yet.'}</h2>`
      }${showUsed ? usedHtml(gone) : ''}</div>`,
    };
  },
  s_mat() {
    const f = state.sf;
    return {
      h: `<h1>Filter by material</h1>${tickButtons('sf.pick', materialsInStock(), f.pick, escNoBreak)}`,
      b: nextButton(f.pick.length ? 'Show pieces' : 'All materials'),
    };
  },
  s_thick() {
    const f = state.sf;
    return {
      h: `${answerPills(orList(f.m))}<h1>Filter by thickness</h1>${tickButtons('sf.pick', thicknessesInStock(f.m), f.pick, (t) => t + ' mm')}`,
      b: nextButton(f.pick.length ? 'Show pieces' : 'All thicknesses'),
    };
  },
  s_state() {
    const f = state.sf,
      n = { free: sum(state.stock, statusCount(['free'])), reserved: sum(state.stock, statusCount(['reserved'])), used: sum(state.uses, (u) => u.q) }; // prettier-ignore
    return {
      h: `<h1>Filter by status</h1>${tickButtons(
        'sf.pick',
        Object.keys(STATES).filter((x) => x !== 'used' || !isGuest()),
        f.pick,
        (x) => `<span>${STATES[x]}<small>${piecesText(n[x])}</small></span>`,
      )}<p class="soft">Without a pick you see all that is there, free and reserved.</p>`,
      b: nextButton(f.pick.length ? 'Show pieces' : 'All pieces'),
    };
  },
  s_long() {
    const f = state.sf;
    return {
      h: `${answerPills(orList(f.m), thicknessesText(f))}<h1>Filter by minimum length</h1>${sizeInput('sf.tmp', f.tmp)}`,
      b: actionButton('sany', '', 'Any length', 'link') + nextButton(),
    };
  },
  s_wide() {
    const f = state.sf;
    return {
      h: `${answerPills(orList(f.m), thicknessesText(f), minSizeText(f.tmp, ''))}<h1>Filter by minimum width</h1>${sizeInput('sf.tmpw', f.tmpw)}`,
      b: actionButton('sany', '', 'Any width', 'link') + nextButton('Show pieces'),
    };
  },
  // settings and backup
  presets() {
    return {
      h: `<h1 class="vh">Materials and locations</h1><section class="setgroup"><h2>Locations</h2><ul class="edit setcard">${state.locs
        .map(
          (l, i) =>
            `<li><input type="text" id="loc${i}" data-re="loc" data-v="${esc(l)}" value="${esc(l)}" aria-label="Name of location ${i + 1}"><button data-a="del" data-k="loc" data-v="${esc(l)}" aria-label="Remove ${esc(l)}">Remove</button></li>`,
        )
        .join('')}
<li><input type="text" id="add-loc" data-in="add.loc" data-go="addloc" value="${esc(state.add.loc || '')}" placeholder="New location" aria-label="New location"><button data-a="addloc" id="addloc">Add</button></li></ul></section>
<section class="setgroup"><h2>Materials</h2><ul class="edit setcard">${state.mats
        .map(
          (m) =>
            `<li class="whole">${setRow('b-mat-' + esc(m.n), 'mat', m.n, escNoBreak(m.n), { end: icon('more') })}</li>`,
        )
        .join('')}
<li><input type="text" id="add-mat" data-in="add.mat" data-go="addmat" value="${esc(state.add.mat || '')}" placeholder="New material" aria-label="New material"><button data-a="addmat" id="addmat">Add</button></li></ul></section>`,
    };
  },
  files() {
    return {
      h: `<h1 class="vh">Backup and export</h1>${setCard(
        setRow('b-backup-', 'backup', '', 'Save a backup', {
          small: state.backed
            ? 'Last saved ' + esc(state.backed)
            : stockIsShared()
              ? 'Not needed every day, as everything is on all your devices.'
              : 'Nothing saved yet. Lose the phone, lose the stock.',
        }) +
          (state.sync
            ? '<p>Sign out to load a backup, as it would replace the list on every device.</p>'
            : '<label class="setrow">Load a backup<input type="file" accept=".json,application/json" id="restore"></label>'),
        'Backup',
      )}${setCard(
        setRow('b-csv-', 'csv', '', 'Export as CSV', {
          small: 'A table for Excel, without photos. It can’t be loaded back.',
        }),
        'Export',
      )}`,
    };
  },
  // from the version number on the home screen
  news() {
    return {
      h: `<h1 class="vh">What changed</h1>${RELEASES.map(
        ([v, at, changes], i) =>
          `<section class="release"><h2>${v || 'Before 0.9'}${i < unseen ? '<span>New</span>' : i ? '' : '<span class="seen">Latest</span>'}</h2><p class="soft">${at}</p><ul>${changes.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></section>`,
      ).join('')}`,
    };
  },
  load() {
    const d = pendingBackup;
    return {
      h: `<h1>Replace your stock?</h1><p>Now: ${piecesText(countPieces(state.stock))}. Backup${d.at ? ' from ' + esc(d.at) : ''}: ${piecesText(countPieces(d.stock))}.</p>${state.projects.length || d.projects.length ? `<p>Projects now: ${state.projects.length}, in the backup: ${d.projects.length}.</p>` : ''}${state.supplies.length || d.supplies.length ? `<p>Supplies now: ${state.supplies.length}, in the backup: ${d.supplies.length}.</p>` : ''}${state.receipts.length || d.receipts.length ? `<p>Receipts now: ${state.receipts.length}, in the backup: ${d.receipts.length}.</p>` : ''}<p>What is on this phone now will be gone.</p><div class="big">${actionButton('doload', '', 'Yes, load the backup')}</div>`,
    };
  },
  moveto() {
    const n = countPieces(state.stock.filter((p) => p.loc === state.from)),
      supplies = state.supplies.some((s) => s.loc === state.from);
    return {
      h: `${answerPills('Removing ' + state.from)}<h1>Where ${supplies ? `do its ${n ? 'pieces and supplies' : 'supplies'}` : n === 1 ? 'does its piece' : `do its ${n} pieces`} go?</h1><div class="col1">${state.locs
        .filter((l) => l !== state.from)
        .map((l) => placeButton('moveto', l))
        .join('')}</div>`,
    };
  },
  mat() {
    const m = materialByName(state.mat),
      x = (k, v, t) =>
        `<button class="x" data-a="del" data-k="${k}" data-v="${v}" aria-label="Remove ${t}">${t} <span aria-hidden="true">✕</span></button>`,
      inp = (k, go, ph) =>
        `<input type="text" inputmode="decimal" id="add-${k}" data-in="add.${k}" data-go="${go}" value="${esc(state.add[k] || '')}" placeholder="${ph}" aria-label="${ph}">`;
    return {
      h: `<h1>${esc(m.n)}</h1><label class="lab">Name<input type="text" id="mat-n" data-re="mat" data-v="${esc(m.n)}" value="${esc(m.n)}"></label>
${priceInput('cut', '', 'Price per cut metre, €', cutPrice(m))}
<section class="field"><h2>Thicknesses</h2><div class="col2">${m.t
        .map((t) => {
          const p = priceFrom(m, t);
          return actionButton(
            'thickness',
            t,
            `${t} mm${p ? `<small>${p.several ? 'from ' : ''}${priceText(p.low)} €/m²</small>` : ''}`,
          );
        })
        .join(
          '',
        )}</div><ul class="edit"><li>${inp('t', 'addt', 'New, in mm')}<button data-a="addt" id="addt">Add</button></li></ul></section>
<section class="field"><h2>Full sheet sizes</h2><div class="col1">${m.full.map((f, i) => x('full', i, f.join(' × ') + ' mm')).join('')}</div><div class="col2">${inp('l', 'addfull', 'Length, mm')}${inp('w', 'addfull', 'Width, mm')}</div><button data-a="addfull" id="addfull">Add sheet size</button></section>
<button data-a="del" data-k="mat" data-v="${esc(m.n)}">Remove this material</button>`,
    };
  },
  // one thickness of a material: what it costs and how it is ordered, for each sheet size
  thickness() {
    const m = materialByName(state.mat),
      t = state.matT;
    return {
      h: `${answerPills(m.n)}<h1>${t} mm</h1><p class="soft">${[...buySizes(m, t).map((f) => buyKey(t, f)), cutKey(t)].some((k) => listPrice(m, k).no) ? `Filled in from Possling’s price list of ${PRICES_FROM}, with VAT. Type over it if you pay something else; an empty field brings the list price back.` : 'Possling’s price list has nothing that fits here, so type what you pay.'}</p>${buySizes(
        m,
        t,
      )
        .map((f) => {
          const k = buyKey(t, f),
            b = priceOf(m, k);
          return `<section class="field">${m.full.length ? `<h2>${f ? f.join(' × ') + ' mm' : 'Other sizes'}</h2>` : ''}${priceInput('m2', k, 'Price per m², €', b.m2)}<label class="lab">Possling product number<input type="text" autocomplete="off" enterkeyhint="next" maxlength="40" id="no-${k}" data-re="no" data-v="${k}" value="${esc(b.no || '')}"></label></section>`;
        })
        .join('')}
<section class="field"><h2>Cut to size</h2>${priceInput('m2', cutKey(t), 'Price per m², €', priceOf(m, cutKey(t)).m2)}<label class="lab">Possling product number<input type="text" autocomplete="off" enterkeyhint="next" maxlength="40" id="no-${cutKey(t)}" data-re="no" data-v="${cutKey(t)}" value="${esc(priceOf(m, cutKey(t)).no || '')}"></label></section>
<button data-a="del" data-k="t" data-v="${t}">Remove this thickness</button>`,
    };
  },
};
// the header: the job's name with its icon from the home screen, and one bar per question
const STEPS = {
  f_mat: 1,
  f_thick: 2,
  f_len: 3,
  f_wid: 4,
  f_qty: 5,
  a_mat: 1,
  a_matnew: 1,
  a_thick: 2,
  a_thicknew: 2,
  a_size: 3,
  a_len: 3,
  a_wid: 3,
  a_loc: 4,
  a_locnew: 4,
  a_done: 5,
};
// a dot on the icon says that something in the menu is waiting: so far only stock that is on this device alone
const menuButton = () => {
  const due = backupIsDue();
  return `<button id="opts" data-a="opts"${due ? ' class="due"' : ''}><span class="vh">Menu${due ? ', your stock is not saved anywhere else' : ''}</span>${icon('burger')}</button>`;
};
// The big buttons of each stock, the most used first. Hardware and paint have nothing to match, so no Find.
const homeButtons = (tab) => {
  if (tab === 'wood') {
    const n = countPieces(state.stock);
    return `${actionButton('start', 'find', icon('find') + '<span>Find a piece<small>I need material</small></span>')}${actionButton('start', 'stock', `${icon('stock')}<span>See ${isGuest() ? 'the' : 'my'} stock<small>${n} ${n === 1 ? 'piece' : 'pieces'}</small></span>`)}${actionButton('start', 'add', icon('add') + '<span>Add a piece<small>New sheet or offcut</small></span>')}`;
  }
  const n = suppliesIn(tab).length,
    name = tab === 'paint' ? 'paint' : 'hardware';
  return `${actionButton('start', 'supplies', `${icon(TABS[tab].pic)}<span>See ${isGuest() ? 'the' : 'my'} ${name}<small>${n} ${n === 1 ? 'item' : 'items'}</small></span>`)}${actionButton('startsupply', '', `${icon('add')}<span>Add ${name}<small>${tab === 'paint' ? 'Varnish and stain too' : 'Hinges or screws'}</small></span>`)}`;
};
// All of them are there at once, so that a swipe can fade the next ones in, see wheel.js. Only those on show can be used.
const pagesHtml = () =>
  `<div id="pages">${Object.keys(TABS)
    .map((k) =>
      k === tabNow()
        ? `<div class="page">${homeButtons(k)}</div>`
        : `<div class="page" inert>${homeButtons(k).replace(/ id="[^"]*"/g, '')}</div>`,
    )
    .join('')}</div>`;
// the shopping list of everything, one tap from the home screen, with how much is on it
const cartButton = () => {
  const n = toBuyCount();
  return `<button id="cart" data-a="shop" data-v="0"><span class="vh">Shopping list${n ? `, ${n} to buy` : ''}</span>${icon('cart')}${n ? `<i aria-hidden="true">${n > 99 ? '99+' : n}</i>` : ''}</button>`;
};
// in every list of what is there: wood, hardware and paint
const addButton = () =>
  `<button id="addhere" data-a="${state.v === 'supplies' ? 'newsupply' : 'addhere'}"><span class="vh">${state.v !== 'supplies' ? 'Add a piece' : state.tab === 'paint' ? 'Add paint' : 'Add hardware'}</span>${icon('add')}</button>`;
// The bar at the top names the part of the app that is open, never the app itself. Where that already says it all, the page has
// its heading only for screen readers (class vh); a page further in has a visible heading of its own.
const SECTIONS = {
  presets: 'Materials and locations',
  mat: 'Materials and locations',
  thickness: 'Materials and locations',
  moveto: 'Materials and locations',
  files: 'Backup and export',
  load: 'Backup and export',
  news: 'What changed',
  settings: 'App settings',
  statistics: 'Statistics',
  tasks: 'Maintenance checklist',
  sawwidth: 'Saw blade width',
  sizereference: 'Size reference',
  sync: 'Account',
  join: 'Account',
  guests: 'Guests',
  leave: 'Account',
  privacy: 'Privacy',
  invited: 'Invitation',
  ownstocks: 'Invite a person',
  reserved: 'Reserved',
  shop: 'Shopping list',
  buysize: 'Buy more',
  shopfilter: 'Shopping list',
  shopsize: 'Shopping list',
  shopitem: 'Shopping list',
};
function headerHtml(stay) {
  if (state.v === 'home') return isVisitor() ? '' : cartButton() + menuButton();
  const a = state.v.startsWith('a_'),
    f = state.form,
    find = state.flow ? state.flow === 'find' : /^(f_|b_|results)/.test(state.v);
  const t =
    (state.v === 'sync' && !state.sync && 'Sign in') ||
    SECTIONS[state.v] ||
    (state.v === 'p_part'
      ? state.part.id
        ? 'Edit part'
        : 'Add parts'
      : (PROJECT_SCREENS.includes(state.v) && state.flow !== 'supplies') ||
          (state.flow === 'projects' && ['piece', 'used', 'howmany', 'recut', 'rests', 'marks'].includes(state.v))
        ? 'My projects'
        : ['supplies', 'supply', 'u_filter'].includes(state.v)
          ? state.tab === 'paint'
            ? 'My paint'
            : 'My hardware'
          : SUPPLY_STEPS.includes(state.v)
            ? `${state.sup.id ? 'Edit' : 'Add'} ${inPaint(state.sup) ? 'paint' : 'hardware'}`
            : RECEIPT_SCREENS.includes(state.v)
              ? 'Receipts'
              : a
                ? f.left
                  ? 'Add an offcut'
                  : f.id
                    ? 'Edit a piece'
                    : 'Add a piece'
                : state.v === 'label'
                  ? state.label.left
                    ? 'Add an offcut'
                    : 'Add a piece'
                  : state.flow === 'add'
                    ? 'Add a piece'
                    : find
                      ? 'Find a piece'
                      : 'My stock');
  const title = isGuest() ? t.replace(/^My (.)/, (_, x) => x.toUpperCase()) : t;
  const [n, of = 5] = SUPPLY_STEPS.includes(state.v)
    ? supplyStep()
    : [a && (f.left || f.id || f.fix) ? 0 : STEPS[state.v]];
  const nav = (a, t) => (stay ? '' : `<button id="${a}" data-a="${a}"><span class="vh">${t}</span>${icon(a)}</button>`);
  const out = n > 1 ? 'Cancel' : state.v === 'results' ? 'Done' : ''; // only a long flow needs a way out; My stock and the home screen have the menu there
  if (state.v === 'p_part')
    return `${nav('back', 'Back')}<div id="where">${t}</div>${state.part.id ? '' : '<button id="home" data-a="partsdone">Done</button>'}`;
  return `${nav('back', 'Back')}<div id="where">${title}${n ? `<small>Step ${n} of ${of}</small>` : ''}</div>${stay || !out ? (['stock', 'supplies'].includes(state.v) ? `<div class="tools">${(state.v === 'stock' ? state.stock.length + state.uses.length : suppliesIn(state.tab).length) ? searchButton() : ''}${addButton()}${menuButton()}</div>` : '') : `<button id="home" data-a="home">${out}</button>`}`;
}
const screenIsStale = () =>
  (isVisitor() && !VISITOR_SCREENS.includes(state.v)) ||
  (isGuest() && !GUEST_SCREENS.includes(state.v)) ||
  (state.v === 'invited' && !inviteHere()) ||
  (state.v === 'guests' && (!state.sync || state.sync.stop)) ||
  (state.v === 'ownstocks' && (!state.sync?.may || state.sync.stop)) ||
  (state.v === 'leave' && !state.sync) ||
  (state.v === 'privacy' && !privacyIsReady()) ||
  (state.v === 'piece' && !pieceById(state.id)) ||
  (state.v === 'howmany' && !(state.take && pieceById(state.id))) ||
  (state.v === 'used' && !state.used) ||
  (state.v === 'rests' && !state.rests) ||
  (state.v === 'marks' && !state.marks?.list.every(([id]) => pieceById(id))) ||
  (state.v === 'recut' && !linesOf([state.recut?.key]).length) ||
  (state.v === 'reserved' && state.only && !projectById(state.only)) ||
  (state.v === 'label' && !pieceById(state.label?.id)) ||
  (state.v.startsWith('a_') && !state.form) ||
  (state.v === 'a_twin' && !screens.a_twin().h) ||
  (['project', 'p_stock', 'p_mat', 'p_thick', 'p_part', 'check'].includes(state.v) && !currentProject()) ||
  (['p_mat', 'p_thick', 'p_part', 'p_pick', 'buysize', 'shopsize', 'shopitem'].includes(state.v) && !state.part) ||
  (state.v === 'p_name' && !state.np) ||
  (state.v === 'archive' && !archivedProjects().length) ||
  (SUPPLY_STEPS.includes(state.v) && !state.sup) ||
  (['u_which', 'u_new', 'u_mine'].includes(state.v) && !state.scan) ||
  (['u_twin', 'u_more'].includes(state.v) && !supplyById(state.sup.pick)) ||
  (state.v === 'supply' && !supplyById(state.sid)) ||
  (state.v === 'u_filter' && !Object.hasOwn(SUPPLY_FILTERS, state.uq || '')) ||
  (state.v === 'receipt' && !receiptById(state.receipt)) ||
  (state.v === 'load' && !pendingBackup) ||
  (state.v === 'sync' && !SYNC) ||
  (state.v === 'join' && !joining) ||
  (state.v === 'mat' && !materialByName(state.mat)) ||
  (state.v === 'thickness' && !materialByName(state.mat)?.t.includes(state.matT)) ||
  (state.v === 'b_mat' && !state.find.buy) ||
  (state.v === 'b_thick' && !state.find.buy?.m) ||
  (state.v === 'moveto' && !state.locs.includes(state.from)) ||
  !screens[state.v];
