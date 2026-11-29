import { useEffect, useRef } from "react";

export interface CountItem {
  to: number;
  label: string;
}

/* Exam-wise count-up strip from the approved refined-v2 home.
   Counts animate once when the strip first scrolls into view
   (ease-out cubic, ~1.4s, en-IN grouping). Reduced motion (or no
   IntersectionObserver): final values are shown immediately. */
export default function CountUpStrip({ items }: { items: CountItem[] }) {
  const stripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const els = Array.from(strip.querySelectorAll<HTMLElement>(".count-num"));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const setFinal = () =>
      els.forEach((el) => {
        el.textContent = Number(el.dataset.to || 0).toLocaleString("en-IN");
      });

    if (reduced || !("IntersectionObserver" in window)) {
      setFinal();
      return;
    }

    let done = false;
    const runAll = () => {
      if (done) return;
      done = true;
      els.forEach((el) => {
        const to = Number(el.dataset.to || 0);
        const t0 = performance.now();
        const dur = 1400;
        const tick = (now: number) => {
          const p = Math.min(1, (now - t0) / dur);
          const e = 1 - Math.pow(1 - p, 3);
          el.textContent = Math.round(to * e).toLocaleString("en-IN");
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    };

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            runAll();
            io.disconnect();
          }
        });
      },
      { threshold: 0.3 }
    );
    io.observe(strip);
    return () => io.disconnect();
  }, [items]);

  return (
    <div ref={stripRef} className="count-strip" role="list" aria-label="Mocks by exam">
      {items.map((item) => (
        <div key={item.label} className="count-stat" role="listitem">
          <b>
            <span className="count-num num" data-to={item.to}>
              0
            </span>
          </b>
          <span className="count-lbl">{item.label}</span>
        </div>
      ))}
    </div>
  );
}
