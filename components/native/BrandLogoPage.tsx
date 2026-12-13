import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { renderRich } from "./copy";
import type { NativeRouteProps } from "./registry";

// Brand logo download page: the site's own mark at 512×512 on a plain white
// background, one line of caption. The owner screenshots or right-click-saves
// it for store listings that ask for a ≥200×200 logo. Rendered through
// <img> (not inline SVG) so the browser's context menu offers
// "Save image as" on it.
export default function BrandLogoPage({ content, config }: NativeRouteProps) {
  const section = content.sections?.[0];
  return (
    <SiteChrome config={config as ChromeConfig}>
      <section className="band hero-band" id="brand-logo">
        <div className="container narrow">
          <h1>{content.h1}</h1>
          <p className="lede">{renderRich(content.heroText)}</p>
        </div>
      </section>
      <section className="section" id="logo-download">
        <div className="container narrow">
          <figure
            className="brand-logo-figure"
            style={{ background: "#ffffff", margin: "0 auto", maxWidth: 512, padding: 0 }}
          >
            <img
              src="/brand/logo.svg"
              width={512}
              height={512}
              alt="Youtube Channel Analyzer logo: green rounded square with a white play triangle and rising analytics bars"
              style={{ display: "block", width: "100%", height: "auto", maxWidth: 512 }}
            />
            {section?.body ? <figcaption style={{ padding: "0.75rem 1rem" }}>{renderRich(section.body)}</figcaption> : null}
          </figure>
        </div>
      </section>
    </SiteChrome>
  );
}
