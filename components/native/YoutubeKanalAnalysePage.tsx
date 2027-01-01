import type { ReactNode } from "react";

import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import ChannelHealthTool from "./ChannelHealthTool";
import { renderRich } from "./copy";

type ContentSection = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
};

type KanalAnalyseContent = {
  h1: string;
  heroText: string;
  sections: ContentSection[];
  faq?: { question: string; answer: string }[];
};

// The closing section ("Verwandte Seiten und der nächste Schritt") renders
// once, at the end of the page after the FAQ; every other section, including
// the later examples, keeps its place in the body order.
const CLOSING_SECTION_ID = "weiterfuehren-und-starten";

export default function YoutubeKanalAnalysePage({ content, config }: NativeRouteProps) {
  const copy = content as unknown as KanalAnalyseContent;
  const strings = uiStringsFor("de");
  const chrome: ChromeConfig = { ...(config as unknown as ChromeConfig), language: "de" };
  const bodySections = copy.sections.filter((section) => section.id !== CLOSING_SECTION_ID);
  const closing = copy.sections.find((section) => section.id === CLOSING_SECTION_ID);

  const renderSection = (section: ContentSection): ReactNode => {
    const hasItems = (section.items?.length ?? 0) > 0;
    return (
      <section className={hasItems ? "section" : "section-tight"} id={section.id}>
        <div className={hasItems ? "container prose-lead" : "container doc-col"}>
          <h2 className="title-md">{section.title}</h2>
          <div className="prose">{renderRich(section.body)}</div>
          {hasItems ? (
            <ul className="fact-list">
              {(section.items ?? []).map((item) => (
                <li key={item.title}>
                  <strong>{item.title}</strong>
                  {renderRich(item.body)}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </section>
    );
  };

  return (
    <SiteChrome config={chrome}>
      <div className="band hero-band">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1>{copy.h1}</h1>
          </div>
          <ChannelHealthTool strings={strings} actionLabel={strings.chActionAnalyze} />
        </div>
        <div className="hero-under">
          <p className="lede">{copy.heroText}</p>
        </div>
      </div>
      {bodySections.map(renderSection)}
      <section className="section-tight" id="faq">
        <div className="container doc-col">
          <h2 className="title-md">{strings.faqTitle}</h2>
          {(copy.faq ?? []).map((item) => (
            <details key={item.question}>
              <summary>{item.question}</summary>
              <div className="prose">{renderRich(item.answer)}</div>
            </details>
          ))}
        </div>
      </section>
      {closing ? renderSection(closing) : null}
    </SiteChrome>
  );
}
