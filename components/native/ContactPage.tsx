"use client";

import { useState, type FormEvent } from "react";
import { Section, Points, Closing } from "../Layout";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import type { PageContent } from "@/lib/content";
import { renderCopy } from "../../lib/renderCopy";

type Item = { title: string; body: string };

export default function ContactPage({ content }: { content: PageContent }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const what = content.sections.find((s) => s.id === "what-to-write");
  const limits = content.sections.find((s) => s.id === "limits");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setStatus("Sending…");
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: (form.elements.namedItem("email") as HTMLInputElement)?.value ?? "",
          message: (form.elements.namedItem("message") as HTMLTextAreaElement)?.value ?? "",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && data.ok !== false) {
        setStatus("Message stored. The owner reads every message and replies by email.");
        form.reset();
      } else {
        setStatus(data.error ? `Could not store the message: ${data.error}` : "Could not store the message. Please try again.");
      }
    } catch {
      setStatus("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SiteHeader />
      <main id="main">
        <div className="container page-head">
          <h1>{content.h1}</h1>
          <p className="lede">{renderCopy(content.heroText)}</p>
        </div>

        <Section id="write" title="Write to the owner">
          <form data-shipsite-contact className="contact-form" onSubmit={onSubmit}>
            <div className="field">
              <label htmlFor="contact-email">Your email</label>
              <input
                className="input"
                id="contact-email"
                type="email"
                name="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
              />
            </div>
            <div className="field">
              <label htmlFor="contact-message">Message</label>
              <textarea
                className="input"
                id="contact-message"
                name="message"
                required
                rows={7}
                placeholder="A wrong result, a missing feature, a billing question or a privacy request."
              />
            </div>
            <button className="btn-primary" type="submit" aria-busy={busy} disabled={busy}>
              {busy ? "Sending…" : "Send the message"}
            </button>
            <p data-shipsite-status role="status" aria-live="polite" className="form-status">
              {status}
            </p>
          </form>
        </Section>

        {what ? (
          <Section id={what.id} title={what.title} lead={what.body}>
            <Points
              items={(what.items ?? []).map((i: Item) => ({ title: i.title, text: i.body, key: i.title }))}
            />
          </Section>
        ) : null}

        {limits ? (
          <Section id={limits.id} title={limits.title} lead={limits.body} />
        ) : null}

        <Closing
          id="back"
          title="Read a channel's health card"
          line="Back to the analyzer — two free analyses a day."
          action={
            <a className="btn-primary" style={{ textDecoration: "none" }} href="/#tool">
              Analyze a channel now
            </a>
          }
        />
      </main>
      <SiteFooter />
    </>
  );
}
