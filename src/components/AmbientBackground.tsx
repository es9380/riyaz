import { useEffect, useRef } from "react";

export default function AmbientBackground() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    let nx = 50;
    let ny = 22;

    const onMove = (e: MouseEvent) => {
      nx = (e.clientX / window.innerWidth) * 100;
      ny = (e.clientY / window.innerHeight) * 100;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        el.style.setProperty("--ax", `${nx.toFixed(2)}%`);
        el.style.setProperty("--ay", `${ny.toFixed(2)}%`);
      });
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={ref} className="ambient-bg" aria-hidden="true">
      <div className="ambient-glow" />
      <div className="ambient-grid" />
    </div>
  );
}
