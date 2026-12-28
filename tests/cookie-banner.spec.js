import { readFile } from 'node:fs/promises';

import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const script = await readFile(
    new URL('../cookie-banner.js', import.meta.url),
    'utf8',
);
const origin = 'http://example.localhost';

// Hostile on purpose: a site's own styles must not reach into the banner.
const siteStyles =
    '* { margin: 0 } body { font-family: Georgia } p { margin: 9rem; color: red } button { all: unset; font-size: 4rem }';

const visit = async (
    page,
    { attributes = 'ga4="G-TEST123"', lang = 'nl', content = '' } = {},
) => {
    await page.route('https://www.googletagmanager.com/**', (route) =>
        route.fulfill({ body: '', contentType: 'text/javascript' }),
    );
    await page.route(`${origin}/**`, (route) =>
        route.request().url().endsWith('.js')
            ? route.fulfill({ body: script, contentType: 'text/javascript' })
            : route.fulfill({
                  contentType: 'text/html',
                  // No inline styles or scripts for the banner itself.
                  headers: {
                      'Content-Security-Policy':
                          "default-src 'none'; style-src 'nonce-site'; script-src 'self' 'nonce-site' https://www.googletagmanager.com",
                  },
                  body: `<!doctype html><html lang="${lang}"><meta name="viewport" content="width=device-width"><title>Site</title>
                      <style nonce="site">:root { --brand: #c6f24e } ${siteStyles} main { height: 200vh }</style>
                      <script nonce="site">window.log = []; addEventListener('cookie-consent', (event) => log.push(event.detail.granted))</script>
                      <cookie-banner hidden ${attributes}>${content}</cookie-banner>
                      <main><h1>Site</h1></main><footer><button data-cookie-banner-open><span>Cookies</span></button></footer>
                      <script type="module" src="/cookie-banner.js"></script></html>`,
              }),
    );
    await page.goto(`${origin}/`);
    await page.evaluate(() => customElements.whenDefined('cookie-banner'));
};

const banner = (page) => page.locator('cookie-banner');
const button = (page, name) => banner(page).getByRole('button', { name });
const commands = (page) =>
    page.evaluate(() =>
        (window.dataLayer ?? []).map((entry) =>
            entry[0] === 'consent'
                ? `${entry[1]} ${entry[2].analytics_storage}`
                : String(entry[0]),
        ),
    );
const granted = ['default denied', 'update granted', 'js', 'config'];

test('loads nothing until the visitor accepts, and remembers it', async ({
    page,
}) => {
    const requests = [];
    page.on('request', (request) => {
        if (!request.url().startsWith(origin)) {
            requests.push(request.url());
        }
    });
    await visit(page);

    await expect(banner(page)).toBeVisible();
    expect(await commands(page)).toEqual(['default denied']);
    expect(await page.context().cookies()).toEqual([]);

    await button(page, 'Accepteren').click();
    await expect(banner(page)).toBeHidden();
    await expect.poll(() => commands(page)).toEqual(granted);
    expect(requests).toEqual([
        'https://www.googletagmanager.com/gtag/js?id=G-TEST123',
    ]);
    const [cookie] = await page.context().cookies();
    expect(cookie.value).toMatch(/^1\.granted\.\d{4}-\d{2}-\d{2}$/);

    await page.reload();
    await expect.poll(() => commands(page)).toEqual(granted);
    await expect(banner(page)).toBeHidden();
    expect(await page.evaluate(() => window.log)).toEqual([true]);
});

test('remembers a refusal', async ({ page }) => {
    await visit(page);
    await button(page, 'Weigeren').click();
    await page.reload();

    await expect.poll(() => commands(page)).toEqual(['default denied']);
    await expect(banner(page)).toBeHidden();
    expect(await page.evaluate(() => window['ga-disable-G-TEST123'])).toBe(
        true,
    );
});

test('withdraws from the footer, and tracks only with consent', async ({
    page,
}) => {
    await visit(page);
    const track = () =>
        page.evaluate(() =>
            document.querySelector('cookie-banner').track('lead'),
        );
    await track();
    await button(page, 'Accepteren').click();
    await expect.poll(() => commands(page)).toEqual(granted);
    await track();
    await page.evaluate(() => {
        document.cookie = '_ga=1; Path=/';
        document.cookie = '_ga_TEST123=1; Path=/';
        document.cookie = '_gallery=1; Path=/';
    });

    await page.locator('footer span').click();
    await expect(banner(page).locator('section')).toBeFocused();
    await button(page, 'Weigeren').click();
    await expect(page.locator('footer button')).toBeFocused();
    await track();

    expect(await commands(page)).toEqual([
        ...granted,
        'event',
        'update denied',
    ]);
    const names = (await page.context().cookies()).map(({ name }) => name);
    expect(names.sort()).toEqual(['_gallery', 'cookie_consent']);
    expect(await page.evaluate(() => window.log)).toEqual([true, false]);
});

