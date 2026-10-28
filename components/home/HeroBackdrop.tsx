import Image from "next/image";

/**
 * The home hero's photo, full-bleed behind the header and hero. It is the page's largest paint, so it
 * loads with high priority. Overlays keep the headline readable (stronger on the left, where the text
 * sits, and in dark mode) and fade the photo into the page background below.
 */
export function HeroBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[46rem] overflow-hidden sm:h-[44rem]">
      <Image
        src="/home/hero.webp"
        alt=""
        fill
        priority
        fetchPriority="high"
        sizes="100vw"
        className="object-cover object-[72%_center]"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/55 to-background/0 dark:from-background/95 dark:via-background/80 dark:to-background/50" />
      <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-b from-transparent to-background" />
    </div>
  );
}
