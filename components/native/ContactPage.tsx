"use client";

import { useState } from "react";
import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { renderRich } from "./copy";
import type { NativeRouteProps } from "./registry";

type Cta = { label: string; href: string; primary: boolean };
type Section = { id: string; title: string; body: string; items?: { title: string; body: string }[] };
type PageContent = {
  h1: string;
  heroText: string;
  ctas?: Cta[];
  sections: Section[];
  faq?: { question: string; answer: string }[];
  lastUpdated?: string;
};

export default function ContactPage({ content, config }: NativeRouteProps) {
  const copy = content as unknown as PageContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;
  const [state, setState] = useState<"idle" | "sending" | "stored" | "failed">("idle");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setState("sending");
    try {
      const data = new FormData(form);
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.get("name"),
          email: data.get("email"),
          message: data.get("message"),
          path: window.location.pathname,
        }),
      });
      if (response.ok) {
        setState("stored");
        form.reset();
      } else {
        setState("failed");
      }
    } catch {
      setState("failed");
    }
  }

  return (
    <SiteChrome config={chrome}>
      <section className="band hero-band" id="contact">
        <div className="container narrow">
          <h1>{copy.h1}</h1>
          <p className="lede">{copy.heroText}</p>
        </div>
      </section>
      <section className="section" id="reach-us">
        <div className="container contact-grid">
          <div>
            {copy.sections.map((section) => (
              <div className="contact-fact" key={section.id} id={section.id}>
                <h2 className="title-sm">{section.title}</h2>
                <div className="prose">{renderRich(section.body)}</div>
                {section.items?.length ? (
                  <ul className="plain-list">
                    {section.items.map((item) => (
                      <li key={item.title}>
                        <h3>{item.title}</h3>
                        <p>{renderRich(item.body)}</p>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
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
          <div className="contact-card">
            <h2 className="title-md">{strings.contactTitle}</h2>
            <form data-shipsite-contact onSubmit={submit} noValidate>
              <label htmlFor="contact-name">{strings.contactNameLabel}</label>
              <input id="contact-name" name="name" type="text" autoComplete="name" maxLength={200} className="input" />
              <label htmlFor="contact-email">{strings.contactEmailLabel}</label>
              <input id="contact-email" name="email" type="email" required autoComplete="email" className="input" />
              <label htmlFor="contact-message">{strings.contactMessageLabel}</label>
              <textarea id="contact-message" name="message" rows={7} required className="textarea" />
              <button className="btn btn-primary" type="submit" disabled={state === "sending"} aria-busy={state === "sending"}>
                {state === "sending" ? strings.contactSending : strings.contactSend}
              </button>
              <p data-shipsite-status role="status" aria-live="polite" className="form-status">
                {state === "stored" ? strings.contactStored : state === "failed" ? strings.contactFailed : ""}
              </p>
            </form>
            <p className="fine">{strings.contactOrEmail}</p>
          </div>
        </div>
      </section>
      {copy.faq?.length ? (
        <section className="section-tight" id="faq">
          <div className="container narrow">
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
      {copy.ctas?.length ? (
        <section className="closing-band">
          <div className="inner">
            {copy.ctas.map((cta) => (
              <p key={cta.href}>
                <a className={cta.primary ? "btn btn-on-dark" : "btn btn-outline-on-dark"} href={cta.href}>
                  {cta.label}
                </a>
              </p>
            ))}
          </div>
        </section>
      ) : null}
    </SiteChrome>
  );
}
