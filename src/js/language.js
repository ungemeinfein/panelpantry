// The languages of the app. English stands in the code itself, right where it is shown, and is at the same time the name under which
// the other languages are looked up, see de.js:
//
//   tr('Save')                        a fixed text
//   tr`Cut ${n} here`                 a text with values in it, in de.js under 'Cut {0} here'. A translation may put them in another order
//   trN(n, '1 piece', '{0} pieces')   one or several; {0} is the number
//
// Always whole sentences, never put together from parts: other languages have another order. Where one English word needs two
// translations, a bar and a hint tell them apart: tr('Open|buckets') is shown as "Open". What is not translated yet shows in English,
// and the tests name it. What a person typed is never translated.
//
// `language` itself comes from language-choice.js, and on the page behind a shared link from src/piece/language.js.
const LANGUAGES = { en: 'English', de: 'Deutsch' };
const LOCALES = { en: 'en-GB', de: 'de-DE' };
const LOCALE = LOCALES[language];
const TEXTS = { de: DE }[language] || {};
document.documentElement.lang = language;

const fillIn = (key, values) =>
  (Object.hasOwn(TEXTS, key) ? TEXTS[key] : key.replace(/\|\w+$/, '')).replace(/\{(\d)\}/g, (_, i) => values[i]);
const tr = (text, ...values) =>
  fillIn(typeof text === 'string' ? text : text.reduce((all, part, i) => `${all}{${i - 1}}${part}`), values);
const trN = (n, one, many) => fillIn(n === 1 ? one : many, [decimal(n)]);
// 6.5 or 6,5
const decimal = (n) => (language === 'de' ? String(n).replace('.', ',') : String(n));
// a word from the start of a line in the middle of one: German keeps its capitals
const midSentence = (word) => (language === 'de' ? word : word.toLowerCase());
