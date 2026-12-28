# Cookie banner

A small banner that asks once what cookies may be used for, and loads Google
Analytics 4 (GA4) only after a yes to statistics. A site can add marketing as a
second, separate choice. Neutral by design, with one main colour per
site. One file, no dependencies, no build step, Dutch and English.

## How it works

1. The server sends the same HTML to everyone, with the banner `hidden`.
2. The script reads the cookie `cookie_consent`. Without a valid choice it shows
   the banner. Nothing from Google has loaded yet.
3. **Accept** saves the choice, tells Google that `analytics_storage` is granted
   and loads GA4. Advertising storage always stays denied.
4. **Decline** saves the choice. GA4 is not loaded.
5. A button in the footer opens the banner again. Declining then stops GA4 and
   removes its `_ga` cookies.
6. After 180 days, or when the site raises `version`, the banner asks again.

`cookie_consent` holds the version, an answer for each purpose and the date, for
example `1.statistics:granted.2026-12-28`. It exists only in the visitor's
browser: there is no log on a server. The banner is the only code that reads or
writes it.

## Which choices to offer

The law wants a yes or no **for each purpose**, so offer exactly the purposes the
site uses:

| The site uses                                  | Set                               | The visitor sees                                  |
| ---------------------------------------------- | --------------------------------- | ------------------------------------------------- |
| only cookies that need no consent              | no banner                         | nothing                                           |
| statistics, such as GA4                        | nothing, this is the default      | one question, with decline and accept             |
| statistics and marketing, such as a Meta pixel | `purposes="statistics marketing"` | a box for each, plus decline all, accept all and save |
| only marketing                                 | `purposes="marketing"`            | one question, with decline and accept             |

