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

/** A string value that may still be being written (no closing quote yet), unescaped as far as it goes. */
export function partialString(key: string, partialJson: string): string {
  const m = partialJson.match(new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)`));
  if (!m) return "";
  // Drop a trailing lone backslash or half-written \u escape, then unescape what is complete.
  const body = m[1].replace(/\\(u[0-9a-fA-F]{0,3})?$/, "");
  try {
    return JSON.parse(`"${body}"`) as string;
  } catch {
    return body;
  }
}
