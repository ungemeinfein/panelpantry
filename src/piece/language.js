// The page behind a shared link speaks the language of whoever opens it. It never looks at what the app has saved.
const language = /^de\b/i.test(navigator.language) ? 'de' : 'en';
