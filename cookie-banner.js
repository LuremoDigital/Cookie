/*
 * <cookie-banner>: asks once what cookies may be used for, and loads Google
 * Analytics only after a yes to statistics. See README.md for the attributes.
 */

const cookieName = 'cookie_consent';
const maxAge = 180 * 24 * 60 * 60;

// Each purpose says who processes personal data and what for, and `choice` says
// where to change it: the Dutch regulator wants both in the banner itself.
const texts = {
    nl: {
        label: 'Cookie-instellingen',
        title: 'Waarvoor mogen we cookies gebruiken?',
        choice: 'Zonder werkt alles ook. Je keuze wijzig je onderaan elke pagina.',
        privacy: 'Privacyverklaring',
        decline: 'Weigeren',
        accept: 'Accepteren',
        declineAll: 'Alles weigeren',
        acceptAll: 'Alles accepteren',
        save: 'Keuze opslaan',
        purposes: {
            statistics: {
                name: 'Statistieken',
                title: 'Mogen we je bezoek meetellen?',
                text: 'Google verwerkt met cookies persoonsgegevens, zodat we zien hoe deze site wordt gebruikt.',
            },
            marketing: {
                name: 'Marketing',
                title: 'Mogen we je passende advertenties laten zien?',
                text: 'Andere bedrijven verwerken met cookies persoonsgegevens, zodat je advertenties ziet die bij je passen.',
            },
        },
    },
    en: {
        label: 'Cookie settings',
        title: 'What may we use cookies for?',
        choice: 'Everything works without them too. You can change your choice at the bottom of every page.',
        privacy: 'Privacy statement',
        decline: 'Decline',
        accept: 'Accept',
        declineAll: 'Decline all',
        acceptAll: 'Accept all',
        save: 'Save choice',
        purposes: {
            statistics: {
                name: 'Statistics',
                title: 'May we count your visit?',
                text: 'Google processes personal data with cookies, so we can see how this site is used.',
            },
            marketing: {
                name: 'Marketing',
                title: 'May we show you relevant ads?',
                text: 'Other companies process personal data with cookies, so you see ads that suit you.',
            },
        },
    },
};

const createTemplate = (html) => {
    const template = document.createElement('template');
    template.innerHTML = html;
    return template.content;
};

// Short paragraphs: one long one can become the largest text on a phone, and
// then the page counts as loaded only once the banner shows.
// Refusing has to be as easy as accepting: both buttons are filled, equally large
// and side by side. Only their colour differs.
const template = createTemplate(`
    <section tabindex="-1">
        <div>
            <p class="title" id="title"><slot name="title"></slot></p>
            <div id="purposes"></div>
            <p><span id="choice"></span> <a></a></p>
        </div>
        <div class="buttons">
            <button type="button"><slot name="decline"></slot></button>
            <button type="button"><slot name="accept"></slot></button>
            <button type="button"><slot name="save"></slot></button>
        </div>
    </section>
`);

// Never ticked in advance: that is no valid consent.
const purposeTemplate = createTemplate(`
    <label><input type="checkbox"> <span></span></label>
    <p><slot></slot></p>
`);

const styles = new CSSStyleSheet();
styles.replaceSync(`
    :host {
        all: initial;
        position: fixed;
        inset: auto 0.5rem 0.5rem;
        z-index: 1000;
        display: block;
        max-width: 60rem;
        /* Many sites reset every margin to 0, which would win from here. */
        margin-inline: auto !important;
        color-scheme: light;
        font: 400 0.9375rem/1.45 system-ui, sans-serif;
        font-family: inherit;
        color: #333;
        --main: var(--cookie-banner-color, #222);
        /* Black or white, whichever has the most contrast with the main colour. */
        --on-main: color(from var(--main) xyz-d65
            clamp(0, (0.179 - y) * 100000, 0.9505)
            clamp(0, (0.179 - y) * 100000, 1)
            clamp(0, (0.179 - y) * 100000, 1.089));
    }
    :host([hidden]) { display: none; }
    section {
        display: grid;
        gap: 1rem;
        box-sizing: border-box;
        /* Scrolls on a very low screen, or when zoomed in. */
        max-height: calc(100dvh - 1rem);
        overflow: auto;
        padding: 1rem;
        border: 2px solid var(--main);
        border-radius: 0.75rem;
        background: #fff;
        box-shadow: 0 0.5rem 2rem rgb(0 0 0 / 20%);
    }
    p { margin: 0; }
    .title { margin-bottom: 0.25rem; font-weight: 600; color: #111; }
    label { display: flex; align-items: center; gap: 0.5rem; min-height: 1.75rem; font-weight: 600; color: #111; }
    input { flex: none; width: 1.25rem; height: 1.25rem; margin: 0; accent-color: #222; }
    label + p { margin-bottom: 0.5rem; }
    a { color: inherit; text-underline-offset: 0.2em; }
    .buttons { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; }
    button {
        min-height: 2.75rem;
        padding: 0.5rem 1.25rem;
        /* Darker, so a very light main colour still shows an edge on white. */
        border: 1px solid color-mix(in srgb, var(--main), #000 30%);
        border-radius: 0.5rem;
        background: var(--main);
        color: var(--on-main);
        font: inherit;
        font-weight: 600;
        cursor: pointer;
    }
    /* Decline: solid and dark, so it never stands out less than the other. */
    button:first-child { border-color: #000; background: #222; color: #fff; }
    /* Save, under the other two. */
    button:nth-child(3) { grid-column: 1 / -1; border-color: #222; background: #fff; color: #111; }
    button:hover { text-decoration: underline; text-underline-offset: 0.2em; }
    :focus-visible { outline: 2px solid #111; outline-offset: 2px; }
    @media (min-width: 48rem) {
        :host { bottom: 1rem; }
        section { grid-template-columns: 1fr auto; align-items: center; gap: 2rem; padding: 1rem 1.5rem; }
    }
    @media print { :host { display: none; } }
`);

