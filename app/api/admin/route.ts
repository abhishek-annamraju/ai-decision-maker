import { z } from "zod";
import { adminCookie, adminKey, isAdmin, keyMatches, keyToken } from "@/lib/visits/key";
import { store } from "@/lib/visits/store";
import { buildView } from "@/lib/visits/view";

export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" };

/** The admin view, for a browser holding the key's cookie. */
export async function GET(req: Request) {
  // Locked is a normal state for this page, not an error.
  if (!isAdmin(req)) return Response.json({ locked: true, keyOn: !!adminKey() }, { headers: NO_STORE });
  const days = Number(new URL(req.url).searchParams.get("days") ?? 7) || 7;
  const s = store();
  try {
    const { visits, ideas } = await s.since(Math.max(1, Math.min(90, days)));
    return Response.json({ ...buildView(visits, ideas, days), storage: s.kind }, { headers: NO_STORE });
  } catch (e) {
    console.error("admin view failed:", (e as Error).message);
    return Response.json({ error: "Couldn’t read the visits. Check the database connection." }, { status: 500, headers: NO_STORE });
  }
}

/** Unlock with the key: a short-lived, httpOnly cookie. */
export async function POST(req: Request) {
  const parsed = z.object({ key: z.string().max(200) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Send the key." }, { status: 400 });
  if (!adminKey()) return Response.json({ error: "Key access is off: set ADMIN_KEY on the server." }, { status: 403 });
  if (!keyMatches(parsed.data.key)) {
    await new Promise((r) => setTimeout(r, 600)); // slows down guessing
    return Response.json({ error: "Wrong key." }, { status: 401 });
  }
  return Response.json({ ok: true }, { headers: { "set-cookie": adminCookie(keyToken(adminKey()!)), ...NO_STORE } });
}

/** Lock: forget the key on this browser. */
export async function DELETE() {
  return Response.json({ ok: true }, { headers: { "set-cookie": adminCookie(null), ...NO_STORE } });
}
