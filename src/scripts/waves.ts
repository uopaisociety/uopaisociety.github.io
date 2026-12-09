// A ribbon drawn from parallel curves, echoing the Society's wave mark.
const canvas = document.querySelector('canvas')!;
const ctx = canvas.getContext('2d');
if (ctx) {
    const draw = () => {
        const w = canvas.clientWidth,
            h = canvas.clientHeight;
        if (!w || !h) return;
        const ratio = Math.min(devicePixelRatio, 2);
        canvas.width = w * ratio;
        canvas.height = h * ratio;
        ctx.setTransform((w * ratio) / 800, 0, 0, (h * ratio) / 700, 0, 0);
        const ink = ctx.createLinearGradient(0, 0, 800, 0);
        ink.addColorStop(0, 'rgba(247,245,240,0)');
        ink.addColorStop(0.23, 'rgba(247,245,240,.65)');
        ink.addColorStop(0.65, 'rgba(247,245,240,.98)');
        ink.addColorStop(1, 'rgba(247,245,240,.54)');
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 88; i++) {
            const t = i / 87;
            ctx.beginPath();
            ctx.moveTo(-5, 445 + 135 * t);
            ctx.bezierCurveTo(190, 590 - 435 * t, 260, 70 + 720 * t, 450, 315 + 110 * t);
            ctx.bezierCurveTo(590, 495 - 760 * t, 655, 515 - 455 * t, 870, 95 + 380 * t);
            ctx.stroke();
        }
    };
    new ResizeObserver(draw).observe(canvas);
}
export {};
