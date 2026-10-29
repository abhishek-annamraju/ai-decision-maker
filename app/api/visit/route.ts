import { isSessionId, isViewId, store, visitorFrom } from "@/lib/visits/store";

export const dynamic = "force-dynamic";

/** A page view, sent as a beacon from every page (lib/visits/client.ts). It never fails the page: always 204. */
export async function POST(req: Request) {
  try {
    const body = JSON.parse((await req.text()) || "{}") as { path?: unknown; referrer?: unknown; view?: unknown; session?: unknown; hidden?: unknown };
    const path = typeof body.path === "string" ? body.path : "";
    // Only real pages, and only timed ones; the admin's own visits to /admin aren't counted.
    if (path.startsWith("/") && !path.startsWith("/admin") && !path.startsWith("/api") && isViewId(body.view)) {
      const v = visitorFrom(req.headers);
      await store().addVisit({
        viewId: body.view,
        sessionId: isSessionId(body.session) ? body.session : null,
        ip: v.ip,
        country: v.country,
        city: v.city,
        path,
        referrer: typeof body.referrer === "string" ? body.referrer.slice(0, 300) : null,
        userAgent: v.userAgent,
        hidden: body.hidden === true,
      });
    }
  } catch (e) {
    console.error("visit not recorded:", (e as Error).message);
  }
  return new Response(null, { status: 204 });
}
