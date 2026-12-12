import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import ChannelHealthTool from "./ChannelHealthTool";
import MoneyCalculatorTool from "./MoneyCalculatorTool";
import SampleHealthCard from "./SampleHealthCard";
import SampleCta from "./SampleCta";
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
  return (
    <section className="section" id={section.id}>
      <div className="container">
        <h2 className="title-md">{section.title}</h2>
        <div className="prose">{renderRich(section.body)}</div>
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
  const rest = copy.sections.filter((s) => !["tool", "how-it-works", "faq", "get-started"].includes(s.id));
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
            <div className="prose">{renderRich(tool.body)}</div>
            {tool.items?.length ? (
              <div className="item-grid">
                {tool.items.map((item) => (
                  <div key={item.title} className="item-card">
                    <h3>{item.title}</h3>
                    <p>{renderRich(item.body)}</p>
                  </div>
                ))}
              </div>
            ) : null}
            {tool.table ? (
              <figure className="rpm-figure">
                <figcaption>{tool.table.caption}</figcaption>
                {tool.table.lastCheckedAt ? (
                  <p className="table-note">
                    checked <time dateTime={tool.table.lastCheckedAt}>{tool.table.lastCheckedAt}</time>
                  </p>
                ) : null}
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        {tool.table.columns.map((col) => (
                          <th key={col} scope="col">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {tool.table.rows.map((row) => (
                        <tr key={row.cells[0]}>
                          {row.cells.map((cell, i) => (
                            <td key={i}>{cell}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </figure>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* How it works: steps beside a photo of the kind of channel it reads. */}
      {how ? (
        <section className="section-tight" id={how.id}>
          <div className="container split">
            <div>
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
            <figure className="media">
              <img src="/images/creator-filming-desk.png" alt="A creator filming at a desk, the kind of channel the analyzer reads" loading="lazy" />
              <figcaption>The analyzer reads what YouTube shows publicly: uploads, views, cadence.</figcaption>
            </figure>
          </div>
        </section>
      ) : null}

      {/* The money calculator: a second real tool, for viewers who come with a view count. */}
      <section className="section" id="money-calculator">
        <div className="container split">
          <div>
            <h2 className="title-md">{strings.mcHomeTitle}</h2>
            <p className="prose">{strings.mcHomeIntro}</p>
            <p className="prose">
              <a className="quiet-link" href="/youtube-money-calculator/">
                {strings.mcHomeNote}
              </a>
            </p>
          </div>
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
