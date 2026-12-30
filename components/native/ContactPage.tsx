"use client";

import { useState } from "react";
import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { renderRich } from "./copy";
import SectionFigure, { type SectionImage } from "./SectionFigure";
import type { NativeRouteProps } from "./registry";

type Cta = { label: string; href: string; primary: boolean };
type Item = { title: string; body: string };
type Section = { id: string; title: string; body: string; items?: Item[]; image?: SectionImage };
type PageContent = {
  h1: string;
  heroText: string;
  lastUpdated?: string;
  ctas?: Cta[];
  sections: Section[];
  faq?: { question: string; answer: string }[];
};

export default function ContactPage({ content, config }: NativeRouteProps) {
  const copy = content as unknown as PageContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;
  const [state, setState] = useState<"idle" | "sending" | "stored" | "failed">("idle");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      name: String(data.get("name") ?? ""),
      email: String(data.get("email") ?? ""),
      message: String(data.get("message") ?? ""),
      path: "/contact/",
    };
    setState("sending");
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error(String(response.status));
      setState("stored");
      form.reset();
    } catch {
      setState("failed");
    }
  }

  // The approved drawing: the form sits where the eye lands (span 7); beside
  // it (span 5) the writing notes with the sticky-note photograph, then the
  // quiet cannot-help prose. Sections keep their content order inside the
  // aside, so a Studio reorder moves the page with it.
  const whatToWrite = copy.sections.find((s) => s.id === "what-to-write");
  const cannotHelp = copy.sections.find((s) => s.id === "cannot-help");

  return (
    <SiteChrome config={chrome}>
      <section className="band hero-band" id="contact">
        <div className="container narrow">
          <h1>{copy.h1}</h1>
          <p className="lede">{renderRich(copy.heroText)}</p>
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

      <article className="contact-doc">
        <section className="section-tight" id="reach-us">
          <div className="container contact-grid">
            <div className="contact-card">
              <h2 className="title-md">{strings.contactTitle}</h2>
              <form data-shipsite-contact onSubmit={submit} noValidate>
                <div className="stack">
                  <div>
                    <label className="field-label" htmlFor="contact-name">
                      {strings.contactNameLabel}
                    </label>
                    <input id="contact-name" name="name" type="text" autoComplete="name" className="input" />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="contact-email">
                      {strings.contactEmailLabel}
                    </label>
                    <input id="contact-email" name="email" type="email" autoComplete="email" required className="input" />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="contact-message">
                      {strings.contactMessageLabel}
                    </label>
                    <textarea id="contact-message" name="message" rows={6} required className="textarea" />
                  </div>
                  <button className="btn btn-primary" type="submit" disabled={state === "sending"} aria-busy={state === "sending"}>
                    {state === "sending" ? strings.contactSending : strings.contactSend}
                  </button>
                  <p
                    className="form-status"
                    data-shipsite-status
                    role="status"
                    aria-live="polite"
                    data-kind={state === "stored" ? "ok" : state === "failed" ? "error" : undefined}
                  >
                    {state === "stored" ? strings.contactStored : state === "failed" ? strings.contactFailed : ""}
                  </p>
                </div>
              </form>
              <p className="prose prose-quiet reply-note">{strings.contactReplyNote}</p>
              <p className="fine">
                {strings.contactOrEmail}{" "}
                <a href={`mailto:${strings.contactEmailAddress}`}>{strings.contactEmailAddress}</a>
              </p>
            </div>
            <aside className="contact-aside">
              {whatToWrite ? (
                <section id="what-to-write">
                  <h2 className="title-sm">{whatToWrite.title}</h2>
                  <div className="prose prose-quiet">{renderRich(whatToWrite.body)}</div>
                  {whatToWrite.items?.length ? (
                    <div className="entry-list">
                      {whatToWrite.items.map((item) => (
                        <div key={item.title} className="entry">
                          <h3>{item.title}</h3>
                          <p>{renderRich(item.body)}</p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {whatToWrite.image ? (
                    <>
                      <SectionFigure image={whatToWrite.image} strings={strings} alt={strings.contactFigureAlt} />
                      <p className="fine">{strings.contactFigureCaption}</p>
                    </>
                  ) : null}
                </section>
              ) : null}
              {cannotHelp ? (
                <section id="cannot-help">
                  <h2 className="title-sm">{cannotHelp.title}</h2>
                  <div className="prose prose-quiet">{renderRich(cannotHelp.body)}</div>
                </section>
              ) : null}
            </aside>
          </div>
        </section>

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
            </div>
          </section>
        ) : null}
      </article>

      {copy.ctas?.length ? (
        <section className="closing-band">
          <div className="inner">
            <h2>{strings.contactCloseTitle}</h2>
            <p>
              <a className="btn btn-on-dark" href={copy.ctas[0].href}>
                {copy.ctas[0].label}
              </a>
            </p>
          </div>
        </section>
      ) : null}
    </SiteChrome>
  );
}
