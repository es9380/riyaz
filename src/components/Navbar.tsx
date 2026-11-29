import { NavLink, useLocation } from "react-router-dom";

export interface NavItem {
  to: string;
  key: string;
  label: string;
}

const NAV_ITEMS: NavItem[] = [
  { to: "/", key: "home", label: "Home" },
  { to: "/arena", key: "arena", label: "Exams" },
  { to: "/studio", key: "studio", label: "Drills" },
  { to: "/progress", key: "progress", label: "Results" },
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
  if (key === "studio") {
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
            onMouseEnter={() => preloadRoute(item.key)}
            onFocus={() => preloadRoute(item.key)}
            className="nav-link-pill"
          >
            <span className="nav-link-inner">{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
