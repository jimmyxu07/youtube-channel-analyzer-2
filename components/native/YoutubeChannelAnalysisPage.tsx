import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import ChannelHealthTool from "./ChannelHealthTool";
import SectionFigure from "./SectionFigure";
import TableFigure from "./TableFigure";
import type { NativeRouteProps } from "./registry";
import { renderRich } from "./copy";

type Cta = { label: string; href: string; primary?: boolean };
type Section = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
  steps?: { title: string; body: string }[];
  table?: {
    caption: string;
    columns: string[];
    rows: { cells: string[] }[];
  };
};
type PageContent = {
  h1: string;
  heroText: string;
  ctas?: Cta[];
  sections: Section[];
  faq?: { question: string; answer: string }[];
  lastUpdated?: string;
};

// The approved design puts the desk photo of hands reviewing charts beside
// the walk-through of what the card shows: the printed rows are the same
// figures the card returns, so the picture is the section's evidence.
const CARD_PHOTO = {
  src: "/images/analytics-review-laptop.png",
  alt: "Hands pointing at printed channel charts beside a laptop showing analytics",
  credit: "Thirdman via Pexels",
  sourceUrl: "https://www.pexels.com/photo/a-person-using-silver-laptop-5961125/",
};

// The deep-dive analysis page: the full analyzer (the same component the home
// page uses, labelled "Analyze a channel") leads the first screen; below it
// the page reads the card's field set beside the desk photo, how the earnings
// estimate works, and who runs this check — then the action back into the
// tool.
export default function YoutubeChannelAnalysisPage({ content, config }: NativeRouteProps) {
  const copy = content as unknown as PageContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;

  const ctas = copy.ctas ?? [];
  const primaryCta = ctas.find((c) => c.primary) ?? ctas[0];
  const secondaryCta = ctas.find((c) => c !== primaryCta);

  return (
    <SiteChrome config={chrome}>
      {/* First screen: h1, the analyzer, then the lede under it — the copy
          speaks of the card the tool returns, so the tool leads. */}
      <section className="band hero-band" id="tool">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1>{copy.h1}</h1>
          </div>
          <ChannelHealthTool strings={strings} actionLabel={strings.chActionAnalyze} />
          <div className="hero-under">
            <p className="lede">{copy.heroText}</p>
            {secondaryCta ? (
              <p className="hero-aside">
                <a className="quiet-link" href={secondaryCta.href}>
                  {secondaryCta.label}
                </a>
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {/* Sections render in the content file's own order. */}
      {copy.sections.map((section) => {
        if (section.id === "what-the-card-shows") {
          return (
            <section className="section" id={section.id} key={section.id}>
              <div className="container prose-lead has-aside">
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
                <div className="section-aside">
                  <SectionFigure image={CARD_PHOTO} strings={strings} />
                </div>
              </div>
            </section>
          );
        }
        return (
          <section className="section-tight" id={section.id} key={section.id}>
            <div className="container doc-col">
              <h2 className="title-md">{section.title}</h2>
              <div className="prose prose-quiet">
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
                {section.steps?.length ? (
                  <ol className="steps">
                    {section.steps.map((step) => (
                      <li key={step.title}>
                        <div>
                          <strong>{step.title}</strong>
                          <p>{renderRich(step.body)}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : null}
                {section.id === "where-to-go-next" ? (
                  <p>
                    For the reports that live inside YouTube Studio itself — watch time, traffic sources, demographics
                    — the <a href="/youtube-analytics/">youtube analytics</a> guide walks through each screen.
                  </p>
                ) : null}
                {section.table ? <TableFigure table={section.table} /> : null}
              </div>
            </div>
          </section>
        );
      })}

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

      {/* The page ends back at the tool with its own verb. */}
      <section className="closing-band">
        <div className="inner">
          <h2>{strings.chClosingTitle}</h2>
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
