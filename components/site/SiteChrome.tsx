"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { siteConfig } from "@/lib/site-config";
import type { SiteConfig } from "@/lib/site-config";

const BRAND_NAME = "Youtube Channel Analyzer";

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      {/* play-inside-a-bars mark, drawn in code */}
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M4 3h8M4 6.5h8M4 10h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M11.5 9.2v4.3l3.4-2.15-3.4-2.15Z" fill="currentColor" />
      </svg>
    </span>
  );
}

export function SiteHeader({ config = siteConfig, currentPath }: { config?: SiteConfig; currentPath?: string }) {
  const pathname = usePathname();
  const path = currentPath ?? pathname;
  const [open, setOpen] = useState(false);
  const nav = config.nav;
  const logo = config.brandLogo;

  return (
    <header className="site-header">
      <div className="wrap inner">
        <Link href="/" className="brand">
          {logo ? (
            <img src={logo} alt="" width={28} height={28} style={{ borderRadius: 8 }} />
          ) : (
            <BrandMark />
          )}
          {BRAND_NAME}
        </Link>
        <nav className="nav-links" aria-label="Main">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href)) ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <Link href="/" className="btn btn-primary desktop-only">
            Analyze a channel
          </Link>
          <button
            type="button"
            className="menu-btn"
            aria-expanded={open}
            aria-controls="phone-nav"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
      </div>
      <div className="wrap">
        <nav id="phone-nav" className={`phone-nav${open ? " open" : ""}`} aria-label="Menu">
          {nav.map((item) => (
            <Link key={item.href} href={item.href} onClick={() => setOpen(false)}>
              {item.label}
            </Link>
          ))}
          <Link href="/contact/" onClick={() => setOpen(false)}>Contact</Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter({ config = siteConfig }: { config?: SiteConfig }) {
  const groups = (siteConfig as { footerGroups?: { title: string; links: { label: string; href: string }[] }[] }).footerGroups ?? [];
  const note = (siteConfig as { footerNote?: string }).footerNote;

  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="footer-grid">
          <div>
            <Link href="/" className="brand">
              <BrandMark />
              {BRAND_NAME}
            </Link>
            {note ? <p className="footer-note" style={{ marginTop: 14 }}>{note}</p> : null}
          </div>
          {groups.map((group) => (
            <div key={group.title}>
              <h3>{group.title}</h3>
              <ul>
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href}>{link.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="smallprint">
          <span>© {new Date().getFullYear()} {BRAND_NAME}</span>
        </div>
      </div>
    </footer>
  );
}
