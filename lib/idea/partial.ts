/**
 * Pulls sub-feature names out of the Splitter agent's JSON while it is still being written, so the page can show
 * them streaming in. Only "name" keys exist inside subFeatures, so a forgiving regex over the partial
 * text is enough; a name counts once its closing quote has arrived.
 */
const NAME = /"name"\s*:\s*"((?:[^"\\]|\\.)*)"/g;

export function featureNames(partialJson: string): string[] {
  const names: string[] = [];
  for (const m of partialJson.matchAll(NAME)) {
    try {
      names.push(JSON.parse(`"${m[1]}"`));
    } catch {
      names.push(m[1]);
    }
  }
  return names;
}

const LEVEL = /"level"\s*:\s*"(none|automation|ml|llm|agent)"/g;

/** The Planner agent's levels written so far, in order. */
export function levelsSoFar(partialJson: string): ("none" | "automation" | "ml" | "llm" | "agent")[] {
  return [...partialJson.matchAll(LEVEL)].map((m) => m[1] as "none" | "automation" | "ml" | "llm" | "agent");
}
