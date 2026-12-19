import { sql } from "drizzle-orm";
import { Client } from "pg";
import { getDb, requireEnv } from "./client.ts";

export const PLAN_REQUESTS_CHANGED_CHANNEL = "plan_requests_changed";
export const COACH_TRAINEE_REQUESTS_CHANGED_CHANNEL = "coach_trainee_requests_changed";
export const TRAINEE_PLANS_CHANGED_CHANNEL = "trainee_plans_changed";
export const TRAINEE_STATUS_CHANGED_CHANNEL = "trainee_status_changed";
export const COACH_PLAN_PROGRESS_CHANGED_CHANNEL = "coach_plan_progress_changed";

/** Data-change channels; the payload is the id of the user whose data changed. */
export const CHANGE_CHANNELS = [
    PLAN_REQUESTS_CHANGED_CHANNEL,
    COACH_TRAINEE_REQUESTS_CHANGED_CHANNEL,
    TRAINEE_PLANS_CHANGED_CHANNEL,
    TRAINEE_STATUS_CHANGED_CHANNEL,
    COACH_PLAN_PROGRESS_CHANGED_CHANNEL,
] as const;

export type ChangeChannel = (typeof CHANGE_CHANNELS)[number];

/** Notifies every listening server process that data on `channel` changed for `recipientId`. */
export async function notifyChanged(channel: ChangeChannel, recipientId: string): Promise<void> {
    await getDb().execute(sql`select pg_notify(${channel}, ${recipientId})`);
}

type Listener = (id: string) => void;

const listeners = new Map<ChangeChannel, Set<Listener>>();

function listenersFor(channel: ChangeChannel): Set<Listener> {
    let set = listeners.get(channel);

    if (!set) {
        set = new Set();
        listeners.set(channel, set);
    }

    return set;
}

let client: Client | undefined;
let connecting: Promise<void> | undefined;
let reconnectTimer: ReturnType<typeof setTimeout> | undefined;

function hasListeners() {
    return [...listeners.values()].some((set) => set.size > 0);
}

function scheduleReconnect() {
    if (reconnectTimer || !hasListeners()) return;

    reconnectTimer = setTimeout(() => {
        reconnectTimer = undefined;
        void ensureListener().catch(() => scheduleReconnect());
    }, 2000);
}

function handleDisconnect() {
    client = undefined;
    scheduleReconnect();
}

async function connect() {
    const nextClient = new Client({
        connectionString: requireEnv("DATABASE_URL"),
        keepAlive: true,
    });

    nextClient.on("notification", (message) => {
        if (!message.payload) return;

        const channelListeners = listeners.get(message.channel as ChangeChannel);

        if (!channelListeners) return;

        for (const listener of channelListeners) listener(message.payload);
    });

    nextClient.on("error", (error) => {
        console.error("request notification listener error", error);
        if (client === nextClient) handleDisconnect();
    });

    nextClient.on("end", () => {
        if (client === nextClient) handleDisconnect();
    });

    try {
        await nextClient.connect();
        for (const channel of CHANGE_CHANNELS) await nextClient.query(`LISTEN ${channel}`);
        client = nextClient;
    } catch (error) {
        await nextClient.end().catch(() => {});
        throw error;
    }
}

function ensureListener(): Promise<void> {
    if (client) return Promise.resolve();

    connecting ??= connect().finally(() => {
        connecting = undefined;
    });

    return connecting;
}

export type ChangeSubscription = {
    /** Resolves on a matching change, on abort, or after `timeoutMs` as a fallback. */
    next(timeoutMs?: number): Promise<void>;
    close(): void;
};

function createSubscription(id: string, channels: ChangeChannel[], signal?: AbortSignal): ChangeSubscription {
    const listenerSets = channels.map(listenersFor);
    const queue: void[] = [];
    let wake: (() => void) | undefined;
    let closed = false;

    const listener: Listener = (changedId) => {
        if (changedId !== id) return;

        queue.push();
        wake?.();
    };

    const onAbort = () => {
        closed = true;
        for (const set of listenerSets) set.delete(listener);
        wake?.();
    };

    for (const set of listenerSets) set.add(listener);

    if (signal?.aborted) onAbort();
    else signal?.addEventListener("abort", onAbort, { once: true });

    void ensureListener().catch((error) => {
        console.error("failed to start request notification listener", error);
        scheduleReconnect();
    });

    return {
        async next(timeoutMs = 30_000) {
            if (closed) return;

            if (queue.length === 0) {
                await new Promise<void>((resolve) => {
                    const timer = setTimeout(resolve, timeoutMs);
                    wake = () => {
                        clearTimeout(timer);
                        resolve();
                    };
                });
                wake = undefined;
            }

            queue.shift();
        },
        close() {
            if (closed) return;

            closed = true;
            for (const set of listenerSets) set.delete(listener);
            signal?.removeEventListener("abort", onAbort);
            wake?.();
        },
    };
}

/** Subscribes to changes on any of `channels` for a single recipient. */
export function subscribeToChanged(recipientId: string, channels: ChangeChannel[], signal?: AbortSignal): ChangeSubscription {
    return createSubscription(recipientId, channels, signal);
}
