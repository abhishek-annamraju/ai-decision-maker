import Image from "next/image";

/**
 * The hero photo behind every page. On the home page it is full-bleed behind the header and hero, is
 * the largest paint (so it loads with high priority), and fades into the page below. On the planning
 * pages it stays fixed behind the whole page with a softer wash, so the cards on top stay readable.
 */
export function HeroBackdrop({ variant = "home" }: { variant?: "home" | "page" }) {
  const home = variant === "home";
  return (
    <div
      aria-hidden="true"
      className={
        home
          ? "pointer-events-none absolute inset-x-0 top-0 -z-10 h-[46rem] overflow-hidden sm:h-[44rem]"
          : "pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      }
    >
      <Image
        src="/home/hero.webp"
        alt=""
        fill
        priority={home}
        fetchPriority={home ? "high" : "auto"}
        sizes="100vw"
        className="object-cover object-[72%_center]"
      />
      {home ? (
        <>
          <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/55 to-background/0 dark:from-background/95 dark:via-background/80 dark:to-background/50" />
          <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-b from-transparent to-background" />
        </>
      ) : (
        <div className="absolute inset-0 bg-gradient-to-r from-background/85 via-background/65 to-background/40 dark:from-background/95 dark:via-background/85 dark:to-background/70" />
      )}
    </div>
  );
}
