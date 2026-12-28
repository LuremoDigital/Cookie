# Cookie banner

A small banner that asks once whether statistics may run, and loads Google
Analytics 4 only after a yes. Neutral by design, with one main colour per site.
One file, no dependencies, no build step, Dutch and English.

## Use it

```sh
npm install github:LuremoDigital/cookie-banner
```

```js
import 'cookie-banner';
```

Or copy `cookie-banner.js` and load it with
`<script type="module" src="/cookie-banner.js"></script>`.

Put the element before the navigation, so the keyboard reaches it first, and a
button in the footer that opens it again:

```html
<cookie-banner
    hidden
    color="#1d4ed8"
    ga4="G-XXXXXXX"
    privacy-url="/privacy/"
></cookie-banner>

<button type="button" data-cookie-banner-open>Cookie settings</button>
```

Keep `hidden`: the script shows the banner only to a visitor without a choice.
The HTML is the same for everyone, so a page cache is safe.

| Attribute     | What it does                                                          |
| ------------- | --------------------------------------------------------------------- |
| `color`       | Main colour of the border and both buttons; `var(--brand)` works too   |
| `ga4`         | GA4 measurement ID. Without it the banner only reports the choice      |
| `privacy-url` | Link to the privacy statement; without it there is no link             |
| `version`     | `1` by default. Raise it to ask every visitor again                    |

The button text turns black or white, whichever reads best on the main colour.
The font is the site's own. The language follows `lang` on the page: Dutch for
`nl`, English for everything else.

Another text:

```html
<cookie-banner hidden color="#1d4ed8">
    <span slot="title">May we count your visit?</span>
    <span slot="purpose">Example Stats cookies show us how this site is used.</span>
</cookie-banner>
```

## In script

```js
const banner = document.querySelector('cookie-banner');

// A GA4 event. Dropped without consent.
banner.track('generate_lead');

// true, false, or null without a choice.
banner.granted;

// For anything other than GA4: on page load after an earlier yes, and on every
// change. Listen before the banner's script runs.
document.addEventListener('cookie-consent', ({ detail }) => {
    if (detail.granted) {
        // Start it.
    }
});
```

## What it stores

The cookie `cookie_consent` holds the version, the answer and the date, for 180
days, in the visitor's browser only. Withdrawing stops GA4 and removes its `_ga`
cookies; what another service stored is up to the site. Name the cookie, its
period and the services in the site's privacy statement.

## Limits

- One question for one purpose: statistics. A site that also places marketing
  cookies needs a separate choice for those, which this banner does not have.
- Nothing scans the site for cookies. Raise `version` when a service is added.
- It is not certified by Google, which requires that for personalised ads through
  AdSense, Ad Manager or AdMob.
- Browsers from 2024 on (Baseline 2024).
- With a Content-Security-Policy, allow `https://www.googletagmanager.com` in
  `script-src`, and `https://*.google-analytics.com`,
  `https://*.analytics.google.com` and `https://www.googletagmanager.com` in
  `connect-src` and `img-src`. The banner itself needs no `unsafe-inline`.

## Work on it

`npm run demo` serves <http://localhost:8090/demo.html>, with a colour picker.
`npm test` runs the tests in Chromium, Firefox and WebKit; run
`npx playwright install` once first.
