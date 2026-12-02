import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Navbar from "./Navbar";
import ThemeToggle from "./ThemeToggle";
import QuickSettings from "./QuickSettings";
import AmbientBackground from "./AmbientBackground";
import { Icon } from "./Icon";
import { setPendingStage } from "../state";
import { useAuth } from "../cloud/auth";

export default function Layout({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, name } = useAuth();
  const isStage = pathname.startsWith("/play");
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
    if (!isStage) {
      setPendingStage(null);
    }
  }, [pathname, isStage]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDrawerOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const accountLabel = user
    ? (name || "").trim().split(/\s+/)[0] ||
      (user.email || "").split("@")[0] ||
      "Account"
    : "";
  const accountInitial = (name || user?.email || "?").trim().charAt(0).toUpperCase();

  return (
    <div className="app-shell">
      {!isStage && <AmbientBackground />}

      <a className="skip-link" href="#mainContent">
        Skip to main content
      </a>

      <header className="site-header">
        <div className="header-in">
          <Link className="brand" to="/" aria-label="TypeSetu — home">
            TypeSetu
            <span className="brand-dot" aria-hidden="true">
              .
            </span>
          </Link>

          <Navbar drawerOpen={drawerOpen} onNavigate={() => setDrawerOpen(false)} />

          <div className="header-actions">
            <div className="account-wrap">
              {user ? (
                <button
                  className="account-btn"
                  id="signInBtn"
                  type="button"
                  aria-label={`Account — ${accountLabel}. Open menu`}
                  onClick={() => {
                    setDrawerOpen(false);
                    navigate("/menu");
                  }}
                >
                  <span className="account-avatar" aria-hidden="true">
                    {accountInitial}
                  </span>
                  <span>{accountLabel}</span>
                </button>
              ) : (
                <Link
                  className="account-btn"
                  id="signInBtn"
                  to="/signin"
                  onClick={() => setDrawerOpen(false)}
                >
                  <Icon name="user" size={15} className="nav-ico" />
                  <span>Sign in</span>
                </Link>
              )}
            </div>

            <QuickSettings />
            <ThemeToggle />

            <button
              className="icon-btn menu-toggle"
              id="menuToggle"
              type="button"
              aria-label={drawerOpen ? "Close menu" : "Open menu"}
              aria-expanded={drawerOpen}
              aria-controls="mainNav"
              onClick={(e) => {
                e.stopPropagation();
                setDrawerOpen((v) => !v);
              }}
            >
              <Icon name={drawerOpen ? "close" : "menu"} size={17} />
            </button>
          </div>
        </div>
      </header>

      <main id="mainContent" className={`app-main${isStage ? " is-stage" : ""}`}>
        {children}
      </main>

      {!isStage && (
        <footer className="site-footer">
          <div className="footer-in">
            <span className="foot-brand">
              <strong>TypeSetu</strong>
              <span>Roz ka riyaz. Pakki selection.</span>
            </span>
            <span>Your results stay on your device · Sign in to sync across devices</span>
          </div>
          <div className="foot-big" aria-hidden="true">TypeSetu.</div>
        </footer>
      )}
    </div>
  );
}
