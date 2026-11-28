import { motion, AnimatePresence } from "motion/react";
import { Icon } from "./Icon";
import { useTheme } from "../state";

export default function ThemeToggle() {
  const [theme, toggle] = useTheme();
  const isLight = theme === "light";

  return (
    <motion.button
      id="themeToggle"
      type="button"
      className="theme-toggle"
      onClick={toggle}
      whileHover={{ scale: 1.07 }}
      whileTap={{ scale: 0.92 }}
      aria-label={isLight ? "Switch to dark theme" : "Switch to light theme"}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          initial={{ opacity: 0, rotate: -35, scale: 0.7 }}
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          exit={{ opacity: 0, rotate: 35, scale: 0.7 }}
          transition={{ duration: 0.18 }}
          style={{ display: "grid", placeItems: "center" }}
        >
          <Icon name={isLight ? "moon" : "sun"} size={17} />
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}
