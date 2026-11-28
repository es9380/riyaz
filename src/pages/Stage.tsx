import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { getPendingStage } from "../state";

/* Thin React bridge around core/engine.js.
   Renders an empty <div id="view"> with zero React children so engine.js
   owns its DOM, Paper View, Zen Mode, timer pill, and scoring 100% untouched. */
export default function Stage() {
  const hostRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const host = hostRef.current;
    const cfg = getPendingStage();
    if (!host || !cfg) {
      navigate("/arena", { replace: true });
      return;
    }

    let cancelled = false;
    let stageActive = true;

    import("core/engine.js")
      .then(({ openStage }) => {
        if (cancelled) return;
        const userDone = cfg.onDone;
        openStage({
          ...cfg,
          onDone: (entry: unknown) => {
            stageActive = false;
            if (typeof userDone === "function") userDone(entry);
          },
        });
      })
      .catch((err) => {
        console.error("Stage failed to load", err);
      });

    return () => {
      cancelled = true;
      if (stageActive) {
        window.dispatchEvent(new CustomEvent("ts:leave-stage"));
      }
      if (host) host.innerHTML = "";
    };
  }, [navigate]);

  return <div ref={hostRef} id="view" className="view-stage" />;
}
