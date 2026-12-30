import { LegalDoc } from "./LegalDoc";
import type { NativeRouteProps } from "./registry";

// The cookies table is frozen plan copy: the site's three real cookies,
// their purpose and their lifetime, exactly as the cookie policy states them.
const COOKIE_TABLE = {
  caption: "Cookies set by Youtube Channel Analyzer",
  columns: ["Cookie", "Purpose", "Lifetime"],
  rows: [
    [
      "Allowance counter",
      "Remembers that an anonymous visitor has used the day's 2 free analyses, without storing any identifying detail",
      "Up to 24 hours",
    ],
    [
      "Sign-in session",
      "Keeps you signed in after signing in with Google, so your monthly allowance applies on every visit",
      "Until you sign out",
    ],
    [
      "Checkout session",
      "Connects your browser to an in-progress checkout so the plan activates on return",
      "Up to 24 hours",
    ],
  ],
};

export default function CookiesPage({ content, config }: NativeRouteProps) {
  const copy = content as {
    h1: string;
    heroText?: string;
    ctas?: { label: string; href: string; primary?: boolean }[];
    sections: { id: string; title: string; body: string }[];
    faq?: { question: string; answer: string }[];
  };
  const withTable = {
    ...copy,
    sections: copy.sections.map((section) =>
      section.id === "cookies-we-set" ? { ...section, table: COOKIE_TABLE } : section,
    ),
  };
  return <LegalDoc config={config as never} copy={withTable as never} />;
}
