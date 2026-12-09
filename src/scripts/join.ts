const statusText = document.querySelector<HTMLElement>('#join-status')!;
const retry = document.querySelector<HTMLButtonElement>('#retry')!;
const openApp = document.querySelector<HTMLAnchorElement>('#open-app')!;
const ref = new URLSearchParams(location.search).get('ref') || '';
const source = ['instagram', 'linktree', 'upsu', 'luma', 'qr', 'website'].includes(ref)
    ? ref
    : 'direct';
const detail = document.querySelector<HTMLElement>('#detail')!;
const spinner = document.querySelector<HTMLElement>('#spinner')!;
const help = document.querySelector<HTMLAnchorElement>('#help')!;
const widget = document.querySelector<HTMLElement>('#verify')!;
const errors = {
    busy: ['Let’s give it a minute', 'You can try again shortly.'],
    offline: ['Invite unavailable', 'Try again in a few minutes or email us.'],
    verify: ['Let’s try that again', 'Try opening this page in Safari or Chrome.'],
};
let phase: 'checking' | 'submitting' | 'ready' | 'failed' = 'checking';
let widgetId: string;
let retried = false;
let timer = window.setTimeout(() => fail('verify'), 90000);
function fail(reason: keyof typeof errors) {
    if (phase === 'ready') return;
    phase = 'failed';
    clearTimeout(timer);
    [statusText.textContent, detail.textContent] = errors[reason];
    spinner.hidden = true;
    help.hidden = false;
    retry.hidden = false;
    widget.hidden = true;
}
retry.onclick = () => location.reload();
async function verified(token: string) {
    if (phase !== 'checking') return;
    phase = 'submitting';
    spinner.hidden = false;
    clearTimeout(timer);
    widget.hidden = true;
    statusText.textContent = 'Getting your invite…';
    try {
        const response = await fetch('https://uopaisociety-join.uopaisociety.workers.dev/join', {
            method: 'POST',
            headers: { Accept: 'application/json' },
            redirect: 'error',
            credentials: 'omit',
            body: new URLSearchParams({ 'cf-turnstile-response': token, ref: source }),
            signal: AbortSignal.timeout(15000),
        });
        const data = await response.json();
        if (phase !== 'submitting') return;
        // A rejected token cannot be reused. Allow one fresh challenge, never a retry loop.
        if (response.status === 403 && data.error === 'verify' && !retried && widgetId) {
            retried = true;
            phase = 'checking';
            widget.hidden = false;
            statusText.textContent = 'Checking again…';
            detail.textContent = 'We’ll open WhatsApp as soon as you’re ready.';
            timer = window.setTimeout(() => fail('verify'), 90000);
            (window as any).turnstile.reset(widgetId);
            return;
        }
        if (!response.ok)
            return fail(
                data.error === 'busy' ? 'busy' : data.error === 'verify' ? 'verify' : 'offline',
            );
        if (
            typeof data.url !== 'string' ||
            !/^https:\/\/chat\.whatsapp\.com\/[a-zA-Z0-9_-]{16,40}$/.test(data.url)
        )
            return fail('offline');
        phase = 'ready';
        openApp.href = data.url;
        statusText.textContent = 'Opening WhatsApp…';
        detail.hidden = true;
        // Some in-app browsers need a user gesture to launch WhatsApp.
        window.setTimeout(() => {
            spinner.hidden = true;
            statusText.textContent = 'Your invite is ready';
            openApp.hidden = false;
        }, 1800);
        location.assign(data.url);
    } catch {
        fail('offline');
    }
}
// Short-lived, shared across reloads and tabs. Storage may be disabled in in-app browsers.
function joinSession() {
    const key = 'society-join';
    const now = Date.now();
    const fresh = crypto.randomUUID();
    try {
        const [id, expires] = (localStorage.getItem(key) || '').split(':');
        if (/^[a-f0-9-]{36}$/.test(id) && Number(expires) > now && Number(expires) <= now + 600000) return id;
        localStorage.setItem(key, fresh + ':' + (now + 600000));
    } catch {
        // Continue with a one-page identifier.
    }
    return fresh;
}
const script = document.createElement('script');
script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
script.onerror = () => fail('verify');
script.onload = () => {
    try {
        widgetId = (window as any).turnstile.render('#verify', {
            sitekey: '0x4AAAAAAGmzQBQbeuoRDJHV',
            action: 'join',
            cData: joinSession(),
            appearance: 'interaction-only',
            size: innerWidth < 350 ? 'compact' : 'flexible',
            callback: verified,
            'before-interactive-callback': () => {
                if (phase !== 'checking') return;
                spinner.hidden = true;
                statusText.textContent = 'One quick check before you join';
                detail.textContent = 'Complete the step below to open WhatsApp.';
            },
            'error-callback': () => fail('verify'),
            'timeout-callback': () => fail('verify'),
            'expired-callback': () => {
                if (phase === 'checking') fail('verify');
            },
        });
    } catch {
        fail('verify');
    }
};
document.head.appendChild(script);
export {};
