import { useEffect, useRef } from "react";

interface ParticleGlobeProps {
  hostRef: React.RefObject<HTMLElement | null>;
}

export default function ParticleGlobe({ hostRef }: ParticleGlobeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const N = 720;
    const pts: Array<[number, number, number, number]> = [];
    const GA = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const th = GA * i;
      pts.push([Math.cos(th) * r, y, Math.sin(th) * r, i % 5]);
    }

    let W = 0;
    let H = 0;
    let R = 0;
    let ang = 0;
    let tilt = 0.16;
    let targetTilt = 0.16;
    let visible = true;
    let isLight = document.documentElement.dataset.theme === "light";

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = cv.clientWidth;
      H = cv.clientHeight;
      if (!W || !H) return;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      R = Math.min(W * 0.44, 370);
    };

    const draw = () => {
      if (!W || !H) return;
      ctx.clearRect(0, 0, W, H);
      const cx = W / 2;
      const cy = H - R * 0.06;

      /* Crisp orbital horizon ring + radial glow */
      const glow = ctx.createRadialGradient(cx, cy, R * 0.25, cx, cy, R * 1.28);
      if (isLight) {
        glow.addColorStop(0, "rgba(99,102,241,0.03)");
        glow.addColorStop(0.72, "rgba(79,70,229,0.11)");
        glow.addColorStop(0.92, "rgba(217,119,6,0.18)");
        glow.addColorStop(1, "rgba(217,119,6,0)");
      } else {
        glow.addColorStop(0, "rgba(217,119,6,0)");
        glow.addColorStop(0.75, "rgba(217,119,6,0.11)");
        glow.addColorStop(0.92, "rgba(255,176,32,0.22)");
        glow.addColorStop(1, "rgba(255,176,32,0)");
      }
      ctx.fillStyle = glow;
      ctx.fillRect(cx - R * 1.35, cy - R * 1.35, R * 2.7, R * 2.7);

      /* Subtle outer ring arc */
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.01, Math.PI, Math.PI * 2);
      ctx.strokeStyle = isLight ? "rgba(79,70,229,0.20)" : "rgba(255,176,32,0.16)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const ct = Math.cos(tilt);
      const st = Math.sin(tilt);

      for (const [x, y, z, band] of pts) {
        const rx = x * ca + z * sa;
        const rz0 = -x * sa + z * ca;
        const ry = y * ct - rz0 * st;
        const rz = y * st + rz0 * ct;

        const sx = cx + rx * R;
        const sy = cy + ry * R * 0.98;
        if (sy < -8) continue;

        const depth = (rz + 1) / 2;
        if (isLight) {
          const a = 0.24 + depth * 0.62;
          const rad = 0.95 + depth * 1.4;
          ctx.beginPath();
          ctx.arc(sx, sy, rad, 0, 6.2832);
          ctx.fillStyle =
            band === 0
              ? `rgba(194,85,10,${a.toFixed(3)})`
              : `rgba(55,48,163,${(a * 0.92).toFixed(3)})`;
          ctx.fill();
        } else {
          const a = 0.14 + depth * 0.58;
          ctx.beginPath();
          ctx.arc(sx, sy, 0.75 + depth * 1.25, 0, 6.2832);
          ctx.fillStyle = `rgba(255,${Math.round(168 + depth * 42)},64,${a.toFixed(3)})`;
          ctx.fill();
        }
      }

      /* Constellation accent lines & nodes */
      ctx.strokeStyle = isLight ? "rgba(55,48,163,0.18)" : "rgba(241,242,251,0.13)";
      ctx.lineWidth = 1;
      const lines: Array<[number, number, number, number]> = [
        [0.06, 0.16, 0.34, 0.04],
        [0.96, 0.12, 0.70, 0.30],
        [0.12, 0.36, 0.30, 0.22],
      ];
      for (const [x1, y1, x2, y2] of lines) {
        ctx.beginPath();
        ctx.moveTo(x1 * W, y1 * H);
        ctx.lineTo(x2 * W, y2 * H);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x2 * W, y2 * H, 2.4, 0, 6.2832);
        ctx.fillStyle = isLight ? "rgba(194,85,10,0.85)" : "rgba(255,176,32,0.8)";
        ctx.fill();
      }
    };

    size();
    if (reduced) {
      draw();
      return;
    }

    const onMove = (e: PointerEvent) => {
      const ny = e.clientY / window.innerHeight - 0.5;
      targetTilt = 0.16 + ny * 0.28;
    };
    window.addEventListener("resize", size);
    window.addEventListener("pointermove", onMove, { passive: true });

    const themeObs = new MutationObserver(() => {
      isLight = document.documentElement.dataset.theme === "light";
      draw();
    });
    themeObs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    let io: IntersectionObserver | null = null;
    if (hostRef.current) {
      io = new IntersectionObserver(
        (entries) => {
          visible = entries[0]?.isIntersecting ?? true;
        },
        { threshold: 0.02 }
      );
      io.observe(hostRef.current);
    }

    let alive = true;
    let raf = 0;
    const frame = () => {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) return;
      ang += 0.0018;
      tilt += (targetTilt - tilt) * 0.05;
      draw();
    };
    raf = requestAnimationFrame(frame);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", size);
      window.removeEventListener("pointermove", onMove);
      themeObs.disconnect();
      if (io) io.disconnect();
    };
  }, [hostRef]);

  return <canvas ref={canvasRef} className="hero-globe" aria-hidden="true" />;
}
