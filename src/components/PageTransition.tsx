import React, { useEffect } from "react";
import { motion } from "motion/react";
import { useLocation } from "react-router-dom";

export default function PageTransition({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const isStage = pathname.startsWith("/play");

  useEffect(() => {
    if (!isStage) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    }
  }, [pathname, isStage]);

  /* Typing stage owns its own DOM (#view) and geometry — never wrap it. */
  if (isStage) {
    return <>{children}</>;
  }

  /* Instant mount on route change (no exit delay blocking rapid clicks between tabs). */
  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 0.9, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}
