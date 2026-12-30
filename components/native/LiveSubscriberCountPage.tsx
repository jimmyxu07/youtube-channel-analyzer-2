import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import ChannelHealthTool from "./ChannelHealthTool";
import SampleHealthCard from "./SampleHealthCard";
import TableFigure from "./TableFigure";
import CreditFigure, { type SectionImage } from "./CreditFigure";
import type { NativeRouteProps } from "./registry";
import { renderRich } from "./copy";

type Cta = { label: string; href: string; primary?: boolean };
type Section = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
  table?: { caption: string; columns: string[]; rows: { cells: string[] }[]; lastCheckedAt?: string };
  image?: SectionImage;
};
type PageContent = {
  h1: string;
  heroText: string;
  ctas?: Cta[];
  sections: Section[];
  faq?: { question: string; answer: string }[];
};

// The live subscriber count page: the analyzer leads, preset to the count
// question (the action reads "Check the live count"), the lede sits under it,
// and the page then reads what the check gives, how fresh the number is, and
// answers the count questions. The closing band hands the visitor back to the
// check above.
export default function LiveSubscriberCountPage({ content, config }: NativeRouteProps) {
  const copy = content as unknown as PageContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;
  const ctas = copy.ctas ?? [];

  const sections = copy.sections.map((section) => {
    if (section.id === "tool-support") {
      return (
        <section className="section" id={section.id} key={section.id}>
          <div className="container prose-lead has-aside">
            <h2 className="title-md">{section.title}</h2>
            <div className="prose-col">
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
            <div className="section-aside">
              <SampleHealthCard strings={strings} />
            </div>
          </div>
          {section.image ? (
            <div className="container">
              <CreditFigure image={section.image} strings={strings} />
            </div>
          ) : null}
        </section>
      );
    }
    if (section.id === "refresh") {
      return (
        <section className="section-tight" id={section.id} key={section.id}>
          <div className="container prose-lead">
            <h2 className="title-md">{section.title}</h2>
            <div className="prose">{renderRich(section.body)}</div>
          </div>
          <div className="container">
            {section.table ? <TableFigure table={section.table} /> : null}
          </div>
        </section>
      );
    }
    if (section.id === "faq") {
      // The content's faq section introduces the questions, so the answers
      // render inside it under its own heading — no second FAQ heading.
      return (
        <section className="section-tight" id={section.id} key={section.id}>
          <div className="container prose-lead">
            <h2 className="title-md">{section.title}</h2>
            <div className="prose">{renderRich(section.body)}</div>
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
      );
    }
    return (
      <section className="section-tight" id={section.id} key={section.id}>
        <div className="container prose-lead">
          <h2 className="title-md">{section.title}</h2>
          <div className="prose">{renderRich(section.body)}</div>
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
          <ChannelHealthTool strings={strings} actionLabel={strings.chActionLiveCount} />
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

      {/* The page ends back at the check with the tool's own verb. */}
      <section className="closing-band">
        <div className="inner">
          <h2>{strings.csClosingTitle}</h2>
          <p>
            <a className="btn btn-on-dark" href="#tool">
              {strings.chActionLiveCount}
            </a>
          </p>
        </div>
      </section>
    </SiteChrome>
  );
}
