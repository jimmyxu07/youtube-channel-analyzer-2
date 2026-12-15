import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import ChannelHealthTool from "./ChannelHealthTool";
import MoneyCalculatorTool from "./MoneyCalculatorTool";
import SampleHealthCard from "./SampleHealthCard";
import SampleCta from "./SampleCta";
import SignalGlyph from "./SignalGlyph";
import TableFigure from "./TableFigure";
import type { NativeRouteProps } from "./registry";

type Cta = { label: string; href: string; primary: boolean };
type HomeSection = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
  steps?: { title: string; body: string }[];
  table?: { caption: string; columns: string[]; rows: { cells: string[] }[]; lastCheckedAt?: string };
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


function SectionProse({ section }: { section: HomeSection }) {
  // A short aside (compact cards, no wide table) shares the split row beside
  // the prose so no right half sits empty; a wide table follows beneath,
  // spanning the container (a tall aside beside prose left a blank column).
  const besideProse = Boolean(section.items?.length) && !section.table;
  return (
    <section className="section" id={section.id}>
      <div className={besideProse ? "container prose-lead has-aside" : "container prose-lead"}>
        <h2 className="title-md">{section.title}</h2>
        <div className="prose">{renderRich(section.body)}</div>
        <div className="section-aside">
          {section.items?.map((item, index) => (
            <div key={item.title} className="item-card">
              <SignalGlyph index={index} />
              <h3>{item.title}</h3>
              <p>{renderRich(item.body)}</p>
            </div>
          ))}
          {section.table ? <TableFigure table={section.table} /> : null}
        </div>
      </div>
    </section>
  );
}

export default function HomePage({ content, config }: NativeRouteProps) {
  const copy = content as unknown as HomeContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;

  const byId = new Map(copy.sections.map((s) => [s.id, s]));
  const tool = byId.get("tool");
  const how = byId.get("how-it-works");
  const faqSection = byId.get("faq");
  const getStarted = byId.get("get-started");
  const directAnswer = byId.get("what-analyzer-does");
  const rest = copy.sections.filter((s) => !["tool", "what-analyzer-does", "how-it-works", "faq", "get-started"].includes(s.id));
  const sideCta = (copy.ctas ?? []).find((c) => c.href !== "/");

  return (
    <SiteChrome config={chrome}>
        {/* First screen: a one-line headline, the tool, then the lede under it. */}
      <section className="band hero-band" id="tool">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1>{copy.h1}</h1>
          </div>
          <ChannelHealthTool strings={strings} />
          <div className="hero-under">
            <p className="lede">{copy.heroText}</p>
            {sideCta ? (
              <p className="hero-aside">
                <a className="quiet-link" href={sideCta.href}>
                  {sideCta.label}
                </a>
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {/* What the health card shows: the six fields, then the RPM table. */}
      {tool ? (
        <section className="section" id={tool.id}>
          <div className="container">
            <h2 className="title-md">{tool.title}</h2>
            <SampleHealthCard strings={strings} />
            <SampleCta strings={strings} />
            {/* The prose shares the split row with the short one-row RPM
                table so no right half sits empty; the six signal cards
                follow beneath spanning the container — a tall aside column
                beside short prose left a column of blank page. */}
            <div className="prose-lead has-aside">
              <div className="prose">{renderRich(tool.body)}</div>
              <div className="section-aside">
                {tool.table ? <TableFigure table={tool.table} /> : null}
              </div>
            </div>
            <div className="section-aside">
              {tool.items?.map((item, index) => (
                <div key={item.title} className="item-card">
                  <SignalGlyph index={index} />
                  <h3>{item.title}</h3>
                  <p>{renderRich(item.body)}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Direct answer: what the analyzer does, with one worked, recomputable
          earnings example — quotable as-is by answer engines. */}
      {directAnswer ? (
        <section className="section" id={directAnswer.id}>
          <div className="container">
            <h2 className="title-md">{directAnswer.title}</h2>
            <div className="prose">
              {directAnswer.body.split("\n\n").map((para, index) =>
                para.startsWith("- ") ? (
                  <ul key={index} className="prose-list">
                    {para.split("\n").map((line, i) => (
                      <li key={i}>{renderRich(line.replace(/^- /, ""))}</li>
                    ))}
                  </ul>
                ) : (
                  <p key={index}>{renderRich(para)}</p>
                ),
              )}
            </div>
          </div>
        </section>
      ) : null}

      {/* How it works: steps beside a photo of the kind of channel it reads. */}
      {how ? (
        <section className="section-tight" id={how.id}>
          <div className="container">
            <figure className="media media-float">
              <img src="/images/creator-filming-desk.png" alt="A creator filming at a desk, the kind of channel the analyzer reads" loading="lazy" />
              <figcaption>The analyzer reads what YouTube shows publicly: uploads, views, cadence.</figcaption>
            </figure>
            <h2 className="title-md">{how.title}</h2>
            <div className="prose">{renderRich(how.body)}</div>
              {how.steps?.length ? (
                <ol className="steps">
                  {how.steps.map((step) => (
                    <li key={step.title}>
                      <div>
                        <strong>{step.title}</strong>
                        <p>{renderRich(step.body)}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : null}
          </div>
        </section>
      ) : null}

      {/* The money calculator: a second real tool, for viewers who come with a view count. */}
      <section className="section" id="money-calculator">
        <div className="container">
          <h2 className="title-md">{strings.mcHomeTitle}</h2>
          <p className="prose">{strings.mcHomeIntro}</p>
          <p className="prose">
            <a className="quiet-link" href="/youtube-money-calculator/">
              {strings.mcHomeNote}
            </a>
          </p>
          <MoneyCalculatorTool strings={strings} />
        </div>
      </section>

      {rest.map((section) => (
        <SectionProse key={section.id} section={section} />
      ))}

      {/* FAQ */}
      {faqSection && copy.faq?.length ? (
        <section className="section-tight" id={faqSection.id}>
          <div className="container">
            <h2 className="title-md">{faqSection.title}</h2>
            {faqSection.body ? <div className="prose">{renderRich(faqSection.body)}</div> : null}
            {faqSection.table ? <TableFigure table={faqSection.table} /> : null}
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

      {/* The page ends back at the tool. */}
      {getStarted ? (
        <section className="closing-band" id={getStarted.id}>
          <div className="inner">
            <h2>{getStarted.title}</h2>
            <p>{renderRich(getStarted.body)}</p>
            <p>
              <a className="btn btn-on-dark" href="#tool">
                {strings.chStartReady}
              </a>
            </p>
          </div>
        </section>
      ) : null}
    </SiteChrome>
  );
}
