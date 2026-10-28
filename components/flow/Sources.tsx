import type { Source } from "@/lib/flow/schema";

/** The pages Nex's research checked, tucked away until wanted. */
export function Sources({ sources }: { sources: Source[] }) {
  if (sources.length === 0) return null;
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer text-muted hover:text-foreground">Sources Nex checked ({sources.length})</summary>
      <ul className="mt-1.5 grid gap-1 pl-4">
        {sources.map((s) => (
          <li key={s.url} className="list-disc">
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="break-words text-accent underline-offset-2 hover:underline">
              {s.title}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