// Room for the open banner, so it never covers the end of the page or the
// element that just took focus.
const pageStyles = new CSSStyleSheet();
pageStyles.replaceSync(`
    html:has(cookie-banner:not([hidden])) {
        scroll-padding-bottom: var(--cookie-banner-height);
    }
    html:has(cookie-banner:not([hidden])) body {
        padding-bottom: var(--cookie-banner-height);
    }
`);

const gtag = function () {
    window.dataLayer ??= [];
    // gtag.js reads the array-like arguments object, not an Array.
    window.dataLayer.push(arguments);
};

// Google sets its cookies on the widest domain the browser accepts, and only
// the same domain removes them again.
const removeAnalyticsCookies = () => {
    const labels = location.hostname.split('.');
    const domains = labels.map(
        (_, index) => `; Domain=${labels.slice(index).join('.')}`,
    );

    for (const cookie of document.cookie.split(/;\s*/)) {
        const [name] = cookie.split('=');

        if (/^_ga(_|$)/.test(name)) {
            for (const domain of ['', ...domains]) {
                document.cookie = `${name}=; Path=/; Max-Age=0${domain}`;
            }
        }
    }
};

class CookieBanner extends HTMLElement {
    // { statistics: true, marketing: false }, or null without a valid choice.
    #choice = null;

    #listeners;
    #resize;
    #opener;
    #script;
    #scriptLoaded = false;
    #configured = false;

    connectedCallback() {
        if (!this.shadowRoot) {
            this.#render();
        }

        // Main colour, also as `var(--brand)`.
        const color = this.getAttribute('color');
        if (color) {
            this.style.setProperty('--cookie-banner-color', color);
        }

        if (!document.adoptedStyleSheets.includes(pageStyles)) {
            document.adoptedStyleSheets.push(pageStyles);
        }
        this.#resize = new ResizeObserver(() =>
            document.documentElement.style.setProperty(
                '--cookie-banner-height',
                `${this.offsetHeight + 24}px`,
            ),
        );
        this.#resize.observe(this);

        this.#listeners = new AbortController();
        const { signal } = this.#listeners;
        document.addEventListener('click', this.#openFromPage, { signal });
        // Another tab, or a later page before a history restore, can have
        // changed the choice while this page was hidden.
        window.addEventListener('pageshow', this.#follow, { signal });
        document.addEventListener('visibilitychange', this.#follow, { signal });

        if (this.#measurementId && !this.#script) {
            // Google requires this default before any update. Only analytics
            // storage is ever granted: `marketing` is about other companies.
            gtag('consent', 'default', {
                ad_personalization: 'denied',
                ad_storage: 'denied',
                ad_user_data: 'denied',
                analytics_storage: 'denied',
            });
        }
        this.#apply();
        this.hidden = this.#choice !== null;
    }

    disconnectedCallback() {
        this.#listeners.abort();
        this.#resize.disconnect();
    }

    /** Whether the visitor said yes to `statistics` or `marketing`. */
    allows(purpose) {
        return this.#choice?.[purpose] === true;
    }

    /** Sends a GA4 event. Without consent it is dropped, never kept for later. */
    track(name, parameters = {}) {
        if (this.allows('statistics') && this.#configured) {
            gtag('event', name, parameters);
        }
    }

    get #purposes() {
        return (this.getAttribute('purposes') ?? 'statistics')
            .trim()
            .split(/\s+/);
    }

    get #measurementId() {
        return this.getAttribute('ga4')?.trim() ?? '';
    }

