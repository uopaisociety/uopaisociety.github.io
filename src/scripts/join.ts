const statusText = document.querySelector<HTMLElement>('#join-status')!;
const retry = document.querySelector<HTMLButtonElement>('#retry')!;
const openApp = document.querySelector<HTMLAnchorElement>('#open-app')!;
const ref = new URLSearchParams(location.search).get('ref') || '';
const source = ['instagram', 'linktree', 'inbox', 'welcome_email', 'upsu', 'luma', 'qr', 'website'].includes(ref)
    ? ref
    : 'direct';
const detail = document.querySelector<HTMLElement>('#detail')!;
const spinner = document.querySelector<HTMLElement>('#spinner')!;
const help = document.querySelector<HTMLAnchorElement>('#help')!;
const widget = document.querySelector<HTMLElement>('#verify')!;
const form = document.querySelector<HTMLFormElement>('#email-form')!;
const input = document.querySelector<HTMLInputElement>('#uni-email')!;
const redeem = document.querySelector<HTMLButtonElement>('#redeem')!;
const receipt = new URLSearchParams(location.hash.slice(1)).get('invite');
const api = 'https://uopaisociety-join.uopaisociety.workers.dev/';
async function post(path: string, fields: Record<string,string>) {
    return fetch(api + path, {
        method:'POST', body:new URLSearchParams(fields), credentials:'omit', redirect:'error',
        referrerPolicy:'no-referrer', signal:AbortSignal.timeout(30000)
    });
}
form.onsubmit = async event => {
    event.preventDefault();
    help.hidden = true;
    const email = input.value.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{0,63}@(myport|port)\.ac\.uk$/.test(email) || email.includes('..') || email.includes('.@')) {
        detail.textContent='Use your @myport.ac.uk or @port.ac.uk email.';
        return;
    }
    const send = form.querySelector('button')!;
    if (send.disabled) return;
    send.disabled=true;
    detail.textContent='Sending your invite…';
    try {
        const response = await post('email',{email});
        if (response.status===429) {
            help.hidden = false;
            detail.textContent='Check your inbox or try again later.';
            return;
        }
        if(response.status!==202) throw Error();
        form.reset();
        form.hidden=true;
        retry.hidden=true;
        statusText.textContent='Check your inbox';
        detail.textContent='Your link works once and expires in 15 minutes. Check your junk folder too.';
    } catch {
        help.hidden = false;
        detail.textContent='We couldn’t confirm delivery. Check your inbox first.';
    } finally {send.disabled=false;}
};
function emailLanding(token: string) {
    history.replaceState(null,'',location.pathname);
    clearTimeout(timer);
    spinner.hidden=true;
    statusText.textContent='Your AI Society invite';
    detail.textContent='Tap below to use your one-time link.';
    redeem.hidden=false;
    delete document.documentElement.dataset.emailInvite;
    redeem.onclick=async ()=>{
        if (redeem.disabled) return;
        redeem.disabled=true;
        try {
            const response=await post('redeem',{token});
            if (response.status===410) {
                redeem.hidden=true;
                form.hidden = false;
                form.querySelector('button')!.textContent = 'Send me a new invite →';
                statusText.textContent = 'Let’s get you a fresh invite.';
                detail.textContent = 'Enter your university email and we’ll send you a new link.';
                return;
            }
            if (!response.ok) throw Error();
            const {url}=await response.json();
            if(typeof url!=='string'||!/^https:\/\/chat\.whatsapp\.com\/[a-zA-Z0-9_-]{16,40}$/.test(url)) throw Error();
            redeem.hidden=true;
            openApp.href=url;
            openApp.hidden=false;
            detail.textContent='Opening WhatsApp…';
            location.assign(url);
        } catch {
            detail.textContent='We couldn’t open your invite. Please try again.';
            redeem.disabled=false;
        }
    };
}
const errors = {
    busy: ['Let’s give it a minute', 'You can try again shortly.'],
    offline: ['Invite unavailable', 'Try again in a few minutes.'],
    verify: ['Let’s try that again', 'Try again or get a link by university email.'],
};
let phase: 'checking' | 'submitting' | 'ready' | 'email' | 'failed' = 'checking';
let widgetId: string;
let retried = false;
let timer = window.setTimeout(() => fail('verify'), 90000);
const emailOption = document.querySelector<HTMLButtonElement>('#use-email')!;
const started = performance.now();
let emailTimer: number;
function hideEmailOption() {
    clearTimeout(emailTimer);
    emailOption.hidden = true;
}
function offerEmail() {
    if (phase !== 'checking') return;
    emailOption.hidden = false;
    if (!spinner.hidden) detail.textContent = 'You can keep waiting or use your university email.';
}
function showEmail(required: boolean) {
    if (phase !== 'checking' && phase !== 'submitting') return;
    phase = 'email';
    clearTimeout(timer);
    stopProgress();
    hideEmailOption();
    widget.hidden = true;
    spinner.hidden = true;
    statusText.textContent = 'Get your invite by email';
    detail.textContent = 'Use your @myport.ac.uk or @port.ac.uk address.';
    form.hidden = false;
    retry.hidden = required;
    retry.textContent = 'Go back to the check';
    input.focus();
}
emailOption.onclick = () => showEmail(false);
let progressTimers: number[] = [];
function stopProgress() {
    for (const id of progressTimers) clearTimeout(id);
    progressTimers = [];
}
function startProgress() {
    stopProgress();
    const updates = [
        [8000, 'Still checking… Thanks for bearing with us.'],
        [20000, 'This is taking a little longer than usual. Keep this tab open.'],
    ] as const;
    // Count the whole wait, including any automatic retry.
    const elapsed = performance.now() - started;
    if (elapsed >= 30000) return offerEmail();
    emailTimer = window.setTimeout(offerEmail, 30000 - elapsed);
    for (const [delay, message] of updates) {
        if (delay <= elapsed) continue;
        progressTimers.push(window.setTimeout(() => {
            if (phase === 'checking' && !spinner.hidden) detail.textContent = message;
        }, delay - elapsed));
    }
}
function fail(reason: keyof typeof errors) {
    if (phase !== 'checking' && phase !== 'submitting') return;
    hideEmailOption();
    stopProgress();
    phase = 'failed';
    form.hidden = reason !== 'verify';
    clearTimeout(timer);
    [statusText.textContent, detail.textContent] = errors[reason];
    spinner.hidden = true;
    help.hidden = true;
    retry.hidden = false;
    widget.hidden = true;
}
retry.onclick = () => location.reload();
async function verified(token: string) {
    if (phase !== 'checking') return;
    stopProgress();
    hideEmailOption();
    phase = 'submitting';
    spinner.hidden = false;
    clearTimeout(timer);
    widget.hidden = true;
    delete widget.dataset.interactive;
    detail.textContent = 'Almost there… Getting your WhatsApp invite.';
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
        if (data.error === 'email_required') return showEmail(true);
        // A rejected token cannot be reused. Allow one fresh challenge, never a retry loop.
        if (response.status === 403 && data.error === 'verify' && !retried && widgetId) {
            retried = true;
            phase = 'checking';
            widget.hidden = false;
            detail.textContent = 'Checking again… Keep this tab open.';
            timer = window.setTimeout(() => fail('verify'), 90000);
            startProgress();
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
        detail.textContent = 'Opening WhatsApp…';
        // Some in-app browsers need a user gesture to launch WhatsApp.
        window.setTimeout(() => {
            spinner.hidden = true;
            statusText.textContent = 'Your invite is ready';
            detail.hidden = true;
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
    if (phase !== 'checking') return;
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
                stopProgress();
                spinner.hidden = true;
                widget.dataset.interactive = '';
                detail.textContent = 'Complete the step below to open WhatsApp.';
            },
            'error-callback': () => { if (phase === 'checking') fail('verify'); },
            'timeout-callback': () => { if (phase === 'checking') fail('verify'); },
            'expired-callback': () => {
                if (phase === 'checking') fail('verify');
            },
        });
    } catch {
        fail('verify');
    }
};
if (receipt) emailLanding(receipt);
else void (async () => {
    try {
        const response=await fetch(api+'mode',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(3000)});
        if(response.ok && (await response.json()).emailOnly===true) return showEmail(true);
    } catch { /* The Worker rechecks the policy before issuing any invite. */ }
    startProgress();
    document.head.appendChild(script);
})();
export {};
