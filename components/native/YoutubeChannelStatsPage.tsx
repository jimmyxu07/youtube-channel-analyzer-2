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

// The full-statistics variant of the analyzer: the shared health-card tool
// leads the first screen (the input opens filled with the sample channel, so
// the opening example runs on the first click of the primary button), the
// lede sits under it, and the sections follow in the content's own order —
// how the card works, what you get beside the data source, the reading guide
// with the analytics photograph beside it, the closing line back to the tool,
// and the FAQ last.
export default function YoutubeChannelStatsPage({
  route,
  content,
  config,
}: NativeRouteProps & {
  related?: { note: string; links: { label: string; href: string }[] };
}) {
  const copy = content as unknown as PageContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;
  const byId = new Map(copy.sections.map((s) => [s.id, s]));
  const analyzer = byId.get("analyzer");
  const whatYouGet = byId.get("what-you-get");
  const dataSource = byId.get("data-source");
  const howToRead = byId.get("how-to-read");
  const closing = byId.get("closing");
  const sideCtas = (copy.ctas ?? []).filter((c) => c.href !== "/youtube-channel-stats/");

  return (
    <SiteChrome config={chrome}>
      {/* First screen: one headline line, the analyzer, then the lede. */}
      <section className="band hero-band" id="tool">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1>{copy.h1}</h1>
          </div>
          <ChannelHealthTool
            strings={strings}
            placeholder={strings.csInputPlaceholder}
          />
          <div className="hero-under">
            <p className="lede">{renderRich(copy.heroText)}</p>
            {sideCtas.length ? (
              <p className="hero-aside">
                {sideCtas.map((cta, i) => (
                  <span key={cta.href}>
                    {i > 0 ? <span aria-hidden="true"> · </span> : null}
                    <a className="quiet-link" href={cta.href}>
                      {cta.label}
                    </a>
                  </span>
                ))}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <article>
        {/* How the card works: the section's prose and its three steps in the
            reading column — the tool they describe sits above, not beside. */}
        {analyzer ? (
          <section className="section" id="analyzer">
            <div className="container doc-col">
              <h2 className="title-md">{analyzer.title}</h2>
              <div className="prose">
                {renderRich(analyzer.body)}
                {analyzer.steps?.length ? (
                  <ol className="steps">
                    {analyzer.steps.map((step) => (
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
            </div>
          </section>
        ) : null}

        {/* What you get (the long reading column) beside where the data
            comes from (the short one) — one row, both columns on the same
            top line. */}
        {whatYouGet && dataSource ? (
          <section className="section" id="what-you-get">
            <div className="container home-row">
            <div className="row-main">
              <h2 className="title-md">{whatYouGet.title}</h2>
              <div className="prose">{renderRich(whatYouGet.body)}</div>
              {whatYouGet.items?.length ? (
                <ul className="fact-list">
                  {whatYouGet.items.map((item) => (
                    <li key={item.title}>
                      <strong>{item.title}</strong>
                      <p>{renderRich(item.body)}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <div className="row-side" id="data-source">
              <h2 className="title-md">{dataSource.title}</h2>
              <div className="prose">{renderRich(dataSource.body)}</div>
              {dataSource.items?.length ? (
                <ul className="fact-list">
                  {dataSource.items.map((item) => (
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
        ) : null}

        {/* How to read the card: the reading column with the analytics
            photograph as an attributed figure beside it. In the DOM the
            reading comes first, so on a phone the photograph drops below
            its section, never above the tool. */}
        {howToRead ? (
          <section className="section" id="how-to-read">
            <div className="container home-row media-row">
            <div className="row-main">
              <h2 className="title-md">{howToRead.title}</h2>
              <div className="prose">{renderRich(howToRead.body)}</div>
              {howToRead.items?.length ? (
                <ul className="fact-list">
                  {howToRead.items.map((item) => (
                    <li key={item.title}>
                      <strong>{item.title}</strong>
                      <p>{renderRich(item.body)}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <div className="row-side row-media">
              <figure className="credit-figure">
                <picture>
                  <source
                    type="image/avif"
                    srcSet="/images/derived/analytics-review-laptop.w480.avif"
                  />
                  <source
                    type="image/webp"
                    srcSet="/images/derived/analytics-review-laptop.w480.webp"
                  />
                  <img
                    src="/images/analytics-review-laptop.png"
                    alt="Overhead view of hands reviewing charts on a laptop, printed graphs spread on the desk"
                    loading="lazy"
                    width={867}
                    height={1300}
                  />
                </picture>
                <figcaption className="figure-credit">
                  Photo via{" "}
                  <a href="https://www.pexels.com" rel="noopener">
                    Pexels
                  </a>
                </figcaption>
              </figure>
            </div>
            </div>
          </section>
        ) : null}

        {/* The page's closing action says the tool's own verb and links back
            to the analyzer at the top. */}
        {closing ? (
          <section className="section-tight" id="closing">
            <div className="container doc-col">
              <h2 className="title-md">{closing.title}</h2>
              <div className="prose">
                {renderRich(closing.body)}
                <p>
                  <a className="link-btn" href="#tool">
                    {strings.csCloseCta}
                  </a>
                </p>
              </div>
            </div>
          </section>
        ) : null}

        {/* FAQ last: the questions that remain once the page has made its
            case. */}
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
              {route.lastModified ? (
                <p className="doc-updated">
                  Last updated{" "}
                  <time dateTime={route.lastModified}>
                    {new Intl.DateTimeFormat("en-GB", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                      timeZone: "UTC",
                    }).format(new Date(`${route.lastModified}T00:00:00Z`))}
                  </time>
                </p>
              ) : null}
            </div>
          </section>
        ) : null}
      </article>
    </SiteChrome>
  );
}
