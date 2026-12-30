import { uiStringsFor } from "@/lib/ui-strings";

// A credited raster figure, shared by every page that ships one: the image,
// then the credit line with the photographer and a link to the source.
export type SectionImage = { src: string; alt: string; credit?: string; sourceUrl?: string };

export default function CreditFigure({
  image,
  strings,
}: {
  image: SectionImage;
  strings: ReturnType<typeof uiStringsFor>;
}) {
  const viaPexels = (image.credit ?? "").includes("via Pexels");
  const name = viaPexels ? image.credit!.replace(/\s*via Pexels$/, "") : (image.credit ?? "");
  return (
    <figure className="credit-figure">
      <img src={image.src} alt={image.alt} loading="lazy" width={960} height={640} />
      <figcaption className="figure-credit">
        <span>{strings.imageCreditPrefix} {name}</span>
        {image.sourceUrl ? (
          <span>
            {" "}via{" "}
            <a href={image.sourceUrl} rel="noopener">
              Pexels
            </a>
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}
