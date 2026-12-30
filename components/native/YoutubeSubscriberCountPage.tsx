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
  steps?: { title: string; body: string }[];
};
type PageContent = {
  h1: string;
  heroText: string;
  ctas?: Cta[];
  sections: Section[];
  faq?: { question: string; answer: string }[];
};

// The subscriber count page: the analyzer leads, preset to the count question
// ("Check subscribers"), the lede sits under it, then use-cases and what the
// count alone does not tell you, the FAQ, and a closing band handing the
// visitor back to the check above. The approved drawing keeps this page to
// the card and prose — no picture band.
export default function YoutubeSubscriberCountPage({ content, config }: NativeRouteProps) {
  const copy = content as unknown as PageContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;
  const ctas = copy.ctas ?? [];

  const sections = copy.sections.map((section) => {
    if (section.id === "count-context" && section.steps?.length) {
      return (
        <section className="section" id={section.id} key={section.id}>
          <div className="container prose-lead">
            <h2 className="title-md">{section.title}</h2>
            <div className="prose">
              {renderRich(section.body)}
              <ol className="steps">
                {section.steps.map((step) => (
                  <li key={step.title}>
                    <h3>{step.title}</h3>
                    <p>{renderRich(step.body)}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      );
    }
    return (
      <section className="section-tight" id={section.id} key={section.id}>
        <div className="container prose-lead">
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
    );
  });

  return (
    <SiteChrome config={chrome}>
      {/* First screen: the h1, the analyzer preset to the count check, then
          the lede under it. */}
      <section className="band hero-band" id="tool">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1>{copy.h1}</h1>
          </div>
          <ChannelHealthTool strings={strings} actionLabel={strings.chActionSubscribers} />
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

      {/* The content carries the questions without a section of their own;
          render them under the shared FAQ heading. */}
      <section className="section-tight" id="faq">
        <div className="container prose-lead">
          <h2 className="title-md">{strings.faqTitle}</h2>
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

      {/* The page ends back at the check with the tool's own verb. */}
      <section className="closing-band">
        <div className="inner">
          <h2>{strings.csClosingTitle}</h2>
          <p>
            <a className="btn btn-on-dark" href="#tool">
              {strings.chActionSubscribers}
            </a>
          </p>
        </div>
      </section>
    </SiteChrome>
  );
}