test('does not start after a withdrawal while the script loads', async ({
    page,
}) => {
    await visit(page);
    let release;
    const held = new Promise((resolve) => (release = resolve));
    await page.route('https://www.googletagmanager.com/**', async (route) => {
        await held;
        await route.fulfill({ body: '', contentType: 'text/javascript' });
    });
    await button(page, 'Accepteren').click();
    await page.locator('footer button').click();
    await button(page, 'Weigeren').click();
    const loaded = page.waitForEvent('requestfinished');
    release();
    await loaded;
    await page.waitForTimeout(100);
    expect(await commands(page)).not.toContain('config');

    await page.locator('footer button').click();
    await button(page, 'Accepteren').click();
    await expect.poll(() => commands(page)).toContain('config');
});

test('follows a choice made in another tab', async ({ page }) => {
    await visit(page);
    await button(page, 'Accepteren').click();
    await page.evaluate(() => {
        document.cookie = 'cookie_consent=1.denied.2026-01-01; Path=/';
        document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(await page.evaluate(() => window['ga-disable-G-TEST123'])).toBe(
        true,
    );
});

test('asks again for a new version', async ({ page }) => {
    await page.context().addCookies([
        { name: 'cookie_consent', value: '1.granted.2026-01-01', url: origin },
    ]);
    await visit(page, { attributes: 'ga4="G-TEST123" version="2"' });

    await expect(banner(page)).toBeVisible();
    await expect(page.locator('script[src*="gtag"]')).toHaveCount(0);
});

test('works without GA4, in English, with the site’s own text', async ({
    page,
}) => {
    await visit(page, {
        attributes: 'privacy-url="/privacy/"',
        lang: 'en-GB',
        content: '<span slot="purpose">We use Example Stats.</span>',
    });

    await expect(banner(page)).toContainText('We use Example Stats.');
    await expect(
        banner(page).getByRole('link', { name: 'Privacy statement' }),
    ).toHaveAttribute('href', '/privacy/');
    await button(page, 'Accept').click();
    expect(await page.evaluate(() => window.log)).toEqual([true]);
    expect(await page.evaluate(() => window.dataLayer)).toBeUndefined();
});

test('takes the site’s own words on the buttons', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 844 });
    await visit(page, {
        content:
            '<span slot="decline">Nee</span><span slot="accept">Ja, tel mijn bezoek gerust mee</span>',
    });

    // Words of a different length still give two equal buttons.
    const [decline, accept] = await Promise.all(
        ['Nee', 'Ja, tel mijn bezoek gerust mee'].map((name) =>
            button(page, name).boundingBox(),
        ),
    );
    expect([decline.width, decline.height]).toEqual([
        accept.width,
        accept.height,
    ]);

    await button(page, 'Nee').click();
    expect(await page.evaluate(() => window.log)).toEqual([false]);
    await page.locator('footer button').click();
    // On the words themselves, which belong to the site and not the banner.
    await page.locator('[slot="accept"]').click();
    expect(await page.evaluate(() => window.log)).toEqual([false, true]);
});

for (const [color, background, text] of [
    ['var(--brand)', [198, 242, 78], 0],
    ['#1d4ed8', [29, 78, 216], 255],
    ['white', [255, 255, 255], 0],
    ['#000', [0, 0, 0], 255],
]) {
    for (const width of [320, 390, 1280]) {
        test(`is readable in ${color} at ${width}px`, async ({ page }) => {
            await page.setViewportSize({ width, height: 844 });
            await visit(page, {
                attributes: `color="${color}" privacy-url="/p/"`,
            });

            const looks = await banner(page)
                .getByRole('button')
                .evaluateAll((buttons) =>
                    buttons.map((element) => {
                        const { width, height } =
                            element.getBoundingClientRect();
                        const style = getComputedStyle(element);
                        const canvas = document.createElement('canvas');
                        const context = canvas.getContext('2d');
                        const rgb = (value) => {
                            context.fillStyle = value;
                            context.fillRect(0, 0, 1, 1);
                            return [
                                ...context.getImageData(0, 0, 1, 1).data,
                            ].slice(0, 3);
                        };
                        return {
                            width: Math.round(width),
                            height,
                            background: rgb(style.backgroundColor),
                            text: rgb(style.color),
                            font: style.fontSize,
                        };
                    }),
                );
            // Only the colour differs: declining is as easy as accepting.
            const [decline, accept] = looks;
            expect(decline).toEqual({
                ...accept,
                background: [34, 34, 34],
                text: [255, 255, 255],
            });
            expect(accept.background).toEqual(background);
            for (const channel of accept.text) {
                expect(Math.abs(channel - text)).toBeLessThanOrEqual(1);
            }
            expect(accept.height).toBeGreaterThanOrEqual(44);
            expect(accept.font).toBe('15px');

            const box = await banner(page).boundingBox();
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width / 2).toBeCloseTo(width / 2, 0);
            expect(box.x + box.width).toBeLessThanOrEqual(width);
            expect(box.height).toBeLessThan(width < 768 ? 260 : 130);

            // The end of the page stays clear of the banner.
            await page.evaluate(() => scrollTo(0, 1e6));
            const footer = await page.locator('footer').boundingBox();
            expect(footer.y + footer.height).toBeLessThanOrEqual(box.y);

            const { violations } = await new AxeBuilder({ page })
                .include('cookie-banner')
                .analyze();
            expect(violations.map(({ id }) => id)).toEqual([]);
        });
    }
}
