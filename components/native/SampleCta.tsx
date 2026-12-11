"use client";

// The one primary action under the homepage's sample card: take the visitor
// back to the tool input and put the focus in it, ready to paste.
import type { UiStrings } from "@/lib/ui-strings";

export default function SampleCta({ strings }: { strings: UiStrings }) {
  return (
    <p className="sample-cta">
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => {
          const el = document.getElementById("channel-health-input");
          if (!el) return;
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          if (el instanceof HTMLElement) el.focus({ preventScroll: true });
        }}
      >
        {strings.sampleCta}
      </button>
    </p>
  );
}
