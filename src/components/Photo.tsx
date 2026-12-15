import type { Photo as PhotoT } from "@/data/credits";

/** Responsive, lazy-loaded reference photograph with attribution. Never labelled as the prototype. */
export default function Photo({
  photo,
  className = "",
  sizes = "(min-width: 1024px) 50vw, 100vw",
  priority = false,
  caption = true,
  fit = "cover",
  position,
  aspect,
}: {
  photo: PhotoT;
  className?: string;
  sizes?: string;
  priority?: boolean;
  caption?: boolean;
  fit?: "cover" | "contain";
  position?: string;
  aspect?: string;
}) {
  return (
    <figure className={`pixel-card-flat bg-white p-2 ${className}`} style={{ margin: 0 }}>
      <div className="relative overflow-hidden bg-cream" style={{ aspectRatio: aspect ?? `${photo.w} / ${photo.h}` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/images/${photo.file}.jpg`}
          srcSet={`/images/${photo.file}-sm.jpg 640w, /images/${photo.file}.jpg 1400w`}
          sizes={sizes}
          alt={photo.alt}
          width={photo.w}
          height={photo.h}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "auto"}
          className="reveal absolute inset-0 h-full w-full"
          style={{ objectFit: fit, objectPosition: position }}
        />
      </div>
      {caption && (
        <figcaption className="px-1 pt-2 text-[13px] leading-snug text-graphite">
          {photo.caption} ·{" "}
          <a className="underline underline-offset-2 hover:text-ink" href={photo.url} target="_blank" rel="noreferrer noopener">
            {photo.credit}
          </a>
        </figcaption>
      )}
    </figure>
  );
}
