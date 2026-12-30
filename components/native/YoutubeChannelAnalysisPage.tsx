import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import ChannelHealthTool from "./ChannelHealthTool";
import SampleHealthCard from "./SampleHealthCard";
import type { NativeRouteProps } from "./registry";
import { renderRich } from "./copy";

type Cta = { label: string; href: string; primary?: boolean };
type Section = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
  steps?: { title: string; body: string }[];
  table?: { caption: string; columns: string[]; rows: { cells: string[] }[]; lastCheckedAt?: string };
};
type PageContent = {
  h1: string;
  heroText: string;
  ctas?: Cta[];
  sections: Section[];
  faq?: { question: string; answer: string }[];
};

// The channel-analysis variant: the analyzer leads, preset to a full read
// (the action reads "Analyze a channel"), the lede sits under it, the three
// steps run beside the sample health card, and the page closes back at the
// paste box with the tool's own verb.
export default function YoutubeChannelAnalysisPage({ content, config }: NativeRouteProps) {
  const copy = content as unknown as PageContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;
  const ctas = copy.ctas ?? [];

  const sections = copy.sections.map((section) => {
    if (section.id === "run-your-analysis") {
      return (
        <section className="section" id={section.id} key={section.id}>
          <div className="container prose-lead has-aside">
            <h2 className="title-md">{section.title}</h2>
            <div className="prose-col">
              <div className="prose">{renderRich(section.body)}</div>
              {section.steps?.length ? (
                <ol className="steps">
                  {section.steps.map((step) => (
                    <li key={step.title}>
                      <h3>{step.title}</h3>
                      <p>{renderRich(step.body)}</p>
                    </li>
                  ))}
                </ol>
              ) : null}
            </div>
            <div className="section-aside">
              <SampleHealthCard strings={strings} />
            </div>
          </div>
        </section>
      );
    }
    return (
      <section className="section-tight" id={section.id} key={section.id}>
        <div className="container prose-lead">
          <h2 className="title-md">{section.title}</h2>
          <div className="prose">{renderRich(section.body)}</div>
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
      </section>
    );
  });

  return (
    <SiteChrome config={chrome}>
      {/* First screen: the h1, the analyzer preset to a full analysis, then
          the lede under it. */}
      <section className="band hero-band" id="tool">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1>{copy.h1}</h1>
          </div>
          <ChannelHealthTool strings={strings} actionLabel={strings.chActionAnalyze} />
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

      {sections}

      <section className="section-tight" id="faq">
        <div className="container prose-lead">
          <h2 className="title-md">{strings.faqTitle}</h2>
        </div>
        <div className="container">
          <div className="faq">
            {copy.faq?.map((item) => (
              <details key={item.question}>
                <summary>{item.question}</summary>
                <p>{renderRich(item.answer)}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* The page ends back at the analysis with the tool's own verb. */}
      <section className="closing-band">
        <div className="inner">
          <h2>{strings.chClosingTitle}</h2>
          <p>
            <a className="btn btn-on-dark" href="#tool">
              {strings.chActionAnalyze}
            </a>
          </p>
        </div>
      </section>
    </SiteChrome>
  );
}
