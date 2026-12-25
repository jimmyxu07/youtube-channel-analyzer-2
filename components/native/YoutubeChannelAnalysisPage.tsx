import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import { renderRich } from "./copy";
import ChannelHealthTool from "./ChannelHealthTool";
import KurzgesagtHealthCard from "./KurzgesagtHealthCard";

type Cta = { label: string; href: string; primary?: boolean };
type Section = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
};

// The analysis worked-example page: a content page in the guide family
// (same chrome, green hero band, section rhythm and FAQ as
// /how-to-analyze-a-youtube-channel/), with the site's own health card shown
// as the worked example and the site's own analyzer embedded for the
// "reproduce it" section — no new tool, no new look. Its ctas are empty; the
// page's actions are the card and the tool itself, and the closing band
// returns to the tool section on the page.
export default function YoutubeChannelAnalysisPage({ content, config }: NativeRouteProps) {
  const copy = content as unknown as {
    h1: string;
    heroText: string;
    ctas?: Cta[];
    sections: Section[];
    faq?: { question: string; answer: string }[];
  };
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;

  return (
    <SiteChrome config={chrome}>
      {/* First screen: the page's headline and lede over the green ground. */}
      <section className="band hero-band" id="guide">
        <div className="container">
          <h1>{copy.h1}</h1>
          <p className="lede">{renderRich(copy.heroText)}</p>
        </div>
      </section>

      {/* The page's sections. worked-example shows the real card right after
          its prose, then its field notes as cards; reproduce-it embeds the
          analyzer preset with the example channel; the rest read as prose. */}
      {copy.sections.map((section) => {
        const hasItems = Boolean(section.items?.length);
        return (
          <section className={hasItems ? "section" : "section-tight"} id={section.id} key={section.id}>
            <div className="container prose-lead">
              <div>
                <h2 className="title-md">{section.title}</h2>
                <div className="prose">{renderRich(section.body)}</div>
              </div>
              {section.id === "worked-example" ? <KurzgesagtHealthCard strings={strings} /> : null}
            </div>
            {hasItems ? (
              <div className="container">
                <div className="item-grid">
                  {section.items?.map((item) => (
                    <div key={item.title} className="item-card">
                      <h3>{item.title}</h3>
                      <p>{renderRich(item.body)}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            {section.id === "reproduce-it" ? (
              <div className="container">
                <ChannelHealthTool strings={strings} defaultChannel="https://www.youtube.com/@kurzgesagt" />
              </div>
            ) : null}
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
                <details key={item.question} open>
                  <summary>{item.question}</summary>
                  <p>{renderRich(item.answer)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* The page ends back at the tool it just demonstrated. */}
      <section className="closing-band" id="start">
        <div className="inner">
          <h2>{strings.csClosingTitle}</h2>
          <p>
            <a className="btn btn-on-dark" href="#reproduce-it">
              {strings.chStartReady}
            </a>
          </p>
        </div>
      </section>
    </SiteChrome>
  );
}
