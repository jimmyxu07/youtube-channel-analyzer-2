import type { NativeRouteProps } from "./registry";
import type { PageContent } from "../../lib/content";
import { Section, Points, Cards, Closing } from "../Layout";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import ChannelAnalyzerCard from "./ChannelAnalyzerCard";
import EstimatorCard from "./EstimatorCard";
import { defaultUiStrings } from "../../lib/ui-strings";
import { renderCopy } from "../../lib/renderCopy";

type Step = { title: string; body: string };
type Item = { title: string; body: string };

// Frozen copy carries one markdown-style link, e.g. "[label](/route/)".
function mdLinks(text: string): (string | { label: string; href: string })[] {
  const parts: (string | { label: string; href: string })[] = [];
  const re = /\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push({ label: m[1], href: m[2] });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

function RichText({ text }: { text: string }) {
  return (
    <>
      {mdLinks(text).map((part, i) =>
        typeof part === "string" ? (
          part
        ) : (
          <a key={i} href={part.href}>
            {part.label}
          </a>
        ),
      )}
    </>
  );
}

export default function HomePage({ content }: NativeRouteProps) {
  const c: PageContent = content;
  const s = defaultUiStrings.analyzer;
  const tool = c.sections.find((sec) => sec.id === "tool");
  const how = c.sections.find((sec) => sec.id === "how-it-works");
  const faq = c.sections.find((sec) => sec.id === "faq");

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">
        <div className="wrap hero">
          <div className="hero-copy">
            <h1>{c.h1}</h1>
            <p className="lede">
              <RichText text={c.heroText} />
            </p>
          </div>
          <div className="hero-tool" id="tool">
            <ChannelAnalyzerCard s={s} />
          </div>
        </div>

        <section className="wrap est-section" id="estimate" aria-label="Estimate earnings without a channel link">
          <EstimatorCard s={defaultUiStrings.estimator} />
        </section>

        {tool ? (
          <Section title={tool.title} id={tool.id}>
            <p className="section-lede">{tool.body}</p>
            <Points
              items={(tool.items ?? []).map((i: Item) => ({ title: i.title, text: i.body, key: i.title }))}
            />
          </Section>
        ) : null}

        {how ? (
          <Section title={how.title} id={how.id} band>
            <p className="section-lede">{how.body}</p>
            <ol className="steps">
              {(how.steps ?? []).map((st: Step) => (
                <li key={st.title}>
                  <h3>{st.title}</h3>
                  <p>
                    <RichText text={st.body} />
                  </p>
                </li>
              ))}
            </ol>
          </Section>
        ) : null}

        {faq ? (
          <Section title={faq.title} id={faq.id}>
            <p className="section-lede">{renderCopy(faq.body)}</p>
            <div className="faq-list">
              {(c.faq ?? []).map((q) => (
                <details key={q.question} className="faq-item">
                  <summary>{q.question}</summary>
                  <p>
                    <RichText text={q.answer} />
                  </p>
                </details>
              ))}
            </div>
            <Closing
              id="tool-cta"
              title="Read a channel's health card"
              action={<a className="btn-primary" style={{ textDecoration: "none" }} href="#tool">Analyze a channel now</a>}
            />
          </Section>
        ) : null}
      </main>
      <SiteFooter />
    </>
  );
}