- Do not offer a purpose the site does not use.
- The boxes are never ticked in advance.
- Add a purpose later and everyone gets the question again by itself.
- With marketing, write its text yourself and name the companies: see
  [Other words](#other-words). Then start the service: see
  [Add another service](#add-another-service).
- Another name than these two stops the banner with an error in the console.

## Add it to a site

1. **Install it.** The repository is private, so every place that runs `npm ci`
   (developer, CI, server) needs git, SSH and a key that can read it. Use a
   read-only deploy key for CI and the server.

   ```sh
   npm install github:LuremoDigital/Cookie
   ```

   Without npm: copy `cookie-banner.js` and load it with
   `<script type="module" src="/cookie-banner.js"></script>`.

2. **Load it** in the site's browser script. It cannot run on a server.

   ```js
   import 'cookie-banner';
   ```

3. **Put the element on every page**, before the navigation, so the keyboard
   reaches it first. Keep `hidden`. Keep it outside any part of the page that
   Vue or React renders, because a new render can put `hidden` back.

   ```html
   <cookie-banner
       hidden
       color="var(--brand)"
       ga4="G-XXXXXXX"
       privacy-url="/privacy/"
   ></cookie-banner>
   ```

4. **Put the button in the footer** of every page with the banner, error pages
   included. A visitor has to be able to change the choice.

   ```html
   <button type="button" data-cookie-banner-open>Cookie settings</button>
   ```

5. **Allow Google in the Content-Security-Policy**, if the site has one:

   | Directive     | Origins                                                                                                |
   | ------------- | ------------------------------------------------------------------------------------------------------ |
   | `script-src`  | `https://www.googletagmanager.com`                                                                     |
   | `connect-src` | `https://*.google-analytics.com`, `https://*.analytics.google.com`, `https://www.googletagmanager.com` |
   | `img-src`     | `https://*.google-analytics.com`, `https://www.googletagmanager.com`                                   |

   The banner itself needs no `unsafe-inline`.

6. **Write it in the privacy statement**, in every language of the site, and
   publish that page before GA4 goes on. It needs:

   - the choice: kept for 180 days in the visitor's own browser;
   - each service: what it measures, its cookies and how long they stay. For GA4
     `_ga` and `_ga_<id>`, two years by default;
   - who receives the data, and the basis for sending it outside the EU;
   - how long the service keeps the data;
   - where the button is, and the right to complain to the regulator.

   In GA4 itself, accept Google's data processing terms, choose the shortest
   retention that works, and leave Google signals off.

7. **[Check it](#check-it).**

Remove any other GA4 tag from the site, including one in a tag manager. It would
load without asking.

### Attributes

The banner reads them once, when it appears on the page.

| Attribute     | What it does                                                         |
| ------------- | -------------------------------------------------------------------- |
| `color`       | Main colour of the border and the accept button; `var(--brand)` works too |
| `ga4`         | GA4 measurement ID. Without it the banner only reports the choice    |
| `privacy-url` | Link to the privacy statement. Leave it out only while testing       |
| `purposes`    | `statistics` by default; see [Which choices to offer](#which-choices-to-offer) |
| `version`     | `1` by default. Raise it to ask every visitor again                  |

The decline button is always dark with white text, so it stands out at least as
much. The text on the accept button turns black or white, whichever reads best
on the main colour. With a dark main colour the two look alike.
The font is the site's own. The language follows the nearest `lang`: Dutch for
`nl`, English for everything else.

The banner has `z-index: 1000`. If it covers an open mobile menu, give
`cookie-banner` a lower `z-index` in the site's own CSS.

### Other words

Every text below can change. Leave out what you do not change.

```html
<cookie-banner hidden color="#1d4ed8" purposes="statistics marketing">
    <span slot="title">What may we use cookies for?</span>
    <span slot="statistics">Google processes personal data with cookies, so we can see how this site is used.</span>
    <span slot="marketing">Meta processes personal data with cookies, so you see our ads on Facebook and Instagram.</span>
    <span slot="decline">Decline all</span>
    <span slot="accept">Accept all</span>
    <span slot="save">Save choice</span>
</cookie-banner>
```

- The text of a purpose has to say that personal data is processed, by whom and
  what for. The default for marketing says "other companies": replace it by their
  names.
- The buttons have to say plainly what they do, like "No" and "Yes" under a
  question: the Dutch regulator advises against vague words such as "OK" or "Got
  it".

## Send a GA4 event

```js
document.querySelector('cookie-banner')?.track('generate_lead');
```

Never call `gtag` yourself. `track` drops the event without consent, and also
until GA4 has loaded; it keeps nothing for later. Never send what a visitor
typed. The `?.` is for a site that leaves the banner out without a measurement
ID.

## Add another service

First decide whether it needs consent:

| It stores or reads something in the browser for… | Consent                                       |
| ------------------------------------------------- | --------------------------------------------- |
| something the visitor asked for: login, form security, this choice | No. Name it in the privacy statement |
| statistics                                        | Yes, through this banner                      |
| marketing, or following visitors over sites       | Yes, as `marketing`                           |

Ask the owner of the site when you are not sure. For a service that needs it:

1. Offer its purpose: see [Which choices to offer](#which-choices-to-offer).
2. Start and stop it with the choice. Call it once yourself as well: the event for
   an earlier choice has already passed when this code runs.

   ```js
   import 'cookie-banner';

   const banner = document.querySelector('cookie-banner');
   let started = false;

   const follow = () => {
       if (banner.allows('marketing')) {
           if (!started) {
               started = true;
               // Load the service.
           }
       } else if (started) {
           // Remove the cookies it stored, then reload the page: a script that
           // has loaded keeps running.
           location.reload();
       }
   };

   banner.addEventListener('cookie-consent', follow);
   follow();
   ```

   `allows` takes `statistics` or `marketing`. It is `false` without a choice. The
   event comes after every change and carries no answers. The banner removes only
   the cookies of GA4.

3. Name the service in the text of its purpose and in the privacy statement.
4. Is the purpose not new, but the service is? Raise `version`, so everyone gets
   the question again. An earlier yes was not for this service.
5. Allow its origins in the Content-Security-Policy.

## Never

- Load a service that needs consent before the choice, or from the server.
- Change the HTML on the server because of the cookie. Pages can be cached for
  everyone.
- Read or write `cookie_consent` in the site's own code.
- Make declining harder than accepting: no extra step, no quieter button.
- Block the page until the visitor chooses.

## Check it

In a private window, with the network panel open:

1. The banner shows, and there is no request to a Google domain.
2. Decline: the banner goes, stays away after a reload, and still no request.
3. Open it from the footer and accept: `gtag/js` loads and `_ga` cookies appear.
4. Open it again and decline: the `_ga` cookies are gone.
   With marketing: accept only that one, and see that GA4 does not load. Then the
   other way round.
5. Try it at phone width, with the mobile menu open, and in every language.

In a browser test for something else, skip the banner by setting the cookie
`cookie_consent=1.statistics:denied.2026-01-01`, with the site's own `version` in
front. With both purposes: `1.statistics:denied+marketing:denied.2026-01-01`.
Playwright and axe look inside the banner by themselves.

TypeScript needs to know the element once:

```ts
interface HTMLElementTagNameMap {
    'cookie-banner': HTMLElement & {
        allows: (purpose: 'statistics' | 'marketing') => boolean;
        track: (name: string, parameters?: Record<string, string>) => void;
    };
}
```

## The rules behind it

Checked in December 2026 for the Netherlands and the EU. This is not legal
advice.

| Rule                                                                          | Banner                                | Left to the site                                |
| ----------------------------------------------------------------------------- | ------------------------------------- | ----------------------------------------------- |
| No cookie that needs consent before a yes ([Telecommunicatiewet 11.7a][tw])   | GA4 loads only after a yes            | No other tag that loads by itself               |
| A yes or no for each purpose, with nothing ticked in advance ([AP][ap], [Court of Justice][planet49]) | The `purposes` attribute | Offer every purpose the site uses |
| Declining is as easy as accepting ([AP][ap], [EDPB][edpb])                    | Two filled buttons of one size, side by side |                                                 |
| The banner itself says that personal data is processed, by whom and what for ([AP][ap]) | The text of each purpose    | The same, in its own words                      |
| It says how to withdraw, and that takes about as little effort ([AP][ap], [GDPR 7(3)][gdpr7]) | The `choice` text; GA4 stops at once | The button on every page        |
| Tell how long cookies stay and who can reach them ([Court of Justice][planet49]) | Links the privacy statement        | The privacy statement                           |
| Be able to show that a visitor agreed ([GDPR 7(1)][gdpr7])                    | Version and date in the cookie, texts in git | See below                                |
| Ask again after a while                                                       | 180 days; no Dutch period exists, the French regulator calls [six months][cnil] good practice | |

- **Proof is the weak spot.** The record exists only in the visitor's browser.
  No rule prescribes a log on the server, and a log would store more personal
  data, but a regulator can ask for more than this. Keep the git history of the
  texts.
- The EU is working on new cookie rules (the Digital Omnibus). In October 2026
  they were not law yet. Check again before you rely on them.

[tw]: https://zoek.officielebekendmakingen.nl/stb-2015-100.html
[ap]: https://www.autoriteitpersoonsgegevens.nl/themas/internet-slimme-apparaten/cookies/heldere-cookiebanners
[edpb]: https://www.edpb.europa.eu/system/files/2023-01/edpb_20230118_report_cookie_banner_taskforce_en.pdf
[gdpr7]: https://gdpr-info.eu/art-7-gdpr/
[planet49]: https://curia.europa.eu/jcms/upload/docs/application/pdf/2019-10/cp190125en.pdf
[cnil]: https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies/FAQ

## Limits

- Two purposes: statistics and marketing. Settings a visitor asked for, such as a
  language, need no consent.
- `marketing` does not tell Google. The banner always keeps Google's advertising
  storage denied, so Google Ads needs a change to the banner first.
- Nothing scans the site for cookies.
- It is not certified by Google, which requires that for personalised ads through
  AdSense, Ad Manager or AdMob.
- Browsers from 2024 on (Baseline 2024).
