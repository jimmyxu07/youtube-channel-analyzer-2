import { Section, Points, Closing } from "../Layout";
import EstimatorCard from "./EstimatorCard";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import type { PageContent } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";

function md(text: string): Array<string | { link: string; label: string }> {
  const parts: Array<string | { link: string; label: string }> = [];
  let rest = text;
  while (true) {
    const m = /\[([^\]]+)\]\(([^)]+)\)/.exec(rest);
    if (!m) break;
    if (m.index > 0) parts.push(rest.slice(0, m.index));
    parts.push({ link: m[2], label: m[1] });
    rest = rest.slice(m.index + m[0].length);
  }
  if (rest) parts.push(rest);
  return parts;
}

function Rich({ text }: { text: string }) {
  return <>{md(text).map((part, i) =>
    typeof part === "string" ? part : <a key={i} href={part.link}>{part.label}</a>
  )}</>;
}

export default function YoutubeMoneyCalculatorPage({ content }: { content: PageContent }) {
  const s = uiStringsFor("en");
  return (
    <>
      <SiteHeader />
      <main id="main">
        <Section id="estimator" level={1} title={content.h1} lead={<Rich text={content.heroText} />} />
        <Section id="tool" title={content.sections[0].title} lead={content.sections[0].body}>
          <EstimatorCard s={s.estimator} />
        </Section>
        <Section id="how-estimates-work" title={content.sections[1].title} lead={content.sections[1].body}>
          <Points items={(content.sections[1].steps ?? []).map((st) => ({ title: st.title, text: st.body, key: st.title }))} ordered />
        </Section>
        <Section id="faq" title={content.sections[2].title} lead={content.sections[2].body}>
          {(content.faq ?? []).map((f) => (
            <details key={f.question} className="faq-item">
              <summary>{f.question}</summary>
              <p><Rich text={f.answer} /></p>
            </details>
          ))}
        </Section>
        <Closing
          id="back"
          title={s.estimator.closingTitle}
          line={s.estimator.closingLine}
          action={<a className="btn-primary" style={{ width: "auto", textDecoration: "none" }} href="#estimator">{s.estimator.closingAction}</a>}
        />
      </main>
      <SiteFooter />
    </>
  );
}
