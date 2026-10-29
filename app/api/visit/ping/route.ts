import { PingSchema, store } from "@/lib/visits/store";

export const dynamic = "force-dynamic";

/**
 * "Still here", or the last word when a page closes or the visitor moves on (lib/visits/client.ts).
 * Like the visit beacon it never fails the page: always 204, and anything malformed is dropped.
 */
export async function POST(req: Request) {
  try {
    const text = await req.text();
    const p = text.length <= 16_000 ? PingSchema.safeParse(JSON.parse(text || "{}")) : null;
    if (p?.success) await store().ping(p.data);
  } catch (e) {
    console.error("visit signal not recorded:", (e as Error).message);
  }
  return new Response(null, { status: 204 });
}
