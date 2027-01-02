import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import ChannelHealthTool from "./ChannelHealthTool";
import TableFigure from "./TableFigure";
import SampleHealthCard from "./SampleHealthCard";
import type { NativeRouteProps } from "./registry";

type Cta = { label: string; href: string; primary: boolean };
type HomeSectionImage = { src: string; alt: string; credit?: string; sourceUrl?: string };
type HomeSection = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
  steps?: { title: string; body: string }[];
  table?: { caption: string; columns: string[]; rows: { cells: string[] }[]; lastCheckedAt?: string };
  image?: HomeSectionImage;
};
type HomeContent = {
  h1: string;
  heroText: string;
  lastUpdated?: string;
  ctas?: Cta[];
  sections: HomeSection[];
  faq?: { question: string; answer: string }[];
};

import { renderRich } from "./copy";

function CreditFigure({ image, strings }: { image: HomeSectionImage; strings: ReturnType<typeof uiStringsFor> }) {
  const viaPexels = (image.credit ?? "").includes("via Pexels");
  const name = viaPexels ? image.credit!.replace(/\s*via Pexels$/, "") : (image.credit ?? "");
  return (
    <figure className="credit-figure">
      <img src={image.src} alt={image.alt} loading="lazy" width={960} height={640} />
      <figcaption className="figure-credit">
        <span>{strings.imageCreditPrefix} {name}</span>
        {image.sourceUrl ? (
          <span>
            {" "}via{" "}
            <a href={image.sourceUrl} rel="noopener">
              Pexels
            </a>
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}

export default function HomePage({ content, config }: NativeRouteProps) {
  const copy = content as unknown as HomeContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;
  const ctas = copy.ctas ?? [];

  // Sections render in content order; each named one gets its composition.
  const rendered = copy.sections.map((section) => {
    if (section.id === "tool-support") {
      return (
        <section className="section" id={section.id} key={section.id}>
          <div className="container prose-lead has-aside">
            <h2 className="title-md">{section.title}</h2>
            <div className="prose-col">
              <div className="prose">{renderRich(section.body)}</div>
              <div className="item-grid item-grid-stack">
                {section.items?.map((item) => (
                  <div key={item.title} className="item-card">
                    <h3>{item.title}</h3>
                    <p>{renderRich(item.body)}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="section-aside">
              <SampleHealthCard strings={strings} />
            </div>
          </div>
          <div className="container">
            {section.table ? <TableFigure table={section.table} /> : null}
            {section.image ? <CreditFigure image={section.image} strings={strings} /> : null}
          </div>
        </section>
      );
    }
    if (section.id === "how-it-works") {
      return (
        <section className="section-tight" id={section.id} key={section.id}>
          <div className="container">
            <h2 className="title-md">{section.title}</h2>
            <div className="prose">{renderRich(section.body)}</div>
            <div className="steps-with-aside">
              <ol className="steps">
                {section.steps?.map((step) => (
                  <li key={step.title}>
                    <div>
                      <strong>{step.title}</strong>
                      <p>{renderRich(step.body)}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <aside className="steps-aside prose prose-quiet">
                <h3 className="aside-title">{strings.howAsideTitle}</h3>
                <div className="prose">{renderRich(strings.howAsideProse)}</div>
              </aside>
            </div>
          </div>
        </section>
      );
    }
    return (
      <section className="section" id={section.id} key={section.id}>
        <div className="container prose-lead">
          <h2 className="title-md">{section.title}</h2>
          <div className="prose">{renderRich(section.body)}</div>
          <div className="section-aside">
            {section.items?.map((item) => (
              <div key={item.title} className="item-card">
                <h3>{item.title}</h3>
                <p>{renderRich(item.body)}</p>
              </div>
            ))}
            {section.table ? <TableFigure table={section.table} /> : null}
          </div>
        </div>
      </section>
    );
  });

  return (
    <SiteChrome config={chrome}>
      {/* First screen: one compact title line, then the health-card console
          filling the stage; the short answer sits under the tool. */}
      <section className="band hero-band home-hero" id="tool">
        <div className="container hero-grid">
          <div className="hero-head">
            <h1>{copy.h1}</h1>
          </div>
          <ChannelHealthTool strings={strings} />
          <div className="hero-under">
            <p className="lede">{copy.heroText}</p>
            {ctas.length ? (
              <p className="hero-aside">
                {ctas.map((cta) => (
                  <a key={cta.href} className="quiet-link" href={cta.href}>
                    {cta.label}
                  </a>
                ))}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {rendered}

      {/* FAQ (top-level in the approved copy) */}
      {copy.faq?.length ? (
        <section className="section-tight" id="faq">
          <div className="container">
            <h2 className="title-md">{strings.faqTitle}</h2>
            <div className="faq">
              {copy.faq.map((item) => (
                <details key={item.question}>
                  <summary>{item.question}</summary>
                  <p>{renderRich(item.answer)}</p>
                </details>
              ))}
            </div>
            {copy.lastUpdated ? (
              <p className="doc-updated">
                Last updated{" "}
                <time dateTime={copy.lastUpdated}>
                  {new Intl.DateTimeFormat("en-GB", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    timeZone: "UTC",
                  }).format(new Date(`${copy.lastUpdated}T00:00:00Z`))}
                </time>
              </p>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* The page ends back at the tool: the analyzer's own verb, a link that
          returns the visitor to the input on the first screen. */}
      <section className="section-tight closing-section">
        <div className="container closing-line">
          <div>
            <h2 className="title-md">{strings.homeCloseTitle}</h2>
            <p className="prose prose-quiet">{strings.homeCloseProse}</p>
            {/* Internal link to the Studio analytics guide, added per
                strat-2027-01-02-b1a5e4f4: the only page with search clicks. */}
            <p className="prose prose-quiet">
              Want the Studio reports behind these numbers? Our guide to{" "}
              <a href="/youtube-analytics/">youtube analytics</a> walks through
              the reports this tool reads.
            </p>
          </div>
          <a className="link-btn" href="#tool">
            {strings.chAnalyzeAnother}
          </a>
        </div>
      </section>
    </SiteChrome>
  );
}
