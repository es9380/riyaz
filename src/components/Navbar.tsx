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

interface NavbarProps {
  drawerOpen: boolean;
  onNavigate?: () => void;
}

export default function Navbar({ drawerOpen, onNavigate }: NavbarProps) {
  const { pathname } = useLocation();
  const activeKey = activeNavKey(pathname);

  return (
    <nav
      className={`main-nav${drawerOpen ? " open" : ""}`}
      id="mainNav"
      aria-label="Main"
    >
      {NAV_ITEMS.map((item) => {
        const isActive = item.key === activeKey;
        return (
          <NavLink
            key={item.key}
            to={item.to}
            data-nav={item.key}
            aria-current={isActive ? "page" : undefined}
            onClick={onNavigate}
            className="nav-link-pill"
          >
            {isActive && (
              <motion.span
                className="nav-pill-bg"
                layoutId="nav-active-pill"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
                aria-hidden="true"
              />
            )}
            <span className="nav-pill-inner">
              <Icon name={item.icon} size={15} className="nav-ico" />
              <span>{item.label}</span>
            </span>
          </NavLink>
        );
      })}
    </nav>
  );
}
