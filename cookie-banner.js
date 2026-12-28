/*
 * <cookie-banner>: asks once whether statistics may run, and loads Google
 * Analytics only after a yes. See README.md for the attributes.
 */

const cookieName = 'cookie_consent';
const maxAge = 180 * 24 * 60 * 60;

// The purpose says who processes personal data and what for, and the choice
// says where to change it: the Dutch regulator wants both in the banner itself.
const texts = {
    nl: {
        label: 'Cookie-instellingen',
        title: 'Mogen we je bezoek meetellen?',
        purpose:
            'Google verwerkt met cookies persoonsgegevens, zodat we zien hoe deze site wordt gebruikt.',
        choice: 'Zonder werkt alles ook. Je keuze wijzig je onderaan elke pagina.',
        privacy: 'Privacyverklaring',
        decline: 'Weigeren',
        accept: 'Accepteren',
    },
    en: {
        label: 'Cookie settings',
        title: 'May we count your visit?',
        purpose:
            'Google processes personal data with cookies, so we can see how this site is used.',
        choice: 'Everything works without them too. You can change your choice at the bottom of every page.',
        privacy: 'Privacy statement',
        decline: 'Decline',
        accept: 'Accept',
    },
};

// Two short paragraphs: one long one can become the largest text on a phone,
// and then the page counts as loaded only once the banner shows.
// Refusing has to be as easy as accepting: both buttons are filled, equally large
// and side by side. Only their colour differs.
const template = document.createElement('template');
template.innerHTML = `
    <section tabindex="-1">
        <div>
            <p class="title"><slot name="title" data-text="title"></slot></p>
            <p><slot name="purpose" data-text="purpose"></slot></p>
            <p><span data-text="choice"></span> <a data-text="privacy"></a></p>
        </div>
        <div class="buttons">
            <button type="button"><slot name="decline" data-text="decline"></slot></button>
            <button type="button"><slot name="accept" data-text="accept"></slot></button>
        </div>
    </section>
`;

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
        padding: 1rem;
        border: 2px solid var(--main);
        border-radius: 0.75rem;
        background: #fff;
        box-shadow: 0 0.5rem 2rem rgb(0 0 0 / 20%);
    }
    p { margin: 0; }
    .title { margin-bottom: 0.25rem; font-weight: 600; color: #111; }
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
    /** true, false, or null while there is no valid choice. */
    granted = null;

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
            // storage is ever granted; there is no advertising.
            gtag('consent', 'default', {
                ad_personalization: 'denied',
                ad_storage: 'denied',
                ad_user_data: 'denied',
                analytics_storage: 'denied',
            });
        }
        this.#apply();
        this.hidden = this.granted !== null;
    }

    disconnectedCallback() {
        this.#listeners.abort();
        this.#resize.disconnect();
    }

    /** Sends a GA4 event. Without consent it is dropped, never kept for later. */
    track(name, parameters = {}) {
        if (this.granted && this.#configured) {
            gtag('event', name, parameters);
        }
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

        root.adoptedStyleSheets = [styles];
        root.append(template.content.cloneNode(true));
        for (const element of root.querySelectorAll('[data-text]')) {
            element.textContent = text[element.dataset.text];
        }

        root.querySelector('section').ariaLabel = text.label;
        const link = root.querySelector('a');
        const url = this.getAttribute('privacy-url');
        if (url) {
            link.href = url;
        } else {
            link.remove();
        }

        const [decline, accept] = root.querySelectorAll('button');
        decline.addEventListener('click', () => this.#choose(false));
        accept.addEventListener('click', () => this.#choose(true));
    }

    #read() {
        const value = document.cookie
            .split(/;\s*/)
            .find((part) => part.startsWith(`${cookieName}=`))
            ?.slice(cookieName.length + 1);
        const [version, choice] = value?.split('.') ?? [];

        if (
            version !== this.#version ||
            !['granted', 'denied'].includes(choice)
        ) {
            return null;
        }

        return choice === 'granted';
    }

    #choose(granted) {
        const choice = granted ? 'granted' : 'denied';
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
        if (this.#read() !== this.granted) {
            this.#apply();
            this.hidden = this.granted !== null;
        }
    };

    // The cookie is the only record. A browser that refuses it gives no
    // consent either, whatever the visitor pressed.
    #apply() {
        const before = this.granted;
        this.granted = this.#read();

        if (this.#measurementId) {
            this.#syncAnalytics(before === true);
        }

        if (this.granted !== before) {
            this.dispatchEvent(
                new CustomEvent('cookie-consent', {
                    bubbles: true,
                    detail: { granted: this.granted === true },
                }),
            );
        }
    }

    #syncAnalytics(before) {
        const granted = this.granted === true;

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
        if (this.granted && !this.#configured) {
            this.#configured = true;
            gtag('js', new Date());
            gtag('config', this.#measurementId);
        }
    }
}

customElements.define('cookie-banner', CookieBanner);
