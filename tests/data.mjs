// Something to work with in the tests: a workshop with 15 entries of wood, four projects, hardware and paint. It is what the app itself
// brought along up to 0.78, as saved on a phone, marks included; see src/js/samples.js.
import { readFileSync } from 'node:fs';

const saved = readFileSync(new URL('samples-0.78.json', import.meta.url), 'utf8');
// a phone that still has the samples
export const oldPhone = () => JSON.parse(saved);
// the same things as somebody's own, already in a backup
export function workshop() {
  const { stock, projects, supplies, pics, picNo, lastNo } = oldPhone();
  for (const x of [...stock, ...projects, ...supplies]) delete x.s;
  return { stock, projects, supplies, pics, picNo, lastNo, backedAt: Date.now() };
}
