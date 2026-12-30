// The maintenance checklist, from the main menu: what gets forgotten in the workshop. A tick counts for the day it was
// made, so every day starts with a fresh list, and when it was last done stays. Nothing is ever due and nothing reminds.
//
//   state.tasks  id, text, done 1 = ticked on the day of last, last = when it was ticked last, in ms, was = the last time before that day,
//                for a tick by mistake, s = the made-up time that came with the samples; a real tick takes its place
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
// Made-up times for the ready-made ones, in days ago, to show what the list looks like after a year. One is left at "Not done yet".
const SAMPLE_DAYS = { compressor: 24, blades: 95, extractor: 4, filters: 160, chisels: 65, safety: 400 };
const isSampleTime = (x) => !!x.s && x.last === x.s;
function addSampleTimes() {
  for (const x of state.tasks) if (SAMPLE_DAYS[x.id] && !x.last) x.last = x.s = Date.now() - SAMPLE_DAYS[x.id] * 864e5;
}
function removeSampleTimes() {
  for (const x of state.tasks) {
    if (isSampleTime(x)) x.last = 0;
    if (x.was === x.s) x.was = 0;
    delete x.s;
  }
}
const isToday = (ms) => new Date(ms).toDateString() === new Date().toDateString();
const isTicked = (x) => !!x.done && isToday(x.last);
const doneTasks = () => state.tasks.filter(isTicked).length;
const tasksText = () => `${doneTasks()} of ${state.tasks.length} done`;
const lastDoneText = (ms) => (!ms ? 'Not done yet' : isToday(ms) ? 'Done today' : `Last done ${timeAgo(ms)}`);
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
        ...(x?.s && { s: time(x.s) }),
      }))
      .filter((x) => x.text && /^[a-z0-9]{1,30}$/.test(x.id) && !seen.has(x.id) && seen.add(x.id)),
  };
};

let removingTasks = 0; // the list shows Remove instead of the ticks
const taskRow = (x) =>
  listItem({
    name: 1,
    title: esc(x.text),
    facts: [lastDoneText(x.last)],
    ...(removingTasks
      ? { side: actionButton('droptask', x.id, 'Remove', 'quiet') }
      : { id: `task-${x.id}`, tick: { a: 'ticktask', v: x.id, on: isTicked(x) } }),
  });

Object.assign(screens, {
  tasks() {
    if (shownScreen !== 'tasks' || !state.tasks.length) removingTasks = 0;
    return {
      h: `<h1 class="vh">Maintenance checklist</h1>${oneByOneField('task.text', 'addtask')}${
        state.tasks.length
          ? `<section class="field others"><div class="grouphead"><h2>${tasksText()}</h2>${actionButton('edittasks', '', removingTasks ? 'Done' : 'Remove items', 'link')}</div><ul class="rows">${state.tasks.map(taskRow).join('')}</ul></section>`
          : ''
      }`,
    };
  },
});
Object.assign(actions, {
  ticktask(d) {
    const x = state.tasks.find((x) => x.id === d.v);
    dropUndo();
    if (isTicked(x)) Object.assign(x, { done: 0, last: x.was });
    else Object.assign(x, { done: 1, was: isToday(x.last) ? x.was : x.last, last: Date.now() });
    render();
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
