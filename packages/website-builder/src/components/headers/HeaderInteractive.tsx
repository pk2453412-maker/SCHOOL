"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Menu, X } from "lucide-react";
import type { ResolvedNavigationItem } from "../../navigation/navigation-engine";
import { WebsiteButton } from "../common/WebsiteButton";
import { WebsiteLink } from "../common/WebsiteLink";

export function HeaderDesktopNav({
  items,
  centered = false,
  megaMenu = false,
  linkStyle = "default",
}: {
  items: readonly ResolvedNavigationItem[];
  centered?: boolean;
  megaMenu?: boolean;
  linkStyle?: "default" | "inverse" | "pill";
}) {
  const [openDropdownIndex, setOpenDropdownIndex] = useState<number | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenDropdownIndex(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const linkExtraStyle =
    linkStyle === "inverse"
      ? { color: "#FFFFFF" }
      : linkStyle === "pill"
        ? {
            borderRadius: "9999px",
            backgroundColor: "var(--website-surface, #f8fafc)",
            border: "1px solid var(--website-border, #cbd5e1)",
          }
        : undefined;

  return (
    <nav
      aria-label="Main navigation"
      className="ws-header-nav-desktop"
      style={centered ? { marginInline: "auto" } : undefined}
    >
      <ul className="ws-nav-list">
        {items.map((item, idx) => {
          const hasChildren = item.children.length > 0;
          const isOpen = openDropdownIndex === idx;
          return (
            <li
              key={`${item.label}-${item.href}`}
              className="ws-nav-item"
              onMouseLeave={() => {
                if (isOpen) setOpenDropdownIndex(null);
              }}
            >
              {hasChildren ? (
                <div style={{ display: "inline-flex", alignItems: "center" }}>
                  <WebsiteLink
                    href={item.href}
                    className="ws-nav-link"
                    style={linkExtraStyle}
                    ariaCurrent={item.isActive ? "page" : undefined}
                    openInNewTab={item.isExternal}
                  >
                    {item.label}
                  </WebsiteLink>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-label={`Toggle ${item.label} submenu`}
                    onClick={() => setOpenDropdownIndex(isOpen ? null : idx)}
                    className="ws-nav-link"
                    style={{
                      border: "none",
                      background: "transparent",
                      cursor: "pointer",
                      paddingInline: "0.35rem",
                      ...(linkStyle === "inverse" ? { color: "#FFFFFF" } : {}),
                    }}
                  >
                    <ChevronDown aria-hidden="true" size={15} />
                  </button>
                  {isOpen ? (
                    <ul
                      className="ws-dropdown-menu"
                      role="menu"
                      style={
                        megaMenu
                          ? {
                              minWidth: "360px",
                              display: "grid",
                              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                              gap: "0.35rem",
                            }
                          : undefined
                      }
                    >
                      {item.children.map((child) => (
                        <li key={`${child.label}-${child.href}`} role="none">
                          <WebsiteLink
                            href={child.href}
                            ariaCurrent={child.isActive ? "page" : undefined}
                            openInNewTab={child.isExternal}
                          >
                            {child.label}
                          </WebsiteLink>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : (
                <WebsiteLink
                  href={item.href}
                  className="ws-nav-link"
                  style={linkExtraStyle}
                  ariaCurrent={item.isActive ? "page" : undefined}
                  openInNewTab={item.isExternal}
                >
                  {item.label}
                </WebsiteLink>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function HeaderMobileDrawerControl({
  items,
  cta,
  loginHref,
  loginLabel = "Login",
  showLoginLink = true,
}: {
  items: readonly ResolvedNavigationItem[];
  cta?: { label: string; href: string };
  loginHref?: string;
  loginLabel?: string;
  showLoginLink?: boolean;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="ws-mobile-toggle"
        aria-expanded={open}
        aria-controls="ws-mobile-navigation-drawer"
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
      </button>

      {open ? (
        <div
          id="ws-mobile-navigation-drawer"
          className="ws-mobile-drawer ws-hide-desktop"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: "100%",
            zIndex: 50,
            boxShadow: "0 16px 32px rgba(15, 23, 42, 0.14)",
          }}
        >
          <div className="ws-container" style={{ display: "grid", gap: "0.75rem" }}>
            <nav aria-label="Mobile navigation">
              <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "0.35rem" }}>
                {items.map((item) => (
                  <li key={`${item.label}-${item.href}`}>
                    <WebsiteLink
                      href={item.href}
                      className="ws-nav-link"
                      ariaCurrent={item.isActive ? "page" : undefined}
                      openInNewTab={item.isExternal}
                    >
                      {item.label}
                    </WebsiteLink>
                    {item.children.length > 0 ? (
                      <ul style={{ listStyle: "none", margin: "0.2rem 0 0.4rem 1rem", padding: 0, display: "grid", gap: "0.25rem" }}>
                        {item.children.map((child) => (
                          <li key={`${child.label}-${child.href}`}>
                            <WebsiteLink
                              href={child.href}
                              className="ws-nav-link"
                              ariaCurrent={child.isActive ? "page" : undefined}
                              openInNewTab={child.isExternal}
                            >
                              {child.label}
                            </WebsiteLink>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                ))}
              </ul>
            </nav>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", paddingTop: "0.5rem" }}>
              {showLoginLink && loginHref ? (
                <WebsiteButton href={loginHref} label={loginLabel} variant="secondary" />
              ) : null}
              {cta ? <WebsiteButton href={cta.href} label={cta.label} variant="primary" /> : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
