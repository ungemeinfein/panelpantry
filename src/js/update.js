// A new version starts by itself. It is looked for whenever the app comes back into view,
// and never swapped in while someone is typing or looking at a photo full screen.
if ('serviceWorker' in navigator) {
  const worker = navigator.serviceWorker;
  let due = false;
  const swap = () => {
    if (due && !document.activeElement?.matches('input,textarea') && !document.querySelector('dialog[open]'))
      location.reload();
  };
  worker.addEventListener('controllerchange', async () => {
    const all = (await caches.keys()).filter((n) => n.startsWith('sheet-stock-'));
    if (all.length && all.at(-1) !== 'sheet-stock-__VERSION__') {
      due = true;
      swap();
    }
  });
  worker.register('sw.js').then((r) =>
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      swap();
      r.update().catch(() => {});
    }),
  );
}
navigator.storage?.persist?.(); // asks the browser not to clear the stock when space gets tight
