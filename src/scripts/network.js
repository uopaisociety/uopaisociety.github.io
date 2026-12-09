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
    const links = neurons.map((routes, id) => ({
        routes,
        id,
        x: routes[0][0][0],
        y: routes[0][0][1],
        weight: 0,
        target: 0,
        last: -2000,
    }));
    let px = 0,
        py = 0,
        mx = 0,
        my = 0;
    let releaseTimer;
    function leave() {
        clearTimeout(releaseTimer);
        for (const node of links) node.target = 0;
    }
    function point(e) {
        if (reduced.matches || document.hidden || !visible || !e.isPrimary) return;
        const touch = e.pointerType === 'touch';
        const rect = canvas.getBoundingClientRect();
        const x = ((e.clientX - rect.left) * 2640) / rect.width,
            y = ((e.clientY - rect.top) * 1760) / rect.height;
        leave();
        if (x < 0 || x > 2640 || y < 0 || y > 1760) return;
        if (!links.some((n) => n.weight > 0.01)) {
            mx = x;
            my = y;
        }
        px = x;
        py = y;
        const near = links
            .map((n) => ({ n, d: Math.hypot(n.x - x, n.y - y) }))
            .filter((a) => a.d < 465)
            .sort((a, b) => a.d - b.d)
            .slice(0, 3);
        for (const { n, d } of near) {
            n.target = Math.min(1, (465 - d) / 230);
            if ((d < 225 || (touch && n === near[0].n)) && t - n.last > (touch ? 450 : 1150)) {
                n.last = t;
                const used = new Set();
                for (const route of n.routes) {
                    const key = route[1].join(',');
                    if (used.has(key)) continue;
                    used.add(key);
                    active.push({
                        line: route,
                        step: 21,
                        start: t + 45 * (used.size - 1),
                        hub: 0,
                        triggered: true,
                    });
                    if (used.size === 3) break;
                }
            }
        }
    }
    // Let the browser own scrolling and zooming. Keep short taps visible after lift.
    window.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch') point(e);
    }, { passive: true });
    window.addEventListener('pointermove', point, { passive: true });
    window.addEventListener('pointerup', (e) => {
        if (e.pointerType === 'touch' && e.isPrimary) {
            clearTimeout(releaseTimer);
            releaseTimer = setTimeout(leave, 400);
        }
    }, { passive: true });
    window.addEventListener('pointercancel', leave, { passive: true });
    window.addEventListener('blur', leave);
    window.addEventListener('scroll', leave, { passive: true });
    document.documentElement.addEventListener('pointerleave', (e) => {
        if (e.pointerType !== 'touch') leave();
    });
    function drawBranches(dt) {
        under.save();
        under.fillStyle = '#f7f5f0';
        for (const { path, peak, period, offset } of pulsePaths) {
            const phase = (offset + t / period) % 1;
            if (phase > 0.52) continue;
            under.globalAlpha = peak * Math.sin((phase * Math.PI) / 0.52) ** 2;
            under.fill(path);
        }
        under.restore();
        const ease = 1 - Math.exp(-dt / 55);
        mx += (px - mx) * ease;
        my += (py - my) * ease;
        for (const n of links) {
            n.weight += (n.target - n.weight) * (1 - Math.exp(-dt / (n.target ? 95 : 160)));
            if (n.weight < 0.012) continue;
            const dx = mx - n.x,
                dy = my - n.y,
                len = Math.hypot(dx, dy),
                bend = (n.id % 2 ? 1 : -1) * 0.18;
            const scale = Math.max(0, 1 - 32 / Math.max(1, len));
            ctx.save();
            ctx.globalAlpha = n.weight;
            if (len > 36) {
                ctx.beginPath();
                ctx.moveTo(n.x, n.y);
                ctx.bezierCurveTo(
                    n.x + dx * 0.33 - dy * bend,
                    n.y + dy * 0.33 + dx * bend,
                    n.x + dx * 0.64 + dy * bend * 0.55,
                    n.y + dy * 0.64 - dx * bend * 0.55,
                    n.x + dx * scale,
                    n.y + dy * scale,
                );
                ctx.strokeStyle = 'rgba(247,245,240,.82)';
                ctx.lineWidth = 4.2;
                ctx.stroke();
            }
            ctx.beginPath();
            ctx.arc(n.x, n.y, 20 + 2 * Math.sin(t * 0.005), 0, Math.PI * 2);
            ctx.fillStyle = '#f7f5f0';
            ctx.fill();
            ctx.restore();
        }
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
        drawBranches(dt);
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
            leave();
            for (const n of links) n.weight = 0;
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
