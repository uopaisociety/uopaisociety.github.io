import { rear, neurons } from './network-paths.json';
// Both canvases share the SVG coordinate system. The static layers also work without JS.
function animateNetwork() {
    const layer = document.querySelector('.rear'),
        under = layer.getContext('2d');
    const canvas = document.querySelector('.signals'),
        ctx = canvas.getContext('2d');
    if (!ctx || !under) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    let frame,
        last = 0,
        t = 0,
        next = 0,
        previous = -1,
        active = [],
        visible = true;
    const pulsePaths = rear.map((coords, i) => {
        const path = new Path2D();
        for (let j = 0; j < coords.length; j += 2) {
            const x = coords[j],
                y = coords[j + 1];
            path.moveTo(x + 4.65, y);
            path.arc(x, y, 4.65, 0, Math.PI * 2);
        }
        return { path, peak: 0.86, period: 3300 + ((i * 673) % 1800), offset: (i * 0.618034) % 1 };
    });
    const hubs = neurons.map((routes) => ({
        routes,
        x: routes[0][0][0],
        y: routes[0][0][1],
        fired: -2000,
    }));
    const artwork = canvas.closest('.network');
    let finger = null,
        lastInput = -1000;
    function interact(e) {
        if (!e.isPrimary || reduced.matches || document.hidden || !visible) return;
        const touch = e.pointerType === 'touch';
        if (touch && e.type !== 'pointerdown' && finger?.id !== e.pointerId) return;
        const rect = canvas.getBoundingClientRect();
        const x = ((e.clientX - rect.left) * 2640) / rect.width,
            y = ((e.clientY - rect.top) * 1760) / rect.height;
        if (x < 0 || x > 2640 || y < 0 || y > 1760) {
            finger = null;
            return;
        }
        const sweep = touch && e.type === 'pointermove' && finger;
        const dx = sweep ? x - finger.x : 0,
            dy = sweep ? y - finger.y : 0;
        if (sweep && Math.hypot(dx, dy) < 38) return;
        const now = e.timeStamp;
        if (e.type !== 'pointerdown' && now - lastInput < (touch ? 65 : 120)) return;
        if (touch) finger = { id: e.pointerId, x, y };
        const nearby = hubs
            .map((h) => ({ h, d: Math.hypot(x - h.x, y - h.y) }))
            .filter(({ h, d }) => d < (touch ? 385 : 240) && now - h.fired > (touch ? 350 : 950))
            .sort((a, b) => a.d - b.d);
        const hub = nearby[0]?.h;
        if (!hub || active.length >= 16) return;
        hub.fired = now;
        lastInput = now;
        // Light paths already in the drawing. A sweep favours branches pointing with the finger.
        const routes = hub.routes
            .map((line) => {
                const [a, b] = line[Math.min(12, line.length - 1)];
                const alignment =
                    ((a - hub.x) * dx + (b - hub.y) * dy) / (Math.hypot(a - hub.x, b - hub.y) || 1);
                return { line, score: sweep ? alignment : Math.random() };
            })
            .sort((a, b) => b.score - a.score);
        const used = new Set();
        for (const { line } of routes) {
            const direction = line[1].join(',');
            if (used.has(direction)) continue;
            used.add(direction);
            active.push({
                line,
                start: t + (used.size - 1) * 48,
                step: sweep ? 17 : 21,
                hub: 0,
                triggered: true,
            });
            if (used.size === 2) break;
        }
    }
    const endGesture = () => {
        finger = null;
    };
    artwork.addEventListener('pointerdown', interact, { passive: true });
    artwork.addEventListener('pointermove', interact, { passive: true });
    for (const event of ['pointercancel', 'pointerup', 'pointerleave'])
        artwork.addEventListener(event, endGesture, { passive: true });
    window.addEventListener('blur', endGesture);
    function drawBranches() {
        under.save();
        under.fillStyle = '#f7f5f0';
        for (const { path, peak, period, offset } of pulsePaths) {
            const phase = (offset + t / period) % 1;
            if (phase > 0.52) continue;
            under.globalAlpha = peak * Math.sin((phase * Math.PI) / 0.52) ** 2;
            under.fill(path);
        }
        under.restore();
    }
    function size() {
        const w = canvas.clientWidth,
            h = canvas.clientHeight,
            dpr = Math.min(devicePixelRatio, 2);
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        layer.width = canvas.width;
        layer.height = canvas.height;
        under.setTransform(canvas.width / 2640, 0, 0, canvas.height / 1760, 0, 0);
        ctx.setTransform(canvas.width / 2640, 0, 0, canvas.height / 1760, 0, 0);
    }
    function spark(x, y, r, a) {
        const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
        glow.addColorStop(0, 'rgba(255,252,235,' + a + ')');
        glow.addColorStop(0.23, 'rgba(255,249,222,' + a * 0.7 + ')');
        glow.addColorStop(1, 'rgba(247,245,240,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    function emit(start) {
        let id;
        do {
            id = Math.floor(Math.random() * neurons.length);
        } while (id === previous);
        previous = id;
        const routes = neurons[id],
            from = pick(routes),
            to = pick(routes.filter((b) => b[1][0] !== from[1][0] || b[1][1] !== from[1][1]));
        if (!to) return;
        const line = from.slice().reverse().concat(to.slice(1));
        active.push({ line, start, step: 26 + Math.random() * 10, hub: from.length - 1 });
    }
    function draw(now) {
        const dt = Math.min(50, now - last);
        t += dt;
        last = now;
        if (t >= next) {
            emit(t);
            next = t + 1050 + Math.random() * 920;
        }

        under.clearRect(0, 0, 2640, 1760);
        ctx.clearRect(0, 0, 2640, 1760);
        drawBranches();
        active = active.filter(({ line, start, step, hub, triggered }) => {
            const pos = (t - start) / step,
                end = line.length - 1;
            if (pos < 0) return true;
            if (pos > end + 1) return false;
            const alpha = Math.max(0, Math.min(1, pos / 5, (end - pos) / 5));
            const idx = Math.max(0, Math.min(end - 1, Math.floor(pos))),
                f = pos - idx;
            const x = line[idx][0] * (1 - f) + line[idx + 1][0] * f,
                y = line[idx][1] * (1 - f) + line[idx + 1][1] * f;
            const bloom = Math.exp(-Math.pow((pos - hub) / 4, 2));
            spark(line[hub][0], line[hub][1], 49, bloom * 0.32);
            ctx.lineCap = 'round';
            for (let j = 1; j <= 6 && idx >= j; j++) {
                ctx.strokeStyle =
                    'rgba(255,251,229,' + alpha * (triggered ? 0.95 : 0.54) * (1 - j / 7) + ')';
                ctx.lineWidth = 8 - j;
                ctx.beginPath();
                ctx.moveTo(...line[idx - j]);
                ctx.lineTo(...line[idx - j + 1]);
                ctx.stroke();
            }
            spark(x, y, triggered ? 47 : 40, alpha * (triggered ? 0.65 : 0.42));
            ctx.fillStyle = 'rgba(247,245,240,' + alpha * 0.76 + ')';
            ctx.beginPath();
            ctx.arc(x, y, (triggered ? 11 : 8) + 2 * bloom, 0, Math.PI * 2);
            ctx.fill();
            return true;
        });
        frame = requestAnimationFrame(draw);
    }
    function sync() {
        cancelAnimationFrame(frame);
        under.clearRect(0, 0, 2640, 1760);
        ctx.clearRect(0, 0, 2640, 1760);
        if (reduced.matches || document.hidden || !visible) {
            endGesture();
            return;
        }
        last = performance.now();
        frame = requestAnimationFrame(draw);
    }
    size();
    new ResizeObserver(size).observe(canvas);
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        sync();
    }).observe(canvas);
    reduced.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    next = 900;
    emit(-350);
    sync();
}
animateNetwork();
