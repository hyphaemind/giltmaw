const clamp = n => Math.max(0, Math.min(1, n));
const mix = (a, b, k) => a + (b - a) * k;
function drawStar(ctx, x, y, r, color, opacity = 1) {
    ctx.save();
    ctx.globalAlpha = clamp(opacity);
    ctx.fillStyle = color;
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * .12, -r * .12, r * .73, 0);
    ctx.quadraticCurveTo(r * .14, r * .15, 0, r);
    ctx.quadraticCurveTo(-r * .16, r * .1, -r * .73, 0);
    ctx.quadraticCurveTo(-r * .1, -r * .14, 0, -r);
    ctx.fill();
    ctx.restore();
  }
