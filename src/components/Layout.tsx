import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import Navbar from "./Navbar";
import ThemeToggle from "./ThemeToggle";
import QuickSettings from "./QuickSettings";
import AmbientBackground from "./AmbientBackground";
import { Icon } from "./Icon";
import { setPendingStage } from "../state";

export default function Layout({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const isStage = pathname.startsWith("/play");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [signOpen, setSignOpen] = useState(false);
  const signWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDrawerOpen(false);
    setSignOpen(false);
    if (!isStage) {
      setPendingStage(null);
    }
  }, [pathname, isStage]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (signOpen && signWrapRef.current && !signWrapRef.current.contains(e.target as Node)) {
        setSignOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSignOpen(false);
        setDrawerOpen(false);
      }
    };
    document.addEventListener("click", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [signOpen]);

  return (
    <div className="app-shell">
      {!isStage && <AmbientBackground />}

      <a className="skip-link" href="#mainContent">
        Skip to main content
      </a>

      <header className="site-header">
        <div className="header-in">
          <Link className="brand" to="/" aria-label="Riyaz — home">
            <span className="brand-mark" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            Riyaz
          </Link>

          <Navbar drawerOpen={drawerOpen} onNavigate={() => setDrawerOpen(false)} />

          <div className="header-actions">
            <div className="account-wrap" ref={signWrapRef}>
              <button
                className="account-btn"
                id="signInBtn"
                type="button"
                aria-expanded={signOpen}
                aria-controls="signInMenu"
                onClick={(e) => {
                  e.stopPropagation();
                  setDrawerOpen(false);
                  setSignOpen((v) => !v);
                }}
              >
                <Icon name="user" size={15} className="nav-ico" />
                <span>Sign in</span>
              </button>

              <AnimatePresence>
                {signOpen && (
                  <motion.div
                    className="account-pop"
                    id="signInMenu"
                    role="dialog"
                    aria-label="Account status"
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={{ duration: 0.16, ease: [0.22, 0.9, 0.3, 1] }}
                  >
                    <p className="account-pop-title">Accounts are coming soon</p>
                    <p className="account-pop-sub">
                      Cloud sync and profiles are on the way. For now, all results stay saved on
                      this device.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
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
                setSignOpen(false);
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
              <strong>Riyaz</strong>
              <span>Roz ka riyaz. Pakki selection.</span>
            </span>
            <span>All results saved locally on your device · No sign-up required</span>
          </div>
        </footer>
      )}
    </div>
  );
}
