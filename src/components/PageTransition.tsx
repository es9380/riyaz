import React, { useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useLocation } from "react-router-dom";

export default function PageTransition({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const isStage = pathname.startsWith("/play");

  useEffect(() => {
    if (!isStage) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    }
  }, [pathname, isStage]);

  /* Typing stage owns its own DOM (#view) and geometry — never wrap it in an exit animation. */
  if (isStage) {
    return <>{children}</>;
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={pathname}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.2, ease: [0.22, 0.9, 0.3, 1] }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
