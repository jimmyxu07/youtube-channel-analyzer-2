"use client";

// The site's shared header and footer. Every word comes from the config and
// lib/ui-strings passed in as props; this file imports no site data itself.

import { usePathname } from "next/navigation";
import Measurement from "@/components/site/Measurement";
import { CheckoutFunnel } from "@/components/site/CheckoutFunnel";
import { AccountArea } from "@/components/AccountArea";
import { useState } from "react";
import type { ReactNode } from "react";
import { uiStringsFor } from "@/lib/ui-strings";

export type ChromeLink = { label: string; href: string };
export type ChromeGroup = { title: string; links: ChromeLink[] };

export type ChromeConfig = {
  brandName: string;
  brandLogo?: string | null;
  nav: ChromeLink[];
  footerGroups?: ChromeGroup[];
  footerNote?: string;
  language: string;
};

function stringsFor(language: string) {
  return uiStringsFor(language);
}

export function SiteHeader({ config, currentPath }: { config: ChromeConfig; currentPath?: string }) {
  const t = stringsFor(config.language);
  const routePath = usePathname();
  const pathname = currentPath ?? routePath;
  const [open, setOpen] = useState(false);
  const isCurrent = (href: string) => {
    const norm = href === "/" ? "/" : href.replace(/\/$/, "") || "/";
    return pathname === norm || (norm !== "/" && pathname?.startsWith(norm));
  };
  return (
    <header className="site-header">
      <div className="bar">
        <a className="brand" href="/">
          {config.brandLogo ? <img src={config.brandLogo} alt="" width={28} height={28} /> : null}
          <span>{config.brandName}</span>
        </a>
        <nav className="nav-links" aria-label={config.brandName}>
          {config.nav.map((link) => (
            <a key={link.href} href={link.href} aria-current={isCurrent(link.href) ? "page" : undefined}>
              {link.label}
            </a>
          ))}
        </nav>
        <a className="header-cta" href={pathname === "/" ? "#tool" : "/#tool"}>
          {t.chHeaderCta}
        </a>
        <AccountArea layout="menu" />
        <button
          type="button"
          className="menu-button"
          aria-expanded={open}
          aria-controls="mobile-nav"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? t.closeMenu : t.menu}
        </button>
      </div>
      {open ? (
        <nav id="mobile-nav" className="mobile-nav" aria-label={config.brandName}>
          <a href={pathname === "/" ? "#tool" : "/#tool"} onClick={() => setOpen(false)}>
            {t.chHeaderCta}
          </a>
          {config.nav.map((link) => (
            <a key={link.href} href={link.href} aria-current={isCurrent(link.href) ? "page" : undefined} onClick={() => setOpen(false)}>
              {link.label}
            </a>
          ))}
          <AccountArea layout="list" />
        </nav>
      ) : null}
    </header>
  );
}

export function SiteFooter({ config }: { config: ChromeConfig }) {
  const t = stringsFor(config.language);
  const groups = config.footerGroups ?? [];
  return (
    <footer className="site-footer">
      <div className="inner">
        <div className="footer-groups">
          {groups.map((group) => (
            <div key={group.title}>
              <h3>{group.title}</h3>
              <ul>
                {group.links.map((link) => (
                  <li key={link.href}>
                    <a href={link.href}>{link.label}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {config.footerNote ? <p className="footer-note">{config.footerNote}</p> : null}
      </div>
    </footer>
  );
}

export function SiteChrome({ config, children }: { config: ChromeConfig; children: ReactNode }) {
  const t = stringsFor(config.language);
  return (
    <div className="site-shell">
      <a className="skip-link" href="#main">{t.skipToContent}</a>
      <SiteHeader config={config} />
      <main id="main" className="site-main">{children}</main>
      <SiteFooter config={config} />
      <Measurement />
      <CheckoutFunnel />
    </div>
  );
}
