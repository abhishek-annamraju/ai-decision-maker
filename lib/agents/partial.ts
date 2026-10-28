/**
 * Pulls values out of an agent's JSON while it is still being written, so the page can show sub-steps,
 * levels and models landing live. A forgiving regex over the partial text is enough because each key
 * we watch appears only inside the list we care about; a value counts once its closing quote arrives.
 */
export function stringsFor(key: string, partialJson: string): string[] {
  const re = new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`, "g");
  return [...partialJson.matchAll(re)].map((m) => {
    try {
      return JSON.parse(`"${m[1]}"`) as string;
    } catch {
      return m[1];
    }
  });
}
