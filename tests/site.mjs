import { chromium, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
const remote = process.env.LIVE_URL;
const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const path = resolve(
        'dist',
        '.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''),
    );
    if (!path.startsWith(resolve('dist') + sep)) {
        res.writeHead(403).end();
        return;
    }
    try {
        const data = await readFile(path);
        res.writeHead(200, {
            'Content-Type':
                {
                    '.js': 'text/javascript',
                    '.css': 'text/css',
                    '.svg': 'image/svg+xml',
                    '.woff2': 'font/woff2',
                    '.html': 'text/html',
                    '.png': 'image/png',
                }[extname(path)] || 'application/octet-stream',
        }).end(data);
    } catch {
        res.writeHead(404).end();
    }
});
if (!remote) await new Promise((done) => server.listen(0, '127.0.0.1', done));
const base = remote || 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined });
try {
    for (const [width, height] of [
        [390, 844],
        [1440, 900],
        [320, 640],
    ]) {
        const page = await browser.newPage({ viewport: { width, height } });
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('response', (r) => {
            if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
        });
        await page.route('https://challenges.cloudflare.com/**', (r) =>
            r.fulfill({
                contentType: 'text/javascript',
                body: `window.turnstile={render(selector,opts){const token=document.createElement('input');token.type='hidden';token.name='cf-turnstile-response';token.value='test';document.querySelector(selector).append(token);opts.callback()}}`,
            }),
        );
        for (const path of ['/', '/join/', '/qr/', '/partnerships/']) {
            const result = await page.goto(base + path);
            expect(result.status()).toBe(200);
            await page.evaluate(() => document.fonts.ready);
            await page.waitForFunction(
                () => [...document.images].every((i) => i.complete && i.naturalWidth > 0),
                null,
                { timeout: 5000 },
            );
            expect(
                await page.evaluate(
                    () =>
                        document.fonts.check('700 40px "Inter Tight"') &&
                        document.fonts.check('400 16px Inter'),
                ),
            ).toBe(true);
            await page.screenshot({
                path: 'test-results/' + width + '-' + (path.split('/')[1] || 'home') + '.png',
            });
            expect(
                await page.evaluate(() => document.documentElement.scrollWidth),
                path + ' overflows at ' + width,
            ).toBeLessThanOrEqual(width);
            if (path === '/') await expect(page.locator('a[href="/join/"]')).toBeVisible();
            if (path === '/join/') {
                await page.locator('#privacy').click();
                await expect(page.locator('dialog')).toBeVisible();
                await page.keyboard.press('Escape');
                await expect(page.locator('a[href^="mailto:aisociety@upsu.net?"]')).toBeVisible();
                if (process.env.PUBLIC_WHATSAPP_READY === 'true') {
                    await page.route(
                        'https://uopaisociety-join.uopaisociety.workers.dev/join',
                        async (r) => {
                            expect(r.request().headers().origin).toBe(base);
                            expect(r.request().postData()).toBe('cf-turnstile-response=test');
                            await r.fulfill({
                                status: 303,
                                headers: { location: base + '/join/?error=offline' },
                            });
                        },
                    );
                    await page
                        .getByRole('button', { name: /Join on WhatsApp/ })
                        .click({ timeout: 5000 });
                    await expect(page.locator('#status')).toContainText('temporarily paused');
                    await page.getByText('Try again').click();
                    await expect(
                        page.getByRole('button', { name: /Join on WhatsApp/ }),
                    ).toBeEnabled();
                    await page.route('https://challenges.cloudflare.com/**', (r) => r.abort());
                    await page.reload();
                    await expect(
                        page.getByRole('button', { name: /Join on WhatsApp/ }),
                    ).toBeDisabled();
                    await expect(page.locator('#status')).toContainText('could not finish');
                } else await expect(page.getByText(/WhatsApp sign-ups are paused/)).toBeVisible();
            }
            if (path === '/qr/') {
                await page
                    .locator('.qr')
                    .screenshot({ path: 'test-results/' + width + '-code.png' });
                await page.locator('#motion-toggle').click({ timeout: 4000 });
                await expect(page.locator('body')).toHaveAttribute('data-motion-paused', '');
                await expect(page.locator('#event')).toBeHidden();
            }
            if (path === '/partnerships/') {
                await page.locator('[data-persona="founder"]').click({ timeout: 5000 });
                await expect(page.locator('#roi-founder')).toBeVisible();
                await page.locator('#partner-name').fill('Demo');
                await page.keyboard.press('Tab');
                await page.keyboard.press('p');
                await expect(page.locator('#slide-count')).toBeVisible();
                await page.keyboard.press('Escape');
            }
            console.log(width, path, 'ok');
        }
        expect(errors).toEqual([]);
        await page.close();
    }
} finally {
    await browser.close();
    server.close();
}
