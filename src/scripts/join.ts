const statusText = document.querySelector<HTMLElement>('#join-status')!;
const retry = document.querySelector<HTMLButtonElement>('#retry')!;
const openApp = document.querySelector<HTMLAnchorElement>('#open-app')!;
const ref = new URLSearchParams(location.search).get('ref') || '';
const source = ['instagram', 'linktree', 'upsu', 'luma', 'qr', 'website'].includes(ref)
    ? ref
    : 'direct';
const errors = {
    busy: 'Too many attempts. Wait a minute and try again.',
    offline: 'WhatsApp sign-ups are temporarily paused. Try again shortly or email us.',
    verify: 'The browser check could not finish. Try opening this page in Safari or Chrome.',
};
let phase: 'checking' | 'submitting' | 'ready' | 'failed' = 'checking';
const timer = window.setTimeout(() => fail('verify'), 90000);
function fail(reason: keyof typeof errors) {
    if (phase === 'ready') return;
    phase = 'failed';
    clearTimeout(timer);
    statusText.textContent = errors[reason];
    retry.hidden = false;
    document.querySelector<HTMLElement>('#verify')!.hidden = true;
}
retry.onclick = () => location.reload();
async function verified(token: string) {
    if (phase !== 'checking') return;
    phase = 'submitting';
    clearTimeout(timer);
    statusText.textContent = 'Finding the current WhatsApp invite…';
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
        openApp.hidden = false;
        statusText.textContent = 'If WhatsApp doesn’t open automatically, tap the button below.';
        location.assign(data.url);
    } catch {
        fail('offline');
    }
}
const script = document.createElement('script');
script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
script.onerror = () => fail('verify');
script.onload = () => {
    try {
        (window as any).turnstile.render('#verify', {
            sitekey: '0x4AAAAAAGmzQBQbeuoRDJHV',
            action: 'join',
            appearance: 'interaction-only',
            size: innerWidth < 350 ? 'compact' : 'flexible',
            callback: verified,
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
