# Cookie banner

One custom element, `cookie-banner.js`, used by several sites. `README.md`
explains how it works and how to add it to a site; correct it in the same change
that makes it untrue.

- No dependencies and no build step. Browser target: Baseline 2024.
- Keep it neutral. A site passes one colour and its own words, no other styling.
- Texts in Dutch and English.
- The decline button never stands out less than the accept button: same size,
  same place, solid colour, readable text. Regulators object to anything less.
- Nothing from Google loads before a yes to statistics. No box is ticked in
  advance.
- A change to the name or format of the cookie asks every visitor of every site
  again.
- `npm test` runs Chromium, Firefox and WebKit; run `npx playwright install` once
  first. `npm run demo` serves <http://localhost:8090/demo.html>, with a colour
  picker.
- Sites pin a commit. They get a change only after `npm update cookie-banner`
  there.
