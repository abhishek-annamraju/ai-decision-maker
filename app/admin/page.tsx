"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { clsx } from "clsx";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import type { ViewStatus } from "@/lib/visits/track";
import { IDEA_STAGES, STAGE_NAMES, type AdminView, type IdeaRow, type SessionRow, type VisitRow } from "@/lib/visits/view";

/**
 * /admin: who visited, by IP and by browser tab, how long each page was in view and whether they are
 * still there, how far the demo was watched, and how far each idea got through the six steps. It
 * opens with the admin key (ADMIN_KEY on the server) and stands outside the visit counts.
 */

type View = AdminView & { storage: "postgres" | "memory" };
type State = { kind: "loading" } | { kind: "locked"; keyOn: boolean } | { kind: "error"; message: string } | { kind: "open"; view: View };

const RANGES = [1, 7, 30, 90];
const when = (s: string) => new Date(s).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const place = (r: { country: string | null; city: string | null }) => [r.city, r.country].filter(Boolean).join(", ") || "—";
/** "45s", "2m 05s", "1h 03m". */
const dur = (ms: number | null | undefined) => {
  if (ms === null || ms === undefined) return "—";
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ${String(s % 60).padStart(2, "0")}s` : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
};
const STATUS: Record<ViewStatus, { label: string; cls: string }> = {
  here: { label: "On the page now", cls: "bg-[var(--success-soft)] text-success" },
  background: { label: "Open in a background tab", cls: "bg-[var(--warning-soft)] text-warning" },
  moved: { label: "Went to another page", cls: "bg-surface-2 text-foreground" },
  closed: { label: "Closed the tab or left", cls: "bg-surface-2 text-foreground" },
  lost: { label: "No signal", cls: "bg-[var(--danger-soft)] text-danger" },
};
function Status({ s, last }: { s: ViewStatus; last: string | null }) {
  const x = STATUS[s];
  return (
    <span className={clsx("inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-semibold", x.cls)}>
      {x.label}
      {s === "lost" && last ? ` since ${when(last)}` : ""}
    </span>
  );
}
const PathChip = ({ p }: { p: string }) => <span className="inline-flex items-center rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-foreground">{p}</span>;
/** Does this row match the filter? */
const hit = (f: string, xs: (string | null | undefined)[]) => !f || xs.some((x) => x?.toLowerCase().includes(f));

export default function AdminPage() {
  const [days, setDays] = useState(7);
  const [state, setState] = useState<State>({ kind: "loading" });
  const load = useCallback(async () => {
    const res = await fetch(`/api/admin?days=${days}`, { cache: "no-store" });
    const body = await res.json().catch(() => ({}));
    if (res.ok && (body as { locked?: boolean }).locked) setState({ kind: "locked", keyOn: !!(body as { keyOn?: boolean }).keyOn });
    else if (res.ok) setState({ kind: "open", view: body as View });
    else setState({ kind: "error", message: (body as { error?: string }).error ?? "Couldn’t load the admin view." });
  }, [days]);
  useEffect(() => {
    // Fetching on open and when the period changes is what this effect is for.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);
  const lock = async () => {
    await fetch("/api/admin", { method: "DELETE" });
    setState({ kind: "locked", keyOn: true });
  };

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-5 flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1 basis-full sm:basis-auto">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">Admin</p>
          <h1 className="font-display text-[1.75rem] font-semibold">Visitors and ideas</h1>
          <p className="text-sm text-muted">Everyone who opened the site, by IP address, and how far each idea got. Kept for 90 days.</p>
        </div>
        {state.kind === "open" && (
          <>
            <Button variant="secondary" onClick={load}>
              <Icon name="redo" size={14} /> Refresh
            </Button>
            <Button variant="secondary" onClick={lock}>
              <Icon name="lock" size={14} /> Lock
            </Button>
          </>
        )}
        <Link href="/" className="text-sm font-medium text-accent hover:underline">
          Open the app →
        </Link>
      </header>
      {state.kind === "loading" && <p className="text-sm text-muted">Loading…</p>}
      {state.kind === "locked" && <Unlock keyOn={state.keyOn} onOpen={load} />}
      {state.kind === "error" && (
        <p role="alert" className="max-w-md rounded-2xl border border-danger/30 bg-[var(--danger-soft)] p-4 text-sm">
          {state.message}
        </p>
      )}
      {state.kind === "open" && <Admin view={state.view} days={days} setDays={setDays} />}
    </div>
  );
}

function Unlock({ keyOn, onOpen }: { keyOn: boolean; onOpen: () => void }) {
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key }) });
    setBusy(false);
    if (res.ok) {
      setKey("");
      onOpen();
    } else setError(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Couldn’t unlock.");
  };
  if (!keyOn)
    return (
      <p className="card-shadow max-w-md rounded-2xl border bg-surface p-5 text-sm">
        Key access is off. Set <code className="rounded bg-surface-2 px-1">ADMIN_KEY</code> on the server to open this page.
      </p>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="card-shadow max-w-sm rounded-2xl border bg-surface p-5"
    >
      <label htmlFor="admin-key" className="flex items-center gap-1.5 text-sm font-semibold">
        <Icon name="lock" size={14} className="text-accent" /> Enter the admin key
      </label>
      <div className="mt-2 flex gap-2">
        <input
          id="admin-key"
          type="password"
          autoComplete="off"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? "admin-key-error" : undefined}
          className="min-h-11 min-w-0 flex-1 rounded-xl border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-accent"
        />
        <Button type="submit" disabled={busy || !key}>
          {busy ? "Checking…" : "Unlock"}
        </Button>
      </div>
      {error && (
        <p id="admin-key-error" role="alert" className="mt-2 text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      <p className="mt-3 text-xs text-muted">It stays unlocked on this browser for 12 hours, or until you lock it.</p>
    </form>
  );
}

function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="card-shadow rounded-2xl border bg-surface px-4 py-3">
      <div className="text-xs uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-1 font-mono text-2xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-muted">{hint}</div>}
    </div>
  );
}

function Panel({ id, title, note, children }: { id: string; title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="card-shadow rounded-2xl border bg-surface">
      <h2 id={id} className="border-b px-4 py-3 font-semibold">
        {title} {note && <span className="font-normal text-muted">· {note}</span>}
      </h2>
      {children}
    </section>
  );
}

function Admin({ view, days, setDays }: { view: View; days: number; setDays: (d: number) => void }) {
  const [filter, setFilter] = useState("");
  const f = filter.trim().toLowerCase();
  const rows = useMemo(() => view.visitors.filter((v) => hit(f, [v.ip, v.country, v.city, v.device, ...v.pages])), [view, f]);
  const demos = useMemo(() => view.demos.filter((r) => hit(f, [r.ip, r.country, r.city, r.device, r.path, r.demo_name])), [view, f]);
  const sessions = useMemo(() => view.sessions.filter((r) => hit(f, [r.ip, r.country, r.city, r.device, ...r.pages])), [view, f]);
  const recent = useMemo(() => view.recent.filter((r) => hit(f, [r.ip, r.country, r.city, r.device, r.path])), [view, f]);
  const ideas = useMemo(() => view.ideas.filter((r) => hit(f, [r.ip, r.idea, r.title])), [view, f]);
  const period = days === 1 ? "last 24 hours" : `last ${days} days`;
  const t = view.totals;
  const csv = () => {
    const esc = (x: unknown) => `"${String(x ?? "").replace(/"/g, '""')}"`;
    const lines = [
      ["ip", "city", "country", "visits", "time_on_site_s", "first_seen", "last_seen", "device", "pages"],
      ...rows.map((v) => [v.ip, v.city, v.country, v.visits, Math.round(v.time_ms / 1000), v.first_seen, v.last_seen, v.device, v.pages.join(" ")]),
    ];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lines.map((l) => l.map(esc).join(",")).join("\n")], { type: "text/csv" }));
    a.download = `visitors-${days}d.csv`;
    a.click();
  };
  return (
    <div className="space-y-5">
      {view.storage === "memory" && (
        <p className="flex items-start gap-2 rounded-xl border border-warning/30 bg-[var(--warning-soft)] p-3 text-sm">
          <Icon name="risk" size={16} className="mt-0.5 shrink-0 text-warning" />
          <span>
            <b>Not saved:</b> no database is set, so visits live in this server’s memory, are lost on restart and aren’t shared between server instances. Set{" "}
            <code className="rounded bg-surface px-1">DATABASE_URL</code> (or connect Neon or Postgres on Vercel) to keep them.
          </span>
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Period" className="card-shadow flex rounded-xl border bg-surface p-1">
          {RANGES.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              aria-pressed={days === d}
              className={clsx("rounded-lg px-3 py-1.5 text-sm font-medium", days === d ? "bg-accent text-accent-contrast" : "hover:bg-surface-2")}
            >
              {d === 1 ? "24 hours" : `${d} days`}
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor="admin-filter">
          Filter
        </label>
        <input
          id="admin-filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter by IP, place, page, browser or idea"
          className="min-h-11 min-w-0 flex-1 basis-full rounded-xl border bg-surface px-3 text-sm outline-none focus:ring-2 focus:ring-accent sm:basis-auto"
        />
        <Button variant="secondary" onClick={csv} disabled={!rows.length}>
          <Icon name="upload" size={14} className="rotate-180" /> Download CSV
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Unique visitors (IPs)" value={t.ips} hint={period} />
        <Stat label="Page views" value={t.views} />
        <Stat label="Visitors today" value={t.today} hint="last 24 hours" />
        <Stat label="Avg time on a page" value={dur(t.avg_page_ms)} />
        <Stat label="Avg demo watch time" value={t.demos ? dur(t.avg_demo_ms) : "—"} hint={`${t.demos} demo view${t.demos === 1 ? "" : "s"} started`} />
        <Stat label="Ideas checked" value={t.ideas} hint={`${t.reports} reached the report`} />
      </div>
      <p className="text-xs text-muted">Time counts only while a page is in view.</p>

      <Panel id="ideas-h" title="Ideas" note={`${ideas.length} · how far each got`}>
        <Funnel funnel={view.funnel} />
        <ul aria-label="Ideas" className="divide-y text-sm">
          {ideas.map((r) => (
            <IdeaLine key={r.key} r={r} />
          ))}
          {!ideas.length && <li className="px-4 py-3 text-muted">No ideas in this period.</li>}
        </ul>
      </Panel>

      <Panel id="demos-h" title="Demo video" note={`${demos.length} view${demos.length === 1 ? "" : "s"}`}>
        <ul aria-label="Demo views" className="divide-y text-sm">
          {demos.map((r, k) => (
            <DemoView key={k} r={r} />
          ))}
          {!demos.length && <li className="px-4 py-3 text-muted">No demo views in this period.</li>}
        </ul>
      </Panel>

      <Panel id="sessions-h" title="Sessions" note={`${sessions.length} · one per browser tab`}>
        {!sessions.length ? (
          <p className="px-4 py-4 text-sm text-muted">No sessions in this period.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Sessions table, scrolls sideways on small screens">
            <table className="w-full min-w-[760px] text-sm" aria-label="Sessions">
              <thead className="text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-2">Started</th>
                  <th>Visitor</th>
                  <th>Pages, in order</th>
                  <th>Time on site</th>
                  <th className="pr-4">Now</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((r) => (
                  <SessionLine key={r.session_id} r={r} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel id="ips-h" title="By IP address" note={rows.length}>
        {!rows.length ? (
          <p className="px-4 py-4 text-sm text-muted">No visits in this period.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Visitors table, scrolls sideways on small screens">
            <table className="w-full min-w-[860px] text-sm" aria-label="Visitors by IP">
              <thead className="text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-2">IP</th>
                  <th>Location</th>
                  <th>Visits</th>
                  <th className="whitespace-nowrap pr-3">Time on site</th>
                  <th>Pages</th>
                  <th>Browser</th>
                  <th>First seen</th>
                  <th>Last seen</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((v) => (
                  <tr key={v.ip} className="border-t align-top">
                    <td className="px-4 py-2 font-mono text-xs">{v.ip}</td>
                    <td className="py-2">{place(v)}</td>
                    <td className="py-2 font-semibold tabular-nums">{v.visits}</td>
                    <td className="whitespace-nowrap py-2 pr-3 tabular-nums">{dur(v.time_ms)}</td>
                    <td className="py-2">
                      <div className="flex max-w-[260px] flex-wrap gap-1">
                        {v.pages.map((p) => (
                          <PathChip key={p} p={p} />
                        ))}
                      </div>
                    </td>
                    <td className="py-2">{v.device}</td>
                    <td className="py-2 text-muted">{when(v.first_seen)}</td>
                    <td className="py-2 pr-4">{when(v.last_seen)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel id="recent-h" title="Latest visits">
        <ul className="divide-y text-sm">
          {recent.map((r, k) => (
            <li key={k} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-4 py-2">
              <span className="w-28 shrink-0 text-muted">{when(r.at)}</span>
              <span className="font-mono text-xs">{r.ip}</span>
              <span>{r.path}</span>
              <span className="tabular-nums" title="Time the page was in view">
                {dur(r.active_ms)}
              </span>
              <Status s={r.status} last={r.last_ping_at} />
              <span className="ml-auto text-xs text-muted">
                {place(r)} · {r.device}
              </span>
            </li>
          ))}
          {!recent.length && <li className="px-4 py-3 text-muted">Nothing yet.</li>}
        </ul>
      </Panel>
    </div>
  );
}

/** How many ideas reached each step: one bar per stage, labelled with its count. */
function Funnel({ funnel }: { funnel: View["funnel"] }) {
  const top = Math.max(1, funnel[0]?.ideas ?? 0);
  return (
    <ol aria-label="Ideas reaching each step" className="grid gap-1.5 border-b px-4 py-3 sm:grid-cols-5">
      {funnel.map((s) => (
        <li key={s.stage} className="min-w-0">
          <p className="flex items-baseline justify-between gap-2 text-xs">
            <span className="truncate text-muted">{STAGE_NAMES[s.stage]}</span>
            <span className="font-mono font-semibold tabular-nums">{s.ideas}</span>
          </p>
          <span aria-hidden="true" className="mt-1 block h-2 rounded-full bg-surface-2">
            <span className="block h-full rounded-full bg-accent" style={{ width: `${(s.ideas / top) * 100}%` }} />
          </span>
        </li>
      ))}
    </ol>
  );
}

/** One idea: what it was, how far it got (a dot per step), and how often Nex was asked about it. */
function IdeaLine({ r }: { r: IdeaRow }) {
  return (
    <li className="grid gap-1 px-4 py-2.5">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="w-28 shrink-0 text-muted">{when(r.last_seen)}</span>
        <b className="min-w-0">{r.title || "Untitled"}</b>
        <span className="font-mono text-xs">{r.ip}</span>
        <span className="ml-auto inline-flex items-center gap-1 text-xs" aria-label={`Reached: ${r.furthest ? STAGE_NAMES[r.furthest] : "nothing yet"}`}>
          {IDEA_STAGES.map((s) => (
            <span
              key={s}
              title={STAGE_NAMES[s]}
              className={clsx("grid size-4 place-items-center rounded-full border", r.stages.includes(s) ? "border-accent bg-accent text-accent-contrast" : "bg-surface")}
            >
              {r.stages.includes(s) && <Icon name="check" size={9} strokeWidth={3.5} />}
            </span>
          ))}
          <span className="ml-1 font-semibold">{r.furthest ? STAGE_NAMES[r.furthest] : "Didn’t start"}</span>
        </span>
      </p>
      <p className="text-muted">“{r.idea}”</p>
      {(r.chats > 0 || r.failures > 0) && (
        <p className="flex flex-wrap gap-3 text-xs">
          {r.chats > 0 && (
            <span className="inline-flex items-center gap-1">
              <Icon name="chat" size={11} /> {r.chats} Ask Nex message{r.chats === 1 ? "" : "s"}
            </span>
          )}
          {r.failures > 0 && (
            <span className="inline-flex items-center gap-1 text-danger">
              <Icon name="risk" size={11} /> {r.failures} failed request{r.failures === 1 ? "" : "s"}
            </span>
          )}
        </p>
      )}
    </li>
  );
}

/** One demo page view: how long it was watched, how far it got, and each step's time in the order reached. */
function DemoView({ r }: { r: VisitRow }) {
  const d = r.demo;
  return (
    <li className="space-y-1 px-4 py-2.5">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="w-28 shrink-0 text-muted">{when(r.at)}</span>
        <b>{r.demo_name}</b>
        <span className="font-mono text-xs">{r.ip}</span>
        <Status s={r.status} last={r.last_ping_at} />
        <span className="ml-auto text-xs text-muted">
          {place(r)} · {r.device}
        </span>
      </p>
      {!d || !d.steps.length ? (
        <p>Opened, not started · on the page {dur(r.active_ms)}</p>
      ) : (
        <>
          <p>
            <b>Watched {dur(d.watchedMs)}</b> <span className="text-muted">({dur(d.playingMs)} playing)</span> ·{" "}
            {d.done ? "Watched to the end" : `Reached step ${d.furthest} of ${d.total}`} · {d.steps.length} of {d.total} steps seen
          </p>
          <ol aria-label="Steps, in the order reached" className="flex flex-wrap items-center gap-1 text-xs">
            {d.steps.map((x, k) => (
              <li key={x.n} className="flex items-center gap-1">
                {k > 0 && (
                  <span aria-hidden="true" className="text-muted">
                    →
                  </span>
                )}
                <span className={clsx("rounded-full border px-2 py-0.5", x.n === d.current && r.status === "here" ? "border-accent bg-accent-soft" : "")}>
                  {x.title} <b className="tabular-nums">{dur(x.ms)}</b>
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
    </li>
  );
}

/** One browser tab: when it started, who, the pages in order, the time in view, and how it stands now. */
function SessionLine({ r }: { r: SessionRow }) {
  return (
    <tr className="border-t align-top">
      <td className="px-4 py-2 text-muted">{when(r.started)}</td>
      <td className="py-2">
        <span className="font-mono text-xs">{r.ip}</span>
        <div className="text-[11px] text-muted">
          {place(r)} · {r.device}
        </div>
      </td>
      <td className="py-2">
        <div className="flex max-w-[340px] flex-wrap items-center gap-1 text-xs">
          {r.pages.slice(0, 12).map((p, k) => (
            <span key={k} className="flex items-center gap-1">
              {k > 0 && (
                <span aria-hidden="true" className="text-muted">
                  →
                </span>
              )}
              <PathChip p={p} />
            </span>
          ))}
          {r.pages.length > 12 && <span className="text-muted">+{r.pages.length - 12} more</span>}
        </div>
      </td>
      <td className="py-2 tabular-nums">
        {dur(r.time_ms)}
        <div className="text-[11px] text-muted">
          {r.views} page{r.views === 1 ? "" : "s"}
        </div>
      </td>
      <td className="py-2 pr-4">
        <Status s={r.status} last={r.last_ping_at} />
      </td>
    </tr>
  );
}
