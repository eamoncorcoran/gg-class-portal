// Replies written without a connection.
//
// When a private message cannot be sent because the network is not there, it is kept here, on this
// device, and sent the moment the connection is back: when the browser says it is online again,
// when the tab comes back into view, and every minute in between in case neither happens. The
// conversation shows a kept reply in its place, marked as waiting, so writing offline feels the
// same as writing online, only slower to be seen.
//
// Words only. A file or a voice note needs the connection there and then, and the thread says so.
import { useSyncExternalStore } from "react";
import { api } from "./portal";

export type Queued = { id: string; path: string; body: string; createdAt: string; error?: string };

const KEY = "gg.outbox";
const subs = new Set<() => void>();
const sentSubs = new Set<(n: number) => void>();
let list: Queued[] = read();
let flushing: Promise<void> | null = null;

function read(): Queued[] {
    try {
        const raw = localStorage.getItem(KEY);
        const v = raw ? JSON.parse(raw) : [];
        return Array.isArray(v) ? v : [];
    } catch {
        return [];
    }
}
function write(next: Queued[]) {
    list = next;
    try {
        if (next.length) localStorage.setItem(KEY, JSON.stringify(next));
        else localStorage.removeItem(KEY);
    } catch {
        /* no storage: the list lives in memory until the page closes */
    }
    subs.forEach((f) => f());
}

/** Whether the browser believes it has a connection. Unknown is treated as yes. */
export const isOnline = () => (typeof navigator === "undefined" ? true : navigator.onLine !== false);

/** A failure that means the network was not there, as opposed to the hub saying no. */
export const isNetworkFailure = (e: unknown) => !(e as { status?: number })?.status && (e instanceof TypeError || !isOnline());

/** Keep a reply to send later. Returns what was kept. */
export const queueReply = (path: string, body: string): Queued => {
    const q: Queued = { id: `queued-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, path, body, createdAt: new Date().toISOString() };
    write([...list, q]);
    return q;
};

export const pendingFor = (path: string) => list.filter((q) => q.path === path);
export const pendingCount = () => list.length;
export const forget = (id: string) => write(list.filter((q) => q.id !== id));
export const clearOutbox = () => write([]);

/** Send everything waiting, oldest first. Stops at the first reply the hub itself refuses. */
export const flush = (): Promise<void> => {
    if (flushing) return flushing;
    if (!list.length || !isOnline()) return Promise.resolve();
    flushing = (async () => {
        let sent = 0;
        for (const q of [...list]) {
            try {
                await api(q.path, { method: "POST", json: { body: q.body } });
                forget(q.id);
                sent += 1;
            } catch (e) {
                if (isNetworkFailure(e)) break; // still no connection: try again later
                if ((e as { status?: number }).status === 401) break; // signed out: the page restarts and asks to sign in
                // The hub refused it (too long, the account switched off): keep it, with the reason, for the person to see.
                write(list.map((x) => (x.id === q.id ? { ...x, error: (e as Error).message } : x)));
            }
        }
        if (sent) sentSubs.forEach((f) => f(sent));
    })().finally(() => {
        flushing = null;
    });
    return flushing;
};

/* ---- hooks ---- */
const snapshot = () => list;
/** The replies waiting for the conversation at `path`, live. */
export const usePending = (path: string): Queued[] => {
    const all = useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), snapshot, snapshot);
    return all.filter((q) => q.path === path);
};
export const usePendingCount = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => list.length, () => 0);

const onlineSubs = new Set<() => void>();
/** Whether there is a connection, live. */
export const useOnline = () => useSyncExternalStore((f) => (onlineSubs.add(f), () => onlineSubs.delete(f)), isOnline, () => true);

/** Told how many kept replies went, each time some do. */
export const onSent = (f: (n: number) => void) => (sentSubs.add(f), () => void sentSubs.delete(f));

if (typeof window !== "undefined") {
    const changed = () => {
        onlineSubs.forEach((f) => f());
        if (isOnline()) flush();
    };
    window.addEventListener("online", changed);
    window.addEventListener("offline", changed);
    document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && flush());
    window.setInterval(() => flush(), 60_000);
    window.setTimeout(() => flush(), 1500);
}
