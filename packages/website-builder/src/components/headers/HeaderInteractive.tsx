"use client";

import { useEffect, useRef, useState } from "react";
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
              data-align-end={idx >= Math.max(2, items.length - 2) ? "true" : undefined}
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
                              width: "min(380px, calc(100cqi - 2rem))",
                              minWidth: 0,
                              display: "grid",
                              gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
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
  secondaryCta,
  loginHref,
  loginLabel = "Login",
  showLoginLink = true,
}: {
  items: readonly ResolvedNavigationItem[];
  cta?: { label: string; href: string };
  secondaryCta?: { label: string; href: string };
  loginHref?: string;
  loginLabel?: string;
  showLoginLink?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [expandedItems, setExpandedItems] = useState<Record<number, boolean>>({});
  const toggleBtnRef = useRef<HTMLButtonElement | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggleBtnRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    const isInsideEditorCanvas = Boolean(
      toggleBtnRef.current?.closest(".wb-canvas-viewport-frame"),
    );
    const previousOverflow = document.body.style.overflow;
    if (!isInsideEditorCanvas) {
      document.body.style.overflow = "hidden";
    }

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (!isInsideEditorCanvas) {
        document.body.style.overflow = previousOverflow;
      }
    };
  }, [open]);

  const toggleSubmenu = (idx: number) => {
    setExpandedItems((prev) => ({
      ...prev,
      [idx]: !prev[idx],
    }));
  };

  return (
    <>
      <button
        ref={toggleBtnRef}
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
          ref={drawerRef}
          id="ws-mobile-navigation-drawer"
          role="dialog"
          aria-modal="false"
          aria-label="Mobile navigation menu"
          className="ws-mobile-drawer ws-hide-desktop"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: "100%",
            zIndex: 50,
            boxShadow: "0 16px 32px rgba(15, 23, 42, 0.16)",
          }}
        >
          <div className="ws-container" style={{ display: "grid", gap: "0.75rem" }}>
            <nav aria-label="Mobile navigation">
              <ul
                style={{
                  listStyle: "none",
                  margin: 0,
                  padding: 0,
                  display: "grid",
                  gap: "0.25rem",
                }}
              >
                {items.map((item, idx) => {
                  const hasChildren = item.children.length > 0;
                  const isExpanded =
                    expandedItems[idx] ?? item.children.some((child) => child.isActive);
                  return (
                    <li
                      key={`${item.label}-${item.href}`}
                      style={{
                        borderBottom: "1px solid var(--website-border, #e2e8f0)",
                        paddingBottom: "0.25rem",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "0.5rem",
                        }}
                      >
                        <div style={{ flex: "1 1 auto", minWidth: 0 }} onClick={() => setOpen(false)}>
                          <WebsiteLink
                            href={item.href}
                            className="ws-nav-link"
                            style={{ width: "100%", justifyContent: "flex-start" }}
                            ariaCurrent={item.isActive ? "page" : undefined}
                            openInNewTab={item.isExternal}
                          >
                            {item.label}
                          </WebsiteLink>
                        </div>
                        {hasChildren ? (
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            aria-label={`${isExpanded ? "Collapse" : "Expand"} ${item.label} submenu`}
                            onClick={() => toggleSubmenu(idx)}
                            style={{
                              minWidth: 40,
                              minHeight: 40,
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              border: "1px solid var(--website-border, #cbd5e1)",
                              borderRadius: "var(--website-radius, 0.5rem)",
                              background: "var(--website-surface, #f8fafc)",
                              color: "var(--website-heading, #101828)",
                              cursor: "pointer",
                              flexShrink: 0,
                            }}
                          >
                            <ChevronDown
                              aria-hidden="true"
                              size={16}
                              style={{
                                transform: isExpanded ? "rotate(180deg)" : undefined,
                                transition: "transform 150ms ease",
                              }}
                            />
                          </button>
                        ) : null}
                      </div>
                      {hasChildren && isExpanded ? (
                        <ul
                          style={{
                            listStyle: "none",
                            margin: "0.2rem 0 0.4rem 0.75rem",
                            padding: "0 0 0 0.75rem",
                            borderLeft: "2px solid var(--website-border, #cbd5e1)",
                            display: "grid",
                            gap: "0.2rem",
                          }}
                        >
                          {item.children.map((child) => (
                            <li key={`${child.label}-${child.href}`} onClick={() => setOpen(false)}>
                              <WebsiteLink
                                href={child.href}
                                className="ws-nav-link"
                                style={{ fontSize: "0.875rem", width: "100%", justifyContent: "flex-start" }}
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
                  );
                })}
              </ul>
            </nav>
            <div
              style={{ display: "flex", flexWrap: "wrap", gap: "0.65rem", paddingTop: "0.35rem" }}
              onClick={() => setOpen(false)}
            >
              {showLoginLink && loginHref ? (
                <WebsiteButton href={loginHref} label={loginLabel} variant="secondary" />
              ) : null}
              {secondaryCta ? (
                <WebsiteButton href={secondaryCta.href} label={secondaryCta.label} variant="secondary" />
              ) : null}
              {cta ? <WebsiteButton href={cta.href} label={cta.label} variant="primary" /> : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
