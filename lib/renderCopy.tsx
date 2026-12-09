import type { ReactNode } from "react";

type Part = string | { label: string; href: string };

/** Splits approved copy text into plain parts and `[label](href)` links. */
export function mdLinks(text: string): Part[] {
  const out: Part[] = [];
  const re = /\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push({ label: m[1], href: m[2] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Component form, for JSX props that want a node. */
export function Rich({ text }: { text: string }) {
  return <>{renderCopy(text)}</>;
}

/** Renders approved copy prose, turning its markdown links into real anchors. */
export function renderCopy(text: string): ReactNode[] {
  return mdLinks(text).map((part, i) =>
    typeof part === "string" ? (
      part
    ) : (
      <a key={i} href={part.href}>
        {part.label}
      </a>
    ),
  );
}
