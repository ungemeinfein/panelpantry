// What is stored about people, where and for how long, in the words of whoever runs this. It has to match what the code does: a change to
// what is sent, to whom, or how long it stays belongs in here too, with a new date.

// Who runs the app and can be written to. Public, so nothing goes in here that its owner hasn't chosen to publish.
// As long as it is empty, the page isn't offered anywhere.
const OPERATOR = { name: '', email: '' };
const PRIVACY_DATE = '31 December 2026';
const privacyIsReady = () => !!(SYNC && OPERATOR.name && OPERATOR.email);
const privacyLink = () => (privacyIsReady() ? actionButton('page', 'privacy', 'Privacy', 'link') : '');
const privacyCard = () => (privacyIsReady() ? setCard(linkRow('privacy', 'Privacy'), 'About') : '');

const privacyPart = (title, ...parts) =>
  `<section class="field"><h2>${title}</h2>${parts
    .map((x) => (Array.isArray(x) ? `<ul class="plain">${x.map((t) => `<li>${t}</li>`).join('')}</ul>` : `<p>${x}</p>`))
    .join('')}</section>`;
screens.privacy = () => {
  const mail = `<a href="mailto:${esc(OPERATOR.email)}">${esc(OPERATOR.email)}</a>`;
  return {
    h: `<h1 class="vh">Privacy</h1><div class="privacy">${[
      privacyPart('In short', [
        'Without an account, what you enter stays on your device.',
        'With an account, it is also stored on a server, so that all your devices have it.',
        'No advertising, no tracking, no cookies. Nothing is sold.',
        'You can delete your account and everything in it yourself, at any time.',
      ]),
      privacyPart(
        'Who is responsible',
        `${esc(OPERATOR.name)}, ${mail}. Write there with any question about your data.`,
      ),
      privacyPart(
        'While the app is being tested',
        'Please use made-up names for clients, and leave out receipts that show other people’s details.',
      ),
      privacyPart(
        'On your device',
        'Stock, projects, pictures, receipts, settings and your sign-in are kept in the browser’s storage, because the app needs them to work, also without a connection. Signing out removes what belongs to the account. Deleting the website’s data in the browser removes everything.',
      ),
      privacyPart('With an account', 'These are stored on the server:', [
        'Your email address, a password that nobody can read, a user number, and when you signed up and last signed in',
        'What you enter: stock, projects with clients and notes, hardware and paint, pictures, lists, the maintenance checklist, statistics and receipts',
        'When something was last changed, and by which account',
        'If you invite somebody: the invitation, with the email address if you entered one',
        'If you are a guest: your name, your email address, and whose stock you may look at',
      ]),
      privacyPart('Who can see it', [
        'Your stock: you, and anybody who works on the same stock with you',
        'Your receipts: only your account',
        'Your guests: wood, hardware and paint with sizes, numbers and pictures, but no projects, clients, notes, prices, locations or receipts',
        'If you are a guest: the owner of that stock sees your name and email address',
        'If you were invited to a stock of your own: whoever invited you sees your email address',
        `${esc(OPERATOR.name)} runs the server and could technically see everything stored there except passwords, but only looks if it is needed to fix a problem or if you ask for it`,
      ]),
      privacyPart(
        'Companies that are involved',
        [
          '<b>Google (Firebase)</b> stores the accounts and everything in them on behalf of the app. The contents are in Frankfurt, Germany. Signing in runs in the USA, where Google also notes the IP address and the type of browser, and keeps IP addresses for a few weeks. Emails for a new password or to confirm an address come from there too.',
          '<b>GitHub</b> delivers the app itself and notes the IP address of everybody who opens it, for security. GitHub belongs to Microsoft and is in the USA.',
          '<b>The maker of your browser</b>, usually Google or Apple, may receive the sound when you tap the microphone, and turns it into text. The app only gets the text and never keeps the sound.',
          '<b>Open Food Facts</b>, a non-profit in France, is asked for the name of a product when you scan a barcode the app doesn’t know. It receives the number and your IP address. The camera picture stays on your device.',
        ],
        'Google and GitHub take part in the EU-U.S. Data Privacy Framework, which the EU accepts as sufficient protection for data in the USA.',
      ),
      privacyPart(
        'Links to a piece',
        'When you share a piece, its details are in the link itself and are not stored anywhere else. Whoever has the link can read them.',
      ),
      privacyPart('How long it is kept', [
        'What is in your account stays until you delete it. There is no automatic end.',
        'Something you delete in the app is emptied on the server as soon as your device has a connection, a picture about a day later. A note without contents stays, so that your other devices delete it too.',
        'When you delete your account, everything in it is erased right away. Google can take up to 180 days until it is gone from its backups.',
      ]),
      privacyPart(
        'Why this is allowed',
        'Your data is used to give you the app you asked for (GDPR, Article 6(1)(b)). Delivering the app and keeping it secure is a legitimate interest (Article 6(1)(f)). You don’t have to enter anything, but an account needs an email address. No decisions are made about you automatically.',
      ),
      privacyPart(
        'Your rights',
        'You can ask what is stored about you, and have it corrected, deleted, restricted or handed over to you. You can object to its use.',
        'Most of it you can do yourself: “Backup and export” in App settings gives you your data as a file, and “Delete my account” is on the page of your account.',
        `For everything else, write to ${mail}. You can also complain to a data protection authority, for example the one where you live.`,
      ),
    ].join('')}<p class="soft">Last changed on ${PRIVACY_DATE}</p></div>`,
  };
};
