"use client";

import { useEffect, useState } from "react";

import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { renderRich } from "./copy";
import type { NativeRouteProps } from "./registry";

// Brand logo download page: the site's own mark at 512×512 on a plain white
// background. The <img> preview stays for the eye; the download is served as
// a real PNG (SVG is not accepted by every store, e.g. Waffo's logo upload),
// converted client-side: the page fetches /brand/logo.svg, rasterises it onto
// a 512×512 white canvas and hands the blob to a normal "download" link.
const SVG_URL = "/brand/logo.svg";
const SIZE = 512;
const PNG_NAME = "youtube-channel-analyzer-logo.png";

async function rasterizeLogo(): Promise<Blob> {
  const svgText = await (await fetch(SVG_URL)).text();
  const svgUrl = URL.createObjectURL(
    new Blob([svgText], { type: "image/svg+xml" })
  );
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("SVG could not be loaded"));
      img.src = svgUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.drawImage(image, 0, 0, SIZE, SIZE);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png")
    );
    if (!blob) throw new Error("PNG encoding failed");
    return blob;
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

export default function BrandLogoPage({ content, config }: NativeRouteProps) {
  const section = content.sections?.[0];
  const [pngUrl, setPngUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let revoked: string | null = null;
    let cancelled = false;
    rasterizeLogo()
      .then((blob) => {
        if (cancelled) return;
        revoked = URL.createObjectURL(blob);
        setPngUrl(revoked);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      if (revoked) URL.revokeObjectURL(revoked);
    };
  }, []);

  return (
    <SiteChrome config={config as ChromeConfig}>
      <section className="band hero-band" id="brand-logo">
        <div className="container narrow">
          <h1>{content.h1}</h1>
          <p className="lede">{renderRich(content.heroText)}</p>
        </div>
      </section>
      <section className="section" id="logo-download">
        <div className="container narrow">
          <figure
            className="brand-logo-figure"
            style={{ background: "#ffffff", margin: "0 auto", maxWidth: 512, padding: 0 }}
          >
            <img
              src={SVG_URL}
              width={512}
              height={512}
              alt="Youtube Channel Analyzer logo: green rounded square with a white play triangle and rising analytics bars"
              style={{ display: "block", width: "100%", height: "auto", maxWidth: 512 }}
            />
            {section?.body ? <figcaption style={{ padding: "0.75rem 1rem" }}>{renderRich(section.body)}</figcaption> : null}
          </figure>
          <p style={{ textAlign: "center", margin: "1.25rem 0 0" }}>
            {pngUrl ? (
              <a className="btn btn-primary" href={pngUrl} download={PNG_NAME}>
                Download PNG (512×512)
              </a>
            ) : failed ? (
              <span role="status">
                The PNG could not be prepared in this browser. Right-click the
                logo above and save it, or take a screenshot instead.
              </span>
            ) : (
              <span role="status" aria-busy="true">
                Preparing the PNG download…
              </span>
            )}
          </p>
        </div>
      </section>
    </SiteChrome>
  );
}
