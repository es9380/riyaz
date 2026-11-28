import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { motion } from "motion/react";
import { Icon, IconName } from "./Icon";

export interface NavItem {
  to: string;
  key: string;
  label: string;
  icon: IconName;
}

const NAV_ITEMS: NavItem[] = [
  { to: "/", key: "home", label: "Home", icon: "home" },
  { to: "/arena", key: "arena", label: "Exams", icon: "target" },
  { to: "/studio", key: "studio", label: "Drills", icon: "keyboard" },
  { to: "/vocab", key: "vocab", label: "Vocab", icon: "book" },
  { to: "/progress", key: "progress", label: "Progress", icon: "chart" },
];

export function activeNavKey(pathname: string): string {
  if (pathname === "/" || pathname === "") return "home";
  if (
    pathname.startsWith("/arena") ||
    pathname.startsWith("/hub") ||
    pathname.startsWith("/play")
  ) {
    return "arena";
  }
  if (pathname.startsWith("/studio")) return "studio";
  if (pathname.startsWith("/vocab")) return "vocab";
  if (pathname.startsWith("/progress")) return "progress";
  return "home";
}

function preloadRoute(key: string) {
  if (key === "studio" || key === "vocab") {
    import("data/warmups.js").catch(() => {});
    import("data/drills.js").catch(() => {});
  } else if (key === "arena") {
    import("data/exams.js").catch(() => {});
  }
}

interface NavbarProps {
  drawerOpen: boolean;
  onNavigate?: () => void;
}

export default function Navbar({ drawerOpen, onNavigate }: NavbarProps) {
  const { pathname } = useLocation();
  const activeKey = activeNavKey(pathname);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  return (
    <nav
      className={`main-nav${drawerOpen ? " open" : ""}`}
      id="mainNav"
      aria-label="Main"
      onMouseLeave={() => setHoveredKey(null)}
    >
      {NAV_ITEMS.map((item) => {
        const isActive = item.key === activeKey;
        const isHovered = item.key === hoveredKey && !isActive;
        return (
          <NavLink
            key={item.key}
            to={item.to}
            data-nav={item.key}
            aria-current={isActive ? "page" : undefined}
            onClick={onNavigate}
            onMouseEnter={() => {
              setHoveredKey(item.key);
              preloadRoute(item.key);
            }}
            onFocus={() => preloadRoute(item.key)}
            className="nav-link-pill"
          >
            {isHovered && (
              <motion.span
                className="nav-hover-bg"
                layoutId="nav-hover-pill"
                transition={{ type: "spring", stiffness: 500, damping: 36 }}
                aria-hidden="true"
              />
            )}
            {isActive && (
              <motion.span
                className="nav-pill-bg"
                layoutId="nav-active-pill"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
                aria-hidden="true"
              />
            )}
            <motion.span
              className="nav-pill-inner"
              animate={{
                y: hoveredKey === item.key && !isActive ? -1 : 0,
              }}
              transition={{ type: "spring", stiffness: 460, damping: 24 }}
            >
              <Icon name={item.icon} size={15} className="nav-ico" />
              <span>{item.label}</span>
            </motion.span>
          </NavLink>
        );
      })}
    </nav>
  );
}