    // Raise it when the site asks for something new: everyone then gets the
    // question again.
    get #version() {
        return this.getAttribute('version') ?? '1';
    }

    #render() {
        const root = this.attachShadow({ mode: 'open' });
        const language = this.closest('[lang]')?.lang ?? '';
        const text = /^nl\b/i.test(language) ? texts.nl : texts.en;
        const purposes = this.#purposes;
        const several = purposes.length > 1;

        root.adoptedStyleSheets = [styles];
        root.append(template.cloneNode(true));
        const setText = (selector, value) =>
            (root.querySelector(selector).textContent = value);

        const list = root.getElementById('purposes');
        for (const purpose of purposes) {
            const row = purposeTemplate.cloneNode(true);
            const [label, paragraph] = row.children;
            const input = label.querySelector('input');

            // An unknown name stops here, with an error in the console, and
            // nothing loads.
            label.querySelector('span').textContent =
                text.purposes[purpose].name;
            input.value = purpose;
            input.setAttribute('aria-describedby', purpose);
            paragraph.id = purpose;
            paragraph.firstChild.name = purpose;
            paragraph.firstChild.textContent = text.purposes[purpose].text;
            if (!several) {
                label.remove();
            }
            list.append(row);
        }

        const [decline, accept, save] = root.querySelectorAll('button');
        if (several) {
            list.role = 'group';
            list.setAttribute('aria-labelledby', 'title');
        } else {
            save.remove();
        }

        setText(
            'slot[name=title]',
            several ? text.title : text.purposes[purposes[0]].title,
        );
        setText('#choice', text.choice);
        decline.firstChild.textContent = several
            ? text.declineAll
            : text.decline;
        accept.firstChild.textContent = several ? text.acceptAll : text.accept;
        save.firstChild.textContent = text.save;

        root.querySelector('section').ariaLabel = text.label;
        const link = root.querySelector('a');
        const url = this.getAttribute('privacy-url');
        if (url) {
            link.textContent = text.privacy;
            link.href = url;
        } else {
            link.remove();
        }

        decline.addEventListener('click', () => this.#choose(() => false));
        accept.addEventListener('click', () => this.#choose(() => true));
        save.addEventListener('click', () =>
            this.#choose(
                (purpose) =>
                    root.querySelector(`input[value=${purpose}]`).checked,
            ),
        );
    }

    // Without an answer for every purpose the site asks about now, there is no
    // choice yet: a purpose added later brings the question back by itself.
    #read() {
        const value = document.cookie
            .split(/;\s*/)
            .find((part) => part.startsWith(`${cookieName}=`))
            ?.slice(cookieName.length + 1);
        const [, version, choice] =
            /^(.*)\.([^.]*)\.[^.]*$/.exec(value ?? '') ?? [];
        const answers = new Map(
            choice?.split('+').map((answer) => answer.split(':')),
        );
        const purposes = this.#purposes;

        if (
            version !== this.#version ||
            !purposes.every((purpose) =>
                ['granted', 'denied'].includes(answers.get(purpose)),
            )
        ) {
            return null;
        }

        return Object.fromEntries(
            purposes.map((purpose) => [
                purpose,
                answers.get(purpose) === 'granted',
            ]),
        );
    }

    #choose(isGranted) {
        const choice = this.#purposes
            .map(
                (purpose) =>
                    `${purpose}:${isGranted(purpose) ? 'granted' : 'denied'}`,
            )
            .join('+');
        const date = new Date().toISOString().slice(0, 10);
        // Safari refuses a Secure cookie on http://localhost.
        const secure = location.protocol === 'https:' ? '; Secure' : '';
        document.cookie = `${cookieName}=${this.#version}.${choice}.${date}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;

        this.#apply();
        this.hidden = true;
        this.#opener?.focus();
        this.#opener = null;
    }

    #openFromPage = (event) => {
        const opener = event.target.closest?.('[data-cookie-banner-open]');

        if (opener) {
            this.#opener = opener;
            this.hidden = false;
            this.shadowRoot.querySelector('section').focus();
        }
    };

    #follow = () => {
        if (JSON.stringify(this.#read()) !== JSON.stringify(this.#choice)) {
            this.#apply();
            this.hidden = this.#choice !== null;
        }
    };

    // The cookie is the only record. A browser that refuses it gives no
    // consent either, whatever the visitor pressed.
    #apply() {
        const before = JSON.stringify(this.#choice);
        const measured = this.allows('statistics');
        this.#choice = this.#read();

        for (const input of this.shadowRoot.querySelectorAll('input')) {
            input.checked = this.allows(input.value);
        }

        if (this.#measurementId) {
            this.#syncAnalytics(measured);
        }

        if (JSON.stringify(this.#choice) !== before) {
            this.dispatchEvent(
                new CustomEvent('cookie-consent', { bubbles: true }),
            );
        }
    }

    #syncAnalytics(before) {
        const granted = this.allows('statistics');

        // Before the update: a running gtag.js can answer that with a ping.
        window[`ga-disable-${this.#measurementId}`] = !granted;
        if (granted !== before) {
            gtag('consent', 'update', {
                analytics_storage: granted ? 'granted' : 'denied',
            });
        }

        if (!granted) {
            removeAnalyticsCookies();
        } else if (this.#scriptLoaded) {
            this.#configure();
        } else if (!this.#script) {
            this.#script = document.createElement('script');
            this.#script.async = true;
            this.#script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(this.#measurementId)}`;
            this.#script.addEventListener('load', () => {
                this.#scriptLoaded = true;
                this.#configure();
            });
            document.head.append(this.#script);
        }
    }

    // Consent can be withdrawn while the script loads, and granted again later.
    #configure() {
        if (this.allows('statistics') && !this.#configured) {
            this.#configured = true;
            gtag('js', new Date());
            gtag('config', this.#measurementId);
        }
    }
}

customElements.define('cookie-banner', CookieBanner);
