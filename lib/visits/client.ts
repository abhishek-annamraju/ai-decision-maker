/**
 * The browser side of the visit beacon (components/VisitBeacon.tsx): one ViewClock per page view, a
 * "still here" signal while the page stays open, a last one when it closes or the visitor moves to
 * another page, and what the demo player reports on the way (reportDemo). Never in the way of the
 * page: every send is fire-and-forget. See lib/visits/track.ts.
 */
import { HIDDEN_PING_MS, PING_MS, ViewClock, type DemoReport, type EndReason, type Ping } from "@/lib/visits/track";

interface View {
  id: string;
  path: string;
  clock: ViewClock;
  seq: number;
  sentAt: number;
  started: ReturnType<typeof setTimeout> | null;
  soon: ReturnType<typeof setTimeout> | null;
  last: DemoReport | null;
  off: () => void;
}

let view: View | null = null;
/** A demo report that came before its page view started (the player mounts before the beacon runs). */
let pending: { path: string; r: DemoReport | null } | null = null;
let memo: string | null = null;
/** The page last opened, to start again if the browser brings it back from its back-forward cache. */
let lastPath: string | null = null;
let restoreHooked = false;
const SESSION_KEY = "afc_tab";
const clock = () => performance.now();
/** After the demo moves to another step, it reports this soon rather than waiting for the next signal. */
const STEP_PING_MS = 2000;

export function newId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** This tab's session: kept for as long as the tab is open, gone when it closes. No cookie. */
function sessionId() {
  try {
    let s = sessionStorage.getItem(SESSION_KEY);
    if (!s) sessionStorage.setItem(SESSION_KEY, (s = newId()));
    return s;
  } catch {
    return (memo ??= newId());
  }
}

function post(url: string, body: unknown) {
  const text = JSON.stringify(body);
  try {
    if (!navigator.sendBeacon?.(url, new Blob([text], { type: "text/plain" }))) fetch(url, { method: "POST", body: text, keepalive: true }).catch(() => {});
  } catch {
    /* never get in the way of the page */
  }
}

function ping(end?: EndReason) {
  if (!view) return;
  view.clock.tick(clock());
  view.seq += 1;
  view.sentAt = clock();
  const s = view.clock.snapshot();
  const body: Ping = { view: view.id, seq: view.seq, activeMs: s.activeMs, hidden: !view.clock.visible, end, demo: s.demo };
  post("/api/visit/ping", body);
}

/** A page opened (or the visitor moved to it): the previous one ends as "moved". */
export function startView(path: string, referrer: string | null) {
  endView("moved");
  const v: View = {
    id: newId(),
    path,
    clock: new ViewClock(clock(), document.visibilityState === "visible"),
    seq: 0,
    sentAt: clock(),
    started: null,
    soon: null,
    last: null,
    off: () => {},
  };
  const onVisibility = () => {
    v.clock.setVisible(document.visibilityState === "visible", clock());
    ping();
  };
  // Closing the tab, reloading or going to another site ends the view, even if the browser keeps the
  // page in its back-forward cache; if it brings it back, that's a new view (see below).
  const onHide = () => endView("closed");
  const timer = setInterval(() => {
    if (v.clock.visible || clock() - v.sentAt >= HIDDEN_PING_MS - 1000) ping();
  }, PING_MS);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onHide);
  v.off = () => {
    clearInterval(timer);
    if (v.soon) clearTimeout(v.soon);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("pagehide", onHide);
  };
  lastPath = path;
  if (!restoreHooked) {
    restoreHooked = true;
    window.addEventListener("pageshow", (e) => {
      if (e.persisted && !view && lastPath) startView(lastPath, null);
    });
  }
  if (pending?.path === path) v.clock.setDemo(pending.r, clock());
  pending = null;
  view = v;
  // Sent on the next turn, so a view React mounts and drops straight away (strict mode in dev) is never recorded.
  v.started = setTimeout(() => {
    v.started = null;
    post("/api/visit", { path, referrer, view: v.id, session: sessionId(), hidden: !v.clock.visible });
  }, 0);
}

export function endView(reason: EndReason) {
  const v = view;
  if (!v) return;
  if (v.started) clearTimeout(v.started);
  else ping(reason);
  v.off();
  view = null;
}

/** What the demo player is showing now; null when it goes away. */
export function reportDemo(r: DemoReport | null) {
  const path = location.pathname;
  const v = view;
  if (!v || v.path !== path) {
    pending = { path, r };
    return;
  }
  v.clock.setDemo(r, clock());
  // A new step, a start or the end: tell the server soon, so the admin page keeps up.
  const moved = !!r && (r.step !== v.last?.step || r.done !== v.last?.done);
  v.last = r;
  if (moved && !v.soon)
    v.soon = setTimeout(() => {
      v.soon = null;
      if (view === v && !v.started) ping();
    }, STEP_PING_MS);
}
