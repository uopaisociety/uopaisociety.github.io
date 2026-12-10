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
                    '.jpg': 'image/jpeg',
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
    const site = 'https://uopaisociety.github.io';
    const card = '/brand/ai-society-og.jpg';
    for (const path of ['/', '/join/whatsapp/']) {
        const result = await fetch(base + path);
        const html = await result.text();
        expect(html).toContain('property="og:url" content="' + site + path + '"');
        for (const key of ['og:image', 'twitter:image']) {
            expect(html).toContain(key + '" content="' + site + card + '"');
        }
    }
    const checkSelection = async (page, selector, inverse = false) => {
        const colours = await page.locator(selector).first().evaluate(el => {
            const style = getComputedStyle(el, '::selection');
            return [style.backgroundColor, style.color];
        });
        const palette = ['rgb(247, 245, 240)', 'rgb(7, 59, 92)'];
        expect(colours).toEqual(inverse ? palette.reverse() : palette);
    };
    const slow = await browser.newPage({ viewport: { width: 320, height: 640 } });
    const modeUrl='https://uopaisociety-join.uopaisociety.workers.dev/mode';
    const locked=await browser.newPage();
    await locked.route(modeUrl,r=>r.fulfill({json:{emailOnly:true}}));
    let widgetLoads=0;
    await locked.route('https://challenges.cloudflare.com/**',r=>{widgetLoads++;return r.abort();});
    await locked.goto(base+'/join/whatsapp/');
    await expect(locked.locator('#email-form')).toBeVisible();
    await expect(locked.locator('#retry')).toBeHidden();
    expect(widgetLoads).toBe(0);
    await locked.close();
    await slow.route(modeUrl,r=>r.fulfill({json:{emailOnly:false}}));
    await slow.clock.install();
    await slow.route('https://challenges.cloudflare.com/**', r => r.fulfill({
        contentType: 'text/javascript',
        body: 'window.turnstile={render(_,opts){window.check=opts;return "mock"}}',
    }));
    await slow.goto(base + '/join/whatsapp/');
    await slow.waitForFunction(() => !!window.check);
    await checkSelection(slow, '#join-status');
    await checkSelection(slow, 'input[type=email]', true);
    const positions = (page) => page.evaluate(() =>
        ['main img', '#join-status', '#detail'].map(selector =>
            Math.round(document.querySelector(selector).getBoundingClientRect().top)));
    await slow.evaluate(() => document.fonts.ready);
    const initial = await positions(slow);
    // Turnstile inserts a wrapper before deciding whether it needs interaction.
    await slow.evaluate(() => document.querySelector('#verify').append(document.createElement('div')));
    expect(await positions(slow)).toEqual(initial);
    const subtitle = slow.locator('#detail');
    const favicon = await slow.locator('link[rel="icon"]').getAttribute('href');
    expect(favicon).toBe('/brand/favicon.svg');
    const alternative = slow.getByRole('button', {name:'Use university email instead'});
    await slow.clock.fastForward(6000);
    await expect(subtitle).toHaveText(/One quick check/);
    await slow.clock.fastForward(2100);
    await expect(subtitle).toHaveText(/Still checking/);
    await slow.clock.fastForward(12000);
    await expect(subtitle).toHaveText(/longer than usual/);
    await expect(alternative).toBeHidden();
    await slow.clock.fastForward(10000);
    await expect(subtitle).toHaveText(/keep waiting/);
    await expect(alternative).toBeVisible();
    await expect(slow.locator('#email-form')).toBeHidden();
    expect(await positions(slow)).toEqual(initial);
    await slow.screenshot({path:'test-results/slow-check.png'});
    await alternative.click();
    await expect(slow.locator('#uni-email')).toBeFocused();
    await slow.locator('#uni-email').fill('student@myport.ac.uk');
    let requests = 0;
    await slow.route('https://uopaisociety-join.uopaisociety.workers.dev/**', async r => {
        requests++;
        await r.fulfill({status:202,headers:{'Access-Control-Allow-Origin':base},json:{}});
    });
    await slow.evaluate(() => {
        window.check.callback('late');
        window.check['error-callback']();
        window.check['timeout-callback']();
    });
    await slow.clock.fastForward(95000);
    await expect(slow.locator('#uni-email')).toHaveValue('student@myport.ac.uk');
    expect(requests).toBe(0);
    await slow.locator('#email-form button').click();
    await expect(slow.locator('#join-status')).toHaveText('Check your inbox');
    expect(requests).toBe(1);
    expect(await slow.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await slow.reload();
    await slow.waitForFunction(() => !!window.check);
    await slow.evaluate(() => {
        window.check['before-interactive-callback']();
        const frame = document.createElement('div');
        frame.style.height = '140px';
        document.querySelector('#verify').append(frame);
    });
    expect(await positions(slow)).toEqual(initial);
    await slow.clock.fastForward(42000);
    await expect(subtitle).toHaveText('Complete the step below to open WhatsApp.');
    await expect(alternative).toBeVisible();
    await slow.clock.fastForward(50000);
    await expect(alternative).toBeHidden();
    await expect(slow.locator('#email-form')).toBeVisible();
    expect((await positions(slow)).slice(0,2)).toEqual(initial.slice(0,2));
    await slow.goto(base + favicon);
    for (const [colorScheme, color] of [['light','rgb(7, 59, 92)'],['dark','rgb(247, 245, 240)']]) {
        await slow.emulateMedia({colorScheme});
        await expect(slow.locator('svg').first()).toHaveCSS('color', color);
    }
    await slow.close();
    for (const [width, height] of [
        [390, 844],
        [1440, 900],
        [320, 640],
    ]) {
        const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 760 });
        await page.route(modeUrl,r=>r.fulfill({json:{emailOnly:false}}));
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('response', (r) => {
            if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
        });
        await page.route('https://challenges.cloudflare.com/**', (r) =>
            r.fulfill({
                contentType: 'text/javascript',
                body: `window.turnstile={render(selector,opts){window.joinId=opts.cData;window.finishCheck=()=>opts.callback('test');this.opts=opts;return 'widget'},reset(id){if(id!=='widget')throw Error('widget');this.opts.callback('fresh')}}`,
            }),
        );
        for (const path of ['/', '/qr/']) {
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
            if (path === '/') {
                await checkSelection(page, 'h1 em');
                await checkSelection(page, '.join-link');
                const network = await page.locator('.network').boundingBox();
                const title = await page.locator('h1 em').boundingBox();
                expect(network.x >= title.x + title.width || network.y >= title.y + title.height).toBe(true);
                const link = page.locator('.join-link');
                const join = await link.boundingBox();
                expect(join.height).toBeGreaterThanOrEqual(44);
                await expect(link).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
                await expect(link).toHaveCSS('text-decoration-line', 'underline');
                await expect(page.locator('header .events')).toHaveText('Events ↗');
                await expect(page.locator('.join-link')).toHaveText('Join for free on UPSU');
                if (width < 760) {
                    expect(join.y + join.height).toBeLessThan(network.y);
                    expect(join.width).toBeLessThan(width * 0.6);
                    expect(Math.abs(join.x - title.x)).toBeLessThan(2);
                }
                const layers = page.locator('.network canvas');
                await expect(layers).toHaveCount(2);
                const illuminated = () => layers.evaluateAll(nodes => nodes.map(canvas => {
                    const ctx = canvas.getContext('2d');
                    return ctx.getImageData(0, 0, canvas.width, canvas.height).data.some((v, i) => i % 4 === 3 && v > 0);
                }));
                await expect.poll(illuminated).toEqual([true, true]);
                await page.emulateMedia({ reducedMotion: 'reduce' });
                await expect.poll(illuminated).toEqual([false, false]);
                await page.emulateMedia({ reducedMotion: 'no-preference' });
                await expect.poll(illuminated).toEqual([true, true]);
                await expect(page.locator('.home p')).toHaveCount(0);
                if (width < 760) {
                    const {neurons} = JSON.parse(await readFile('src/scripts/network-paths.json', 'utf8'));
                    const [x,y] = neurons[0][0][0];
                    // Observe a light actually leaving the tapped hub. Ambient signals use smaller dots.
                    await page.locator('.signals').evaluate((canvas, [x,y]) => {
                        const ctx=canvas.getContext('2d'), arc=ctx.arc.bind(ctx);
                        const zones = new Set();
                        ctx.arc=(a,b,r,...rest)=>{
                            if (r >= 11 && canvas.dataset.sweeping) {
                                zones.add(Math.floor(a / 450));
                                canvas.dataset.sweepZones = String(zones.size);
                            }
                            if(r>=11 && Math.hypot(a-x,b-y)<100) canvas.dataset.tapSignal='yes';
                            return arc(a,b,r,...rest);
                        };
                    },[x,y]);
                    await page.touchscreen.tap(network.x+network.width*x/2640, network.y+network.height*y/1760);
                    await expect(page.locator('.signals')).toHaveAttribute('data-tap-signal','yes');
                    await page.waitForTimeout(1100);
                    await page.locator('.signals').evaluate(c => c.dataset.sweeping = 'yes');
                    const session = await page.context().newCDPSession(page);
                    const move = (type, u, v) => session.send('Input.dispatchTouchEvent', {
                        type, touchPoints: type === 'touchEnd' ? [] : [{x:network.x+network.width*u, y:network.y+network.height*v}]
                    });
                    await move('touchStart', .13, .45);
                    for (let i=1;i<=12;i++) {
                        await move('touchMove', .13+.061*i, .45+.055*Math.sin(i/2));
                        await page.waitForTimeout(75);
                    }
                    await move('touchEnd');
                    await expect.poll(async()=>Number(await page.locator('.signals').getAttribute('data-sweep-zones'))).toBeGreaterThanOrEqual(3);
                    await session.detach();
                }
                const upsu = 'https://upsu.net/groups/8f8dp/ai-society';
                await expect(page.locator('main a')).toHaveCount(1);
                await expect(page.getByRole('link', { name: 'Join for free on UPSU' })).toHaveAttribute('href', upsu);
                await expect(page.locator('a[href*="join/"], a[href*="partnerships"], a[href*="whatsapp"]')).toHaveCount(0);
                await expect(page.locator('header .events')).toHaveAttribute('href', 'https://luma.com/uopaisociety');
                await expect(page.locator('footer a[aria-label] svg')).toHaveCount(5);
                expect(await page.locator('footer a').evaluateAll(links => links.map(a => a.href))).toEqual([
                    'mailto:aisociety@upsu.net',
                    'https://instagram.com/uopaisociety',
                    'https://x.com/uopaisociety',
                    'https://www.linkedin.com/company/aisocietyuop',
                    'https://github.com/uopaisociety',
                ]);
                for (const [path, target] of [['/join/', upsu], ['/partnerships/', '/']]) {
                    const response = await page.request.get(base + path);
                    expect(response.status()).toBe(200);
                    expect(await response.text()).toContain('content="0;url=' + target + '"');
                }
                const url = 'https://chat.whatsapp.com/' + 'A'.repeat(22);
                let hits = 0;
                let lastId;
                let source = 'instagram';
                await page.route('https://chat.whatsapp.com/**', async (r) => {
                    hits++;
                    await r.fulfill({ status: 204 });
                });
                await page.route(
                    'https://uopaisociety-join.uopaisociety.workers.dev/join',
                    async (r) => {
                        expect(r.request().headers().origin).toBe(base);
                        expect(r.request().postData()).toBe(
                            'cf-turnstile-response=test&ref=' + source,
                        );
                        await r.fulfill({
                            headers: { 'Access-Control-Allow-Origin': base },
                            json: { url },
                        });
                    },
                );
                for (const ref of ['instagram', 'linktree', 'inbox', 'welcome_email', 'qr', 'untrusted']) {
                    source = ref === 'untrusted' ? 'direct' : ref;
                    const before = hits;
                    await page.goto(base + '/join/whatsapp/?ref=' + ref, { waitUntil: 'commit' });
                    await page.waitForFunction(() => typeof window.finishCheck === 'function');
                    await page.evaluate(() => document.fonts.ready);
                    const checking = await positions(page);
                    const id = await page.evaluate(() => window.joinId);
                    expect(id).toMatch(/^[a-f0-9-]{36}$/);
                    if (lastId) expect(id).toBe(lastId);
                    lastId = id;
                    await expect(page.locator('#join-status')).toHaveText(/We love bots\.\s*Just not in the group chat\./);
                    await expect(page.locator('#spinner')).toBeVisible();
                    await expect(
                        page.locator('#open-app, #retry, #help').filter({ visible: true }),
                    ).toHaveCount(0);
                    if (ref === 'instagram') {
                        await page.evaluate(() => document.fonts.ready);
                        await page.screenshot({ path: 'test-results/' + width + '-checking.png' });
                    }
                    await page.evaluate(() => {
                        window.finishCheck();
                    });
                    await expect.poll(() => hits).toBe(before + 1);
                    await expect(page.locator('#open-app')).toHaveAttribute('href', url);
                    await expect(page.locator('#join-status')).toHaveText('Your invite is ready');
                    expect((await positions(page)).slice(0,2)).toEqual(checking.slice(0,2));
                    await expect(page.locator('#open-app')).toBeVisible();
                    await expect(page.locator('nav, footer, canvas')).toHaveCount(0);
                    await expect(page.locator('#help')).toBeHidden();
                    expect(
                        await page.evaluate(() => document.documentElement.scrollWidth),
                    ).toBeLessThanOrEqual(width);
                    await page.locator('#open-app').click({ noWaitAfter: true, timeout: 5000 });
                    await expect.poll(() => hits).toBe(before + 2);
                }
                await page.screenshot({ path: 'test-results/' + width + '-whatsapp.png' });
                await page.evaluate(() => localStorage.setItem('society-join', window.joinId + ':1'));
                await page.reload();
                await page.waitForFunction(() => window.joinId);
                expect(await page.evaluate(() => window.joinId)).not.toBe(lastId);
                await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {
                    get() { throw new Error('Storage disabled'); },
                }));
                await page.reload();
                await page.waitForFunction(() => window.joinId);
                expect(await page.evaluate(() => window.joinId)).toMatch(/^[a-f0-9-]{36}$/);
                const endpoint = 'https://uopaisociety-join.uopaisociety.workers.dev/join';
                for (const scenario of ['recover', 'reject', 'busy']) {
                    const tokens = [];
                    const before = hits;
                    const start = errors.length;
                    const handler = async (r) => {
                        tokens.push(new URLSearchParams(r.request().postData()).get('cf-turnstile-response'));
                        const ok = scenario === 'recover' && tokens.length === 2;
                        await r.fulfill({
                            status: ok ? 200 : scenario === 'busy' ? 429 : 403,
                            headers: { 'Access-Control-Allow-Origin': base },
                            json: ok ? { url } : { error: scenario === 'busy' ? 'busy' : 'verify' },
                        });
                    };
                    await page.route(endpoint, handler);
                    await page.reload();
                    await page.waitForFunction(() => typeof window.finishCheck === 'function');
                    await page.evaluate(() => window.finishCheck());
                    if (scenario === 'recover') await expect.poll(() => hits).toBe(before + 1);
                    else await expect(page.locator('#retry')).toBeVisible();
                    expect(tokens).toEqual(scenario === 'busy' ? ['test'] : ['test', 'fresh']);
                    expect(hits).toBe(before + Number(scenario === 'recover'));
                    expect(errors.splice(start)).toEqual(scenario === 'busy' ? ['429 ' + endpoint]
                        : Array(scenario === 'recover' ? 1 : 2).fill('403 ' + endpoint));
                    await page.unroute(endpoint, handler);
                }
                await page.route('https://challenges.cloudflare.com/**', (r) => r.abort());
                await page.reload();
                await expect(page.locator('#join-status')).toHaveText('Let’s try that again');
                await expect(page.locator('#retry')).toBeVisible();
                await expect(page.locator('#open-app')).toBeHidden();
                await expect(page.locator('#help')).toBeHidden();
                const mailApi = endpoint.replace('/join','/email');
                let mails=0, claims=0;
                await page.route(mailApi, async r=>{
                    mails++;
                    await r.fulfill({status:202,headers:{'Access-Control-Allow-Origin':base},json:{}});
                });
                await page.locator('#uni-email').fill('me@example.org');
                await page.locator('#email-form button').click();
                await expect(page.locator('#detail')).toContainText('@myport.ac.uk');
                expect(mails).toBe(0);
                await page.locator('#uni-email').fill('sample@myport.ac.uk');
                await page.locator('#email-form button').click();
                await expect(page.locator('#join-status')).toHaveText('Check your inbox');
                expect(mails).toBe(1);
                await page.route(endpoint.replace('/join','/redeem'),async r=>{
                    claims++;
                    await r.fulfill({headers:{'Access-Control-Allow-Origin':base},json:{url}});
                });
                await page.goto(base+'/join/whatsapp/?mail=1#invite='+'b'.repeat(64));
                await expect(page.locator('#redeem')).toBeVisible();
                await expect(page.locator('#join-status')).toBeVisible();
                await expect(page.locator('#join-status')).toHaveText('Your AI Society invite');
                expect(page.url()).not.toContain('#invite');
                expect(claims).toBe(0);
                await page.locator('#redeem').click();
                await expect(page.locator('#open-app')).toBeVisible();
                expect(claims).toBe(1);
                const claimApi = endpoint.replace('/join','/redeem');
                const mockStatus = status => r => r.fulfill({
                    status, headers: { 'Access-Control-Allow-Origin': base }, json: {},
                });
                await page.route(claimApi, mockStatus(410));
                await page.goto(base+'/join/whatsapp/?mail=2#invite='+'c'.repeat(64));
                await page.locator('#redeem').click();
                await expect(page.locator('#join-status')).toHaveText('Let’s get you a fresh invite.');
                expect(errors.pop()).toBe('410 ' + claimApi);
                await expect(page.locator('button:visible, a:visible')).toHaveText(['Send me a new invite →']);
                expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
                await page.screenshot({path:'test-results/'+width+'-expired.png'});
                await page.locator('#uni-email').fill('sample@myport.ac.uk');
                for (const status of [429, 503]) {
                    const handler = mockStatus(status);
                    await page.route(mailApi, handler);
                    await page.locator('#email-form button').click();
                    await expect(page.locator('#detail')).toContainText(status === 429 ? 'try again later' : 'confirm delivery');
                    await expect(page.locator('#help')).toBeVisible();
                    await expect(page.locator('#help')).toHaveAttribute('href', /^mailto:aisociety@upsu[.]net/);
                    await expect(page.locator('#retry')).toBeHidden();
                    expect(errors.pop()).toBe(status+' '+mailApi);
                    await page.unroute(mailApi, handler);
                }
                await page.locator('#email-form button').click();
                await expect(page.locator('#join-status')).toHaveText('Check your inbox');
                await expect(page.locator('#help')).toBeHidden();
            }
            if (path === '/qr/') {
                await checkSelection(page, '#join-heading');
                await expect(page.locator('.scan a')).toHaveAttribute('href', '/join/whatsapp/?ref=qr');
                await page
                    .locator('.qr')
                    .screenshot({ path: 'test-results/' + width + '-code.png' });
                await page.locator('#motion-toggle').click({ timeout: 4000 });
                await expect(page.locator('body')).toHaveAttribute('data-motion-paused', '');
                await expect(page.locator('#event')).toBeHidden();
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
