// The maintenance checklist, from the main menu: what gets forgotten in the workshop. Ticked off on a maintenance day, then
// unticked in one go for the next one. No dates to keep to and no reminders.
//
//   state.tasks  id, text, done 1 = ticked, last = when it was ticked last, in ms, was = the time before that, for a tick by mistake
//   state.task   the one being typed in
//
// Ids are the same on every device for the ready-made ones and random for his own, so that lists can be brought together later.

const STARTER_TASKS = {
  compressor: 'Bleed the compressor',
  blades: 'Change the saw blades',
  extractor: 'Empty the dust extractor',
  filters: 'Clean the extractor filters',
  chisels: 'Sharpen chisels and plane blades',
  tables: 'Clean and wax the machine tables',
  safety: 'Check first aid kit and fire extinguisher',
};
const starterTasks = () => Object.entries(STARTER_TASKS).map(([id, text]) => ({ id, text, done: 0, last: 0, was: 0 }));
const doneTasks = () => state.tasks.filter((x) => x.done).length;
const tasksText = () => `${doneTasks()} of ${state.tasks.length} done`;
const lastDoneText = (ms) => {
  const day = (d) => new Date(d).toDateString(),
    now = new Date();
  if (day(ms) === day(now)) return 'Done today';
  return `Last done ${new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`;
};
// from a backup file; older ones have no checklist, then the one on the phone stays
const readTasks = (list) => {
  if (!Array.isArray(list)) return {};
  const time = (x) => Math.min(toNumber(x), 8e15),
    seen = new Set();
  return {
    tasks: list
      .map((x) => ({
        id: String(x?.id),
        text: String(x?.text || '')
          .trim()
          .slice(0, 100),
        done: x?.done ? 1 : 0,
        last: time(x?.last),
        was: time(x?.was),
      }))
      .filter((x) => x.text && /^[a-z0-9]{1,30}$/.test(x.id) && !seen.has(x.id) && seen.add(x.id)),
  };
};

let removingTasks = 0; // the list shows Remove instead of the ticks
const taskRow = (x) => {
  const text = `<span><b class="name">${esc(x.text)}</b>${x.last ? `<small>${lastDoneText(x.last)}</small>` : ''}</span>`;
  return removingTasks
    ? `<li><div class="piece plain">${text}${actionButton('droptask', x.id, 'Remove', 'quiet')}</div></li>`
    : `<li><button class="piece plain task" id="task-${x.id}" data-a="ticktask" data-v="${x.id}" role="checkbox" aria-checked="${!!x.done}"><i class="tickbox">${x.done ? icon('tick') : ''}</i>${text}</button></li>`;
};

Object.assign(screens, {
  tasks() {
    if (shownScreen !== 'tasks' || !state.tasks.length) removingTasks = 0;
    return {
      h: `<h1>Maintenance checklist</h1>${oneByOneField('task.text', 'addtask')}${
        state.tasks.length
          ? `<section class="field others"><div class="grouphead"><h2>${tasksText()}</h2>${actionButton('edittasks', '', removingTasks ? 'Done' : 'Remove items', 'link')}</div><ul class="rows">${state.tasks.map(taskRow).join('')}</ul></section>`
          : ''
      }`,
      b:
        doneTasks() && !removingTasks ? '<button class="quiet" id="next" data-a="unticktasks">Untick all</button>' : '',
    };
  },
});
Object.assign(actions, {
  ticktask(d) {
    const x = state.tasks.find((x) => x.id === d.v);
    dropUndo();
    if (x.done) Object.assign(x, { done: 0, last: x.was });
    else Object.assign(x, { done: 1, was: x.last, last: Date.now() });
    render();
  },
  unticktasks() {
    rememberUndo('All unticked.');
    for (const x of state.tasks) x.done = 0;
    render();
    $('view').scrollTop = 0;
  },
  addtask() {
    const id = 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    addOneByOne('task', state.tasks, (text) => state.tasks.unshift({ id, text, done: 0, last: 0, was: 0 }));
  },
  edittasks() {
    removingTasks = !removingTasks;
    render();
  },
  droptask(d) {
    const x = state.tasks.find((x) => x.id === d.v);
    rememberUndo(`Removed: ${x.text}.`);
    state.tasks = state.tasks.filter((y) => y !== x);
    render();
  },
});
