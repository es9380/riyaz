import { useEffect, useState } from "react";

/* HOME_TAGLINES — Riyaz's own home taglines, carried over from the
   production home (features/home.js) and the approved refined-v2 demo.
   Rotation: every 15s, never repeating the current line back-to-back.
   Reduced motion: the first tagline stays static, no rotation. */
export const HOME_TAGLINES = [
  "Type fast. Get selected.",
  "Your speed. Your selection.",
  "Train your fingers. Earn your uniform.",
  "Every keystroke closer to the uniform.",
  "Type your way to the merit list.",
  "Merit lists are typed, not wished for.",
  "Practice like it's the real exam.",
  "Where practice becomes selection.",
  "One passage a day keeps failure away.",
  "Practise today. Parade tomorrow.",
  "Accuracy. Speed. Selection.",
  "Type the exam before the exam.",
  "Dream of the uniform? Type for it.",
  "The keyboard is your exam hall.",
  "Your name belongs in that list. Type it there.",
  "Real passages. Real pressure. Real results.",
  "Fast fingers. Honest results.",
  "Type. Test. Improve. Repeat.",
  "Speed is a skill. Build it daily.",
  "From the first keystroke to the final merit list.",
];

const ROTATE_MS = 15000;
const SWAP_MS = 400;

export default function RotatingTagline() {
  const [idx, setIdx] = useState(0);
  const [swapping, setSwapping] = useState(false);
  const [reduced] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    if (reduced) return;
    let swapTimer: number | null = null;
    const rotate = window.setInterval(() => {
      setSwapping(true);
      swapTimer = window.setTimeout(() => {
        setIdx((cur) => {
          let next = cur;
          while (next === cur) next = Math.floor(Math.random() * HOME_TAGLINES.length);
          return next;
        });
        setSwapping(false);
      }, SWAP_MS);
    }, ROTATE_MS);
    return () => {
      window.clearInterval(rotate);
      if (swapTimer) window.clearTimeout(swapTimer);
    };
  }, [reduced]);

  if (reduced) {
    return <h1 className="hero-tagline">{HOME_TAGLINES[0]}</h1>;
  }

  return (
    <div className="tagline-slot">
      <h1
        key={idx}
        className={`hero-tagline${swapping ? " swap-out" : ""}`}
        aria-live="off"
      >
        {HOME_TAGLINES[idx].split(/\s+/).map((word, wi) => (
          <span key={wi}>
            <span className="tag-w">
              <span className="tag-wi" style={{ ["--i" as string]: wi }}>
                {word}
              </span>
            </span>{" "}
          </span>
        ))}
      </h1>
    </div>
  );
}
