import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import ChannelHealthTool from "./ChannelHealthTool";
import type { NativeRouteProps } from "./registry";
import { renderRich } from "./copy";

type Cta = { label: string; href: string; primary?: boolean };
type Section = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
  table?: { caption: string; columns: string[]; rows: { cells: string[] }[] };
};
type PageContent = {
  h1: string;
  heroText: string;
  ctas?: Cta[];
  sections: Section[];
  faq?: { question: string; answer: string }[];
  lastUpdated?: string;
};

// The subscriber-count page: the analyzer leads, preset for the subscriber
// question ("Check subscribers"), the lede sits under it, and the sections
// read where the number comes from and how to read it. The closing band hands
// the visitor back to the analyzer above.
export default function YoutubeSubscriberCountPage({ content, config }: NativeRouteProps) {
  const copy = content as unknown as PageContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;

  const ctas = copy.ctas ?? [];
  const primaryCta = ctas.find((c) => c.primary) ?? ctas[0];

  return (
    <SiteChrome config={chrome}>
      {/* First screen: the h1, the analyzer, then the lede under it — the copy
          speaks of "the analyzer above", so the tool leads the page. The
          primary CTA names that tool; it is used once, in the closing band. */}
      <section className="band hero-band" id="tool">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1>{copy.h1}</h1>
          </div>
          <ChannelHealthTool strings={strings} actionLabel={strings.chActionSubscribers} />
          <div className="hero-under">
            <p className="lede">{copy.heroText}</p>
          </div>
        </div>
      </section>

      {/* The page's sections: heading, prose, and titled items as a ruled
          definition list rather than another equal-card grid. */}
      {copy.sections.map((section) => (
        <section
          className={section.items?.length ? "section" : "section-tight"}
          id={section.id}
          key={section.id}
        >
          <div className={section.items?.length ? "container prose-lead" : "container doc-col"}>
            <h2 className="title-md">{section.title}</h2>
            <div className="prose">
              {renderRich(section.body)}
              {section.items?.length ? (
                <ul className="fact-list">
                  {section.items.map((item) => (
                    <li key={item.title}>
                      <strong>{item.title}</strong>
                      <p>{renderRich(item.body)}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
        </section>
      ))}

      {/* FAQ */}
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
          </div>
        </section>
      ) : null}

      {/* The page ends back at the analyzer with the tool's own verb. */}
      <section className="closing-band">
        <div className="inner">
          <h2>{strings.csClosingTitle}</h2>
          {primaryCta ? (
            <p>
              <a className="btn btn-on-dark" href="#tool">
                {primaryCta.label}
              </a>
            </p>
          ) : null}
        </div>
      </section>
    </SiteChrome>
  );
}
