// Canvas confetti and a small spark burst, with no dependencies.
// Both do nothing when the person prefers reduced motion.

const PALETTE = ["#f4b23e", "#f2668b", "#5ee0b5", "#ece9e2"];

function reducedMotion() {
  return typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

interface Particle {
  x: number; y: number; vx: number; vy: number;
  size: number; rotation: number; spin: number; color: string; life: number; shape: 0 | 1;
}

function runCanvas(particles: Particle[], gravity: number, durationMs: number) {
  const canvas = document.createElement("canvas");
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = window.innerWidth * ratio;
  canvas.height = window.innerHeight * ratio;
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, {
    position: "fixed", inset: "0", width: "100vw", height: "100vh", pointerEvents: "none", zIndex: "90",
  });
  document.body.appendChild(canvas);
  const context = canvas.getContext("2d");
  if (!context) {
    canvas.remove();
    return;
  }
  context.scale(ratio, ratio);
  const started = performance.now();
  let last = started;

  const frame = (now: number) => {
    const dt = Math.min(32, now - last) / 16.67;
    last = now;
    const elapsed = now - started;
    context.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (const p of particles) {
      p.vy += gravity * dt;
      p.vx *= 0.99;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.spin * dt;
      const fade = Math.max(0, 1 - elapsed / (durationMs * p.life));
      if (fade <= 0) continue;
      context.save();
      context.globalAlpha = fade;
      context.translate(p.x, p.y);
      context.rotate(p.rotation);
      context.fillStyle = p.color;
      if (p.shape === 0) context.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      else {
        context.beginPath();
        context.arc(0, 0, p.size / 3, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
    }
    if (elapsed < durationMs) requestAnimationFrame(frame);
    else canvas.remove();
  };
  requestAnimationFrame(frame);
}

/** A short burst of sparks from a point, e.g. a checkbox that was just ticked. */
export function sparkBurst(x: number, y: number, color: string) {
  if (reducedMotion()) return;
  const particles: Particle[] = Array.from({ length: 14 }, (_, i) => {
    const angle = (Math.PI * 2 * i) / 14 + Math.random() * 0.4;
    const speed = 2.2 + Math.random() * 2.4;
    return {
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1,
      size: 5 + Math.random() * 4, rotation: Math.random() * Math.PI, spin: (Math.random() - 0.5) * 0.4,
      color: i % 3 === 0 ? "#ece9e2" : color, life: 0.7 + Math.random() * 0.3, shape: i % 2 === 0 ? 0 : 1,
    };
  });
  runCanvas(particles, 0.12, 650);
}

/** The full-screen moment for finishing the day. */
export function confetti() {
  if (reducedMotion()) return;
  const width = window.innerWidth;
  const height = window.innerHeight;
  const particles: Particle[] = [];
  for (const side of [0, 1]) {
    for (let i = 0; i < 70; i++) {
      const angle = side === 0 ? -Math.PI / 3 - Math.random() * 0.5 : -Math.PI * 2 / 3 + Math.random() * 0.5;
      const speed = 9 + Math.random() * 9;
      particles.push({
        x: side === 0 ? -10 : width + 10, y: height * 0.75,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        size: 7 + Math.random() * 6, rotation: Math.random() * Math.PI, spin: (Math.random() - 0.5) * 0.3,
        color: PALETTE[(i + side) % PALETTE.length], life: 0.75 + Math.random() * 0.25,
        shape: Math.random() > 0.3 ? 0 : 1,
      });
    }
  }
  runCanvas(particles, 0.28, 2600);
}
