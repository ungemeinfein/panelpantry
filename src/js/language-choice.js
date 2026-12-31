// Which language this device shows: chosen in App settings and kept beside the state, as it is needed before that is read. It stays on
// this device, so two people with one stock can each have their own. The page loads anew after a change, see settings.js.
const LANGUAGE_KEY = STORAGE_KEY + '-language';
// a new device follows the phone; one that was in use before there was a choice stays in English
const language = (() => {
  const phone = /^de\b/i.test(navigator.language) ? 'de' : 'en';
  try {
    const picked = localStorage.getItem(LANGUAGE_KEY);
    if (picked && ['en', 'de'].includes(picked)) return picked;
    const first = localStorage.getItem(STORAGE_KEY) ? 'en' : phone;
    localStorage.setItem(LANGUAGE_KEY, first);
    return first;
  } catch {
    return phone;
  }
})();
