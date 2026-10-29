import type { NexEvent, NexRequest } from "@/lib/flow/schema";

/** Reads the /api/nex stream: one JSON event per line. */
export async function* readEvents(res: Response): AsyncGenerator<NexEvent> {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) if (line.trim()) yield JSON.parse(line);
    if (done) break;
  }
  if (buffer.trim()) yield JSON.parse(buffer);
}

/**
 * Sends one request to Nex and hands each event to `onEvent`. A failed response becomes an error event,
 * so callers handle every outcome in one place.
 */
export async function askNex(request: NexRequest, onEvent: (event: NexEvent) => void, signal?: AbortSignal): Promise<void> {
  try {
    const res = await fetch("/api/nex", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      signal,
    });
    if (!res.ok || !res.body) {
      const err = await res.json().catch(() => null);
      onEvent({ type: "error", code: err?.code ?? "failed", message: err?.message ?? "Something went wrong. Please try again." });
      return;
    }
    for await (const event of readEvents(res)) onEvent(event);
  } catch {
    if (!signal?.aborted) onEvent({ type: "error", code: "failed", message: "Couldn’t reach the server. Check your connection and try again." });
  }
}
