import { uiStringsFor } from "@/lib/ui-strings";

export type SectionImage = {
  src: string;
  alt: string;
  credit?: string;
  sourceUrl?: string;
};

// One figure format for every inner page: the photo the content names, shown
// at the reading column, with a credit line ("Photo: <name> via Pexels").
export default function SectionFigure({
  image,
  strings,
  alt,
}: {
  image: SectionImage;
  strings: ReturnType<typeof uiStringsFor>;
  alt?: string;
}) {
  const credit = image.credit ?? "";
  const viaPexels = credit.includes("via Pexels");
  const name = viaPexels ? credit.replace(/\s*via Pexels$/, "") : credit;
  return (
    <figure className="credit-figure">
      <img src={image.src} alt={alt ?? image.alt} loading="lazy" width={960} height={640} />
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
