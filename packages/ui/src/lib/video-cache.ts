const DB_NAME = "fitness-video-cache";
const STORE = "videos";
const VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
    if (!dbPromise) {
        dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
            const req = indexedDB.open(DB_NAME, VERSION);
            req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "key" });
            req.onsuccess = () => {
                const db = req.result;
                // Another tab is upgrading the database: let it proceed, the next call reopens.
                db.onversionchange = () => {
                    db.close();
                    dbPromise = null;
                };
                resolve(db);
            };
            req.onerror = () => reject(req.error);
        }).catch((error) => {
            // Don't remember a failed open, the next call retries.
            dbPromise = null;
            throw error;
        });
    }
    return dbPromise;
}

/** Get a previously cached video blob keyed by its stream URL. Resolves null when there is none or the cache is unavailable. */
export async function getCachedVideo(key: string): Promise<Blob | null> {
    const db = await openDb().catch(() => null);
    if (!db) return null;
    return new Promise<Blob | null>((resolve) => {
        const tx = db.transaction(STORE, "readonly");
        const req = tx.objectStore(STORE).get(key);
        req.onsuccess = () => resolve((req.result as { blob: Blob } | undefined)?.blob ?? null);
        req.onerror = () => resolve(null);
        tx.onabort = () => resolve(null);
    });
}

/** Cache a video blob keyed by its stream URL (overwrites any prior entry). Evicts the oldest videos when the browser runs out of space. */
export async function setCachedVideo(key: string, blob: Blob): Promise<void> {
    const db = await openDb();
    for (;;) {
        try {
            await putVideo(db, key, blob);
            return;
        } catch (error) {
            const outOfSpace = error instanceof DOMException && error.name === "QuotaExceededError";
            if (!outOfSpace || !(await evictOldest(db))) throw error;
        }
    }
}

function putVideo(db: IDBDatabase, key: string, blob: Blob): Promise<void> {
    return new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put({ key, blob, storedAt: Date.now() });
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
    });
}

/** Delete the oldest cached video. Resolves false when there is nothing left to evict. */
function evictOldest(db: IDBDatabase): Promise<boolean> {
    return new Promise<boolean>((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        const store = tx.objectStore(STORE);
        const req = store.getAll();
        let evicted = false;
        req.onsuccess = () => {
            const oldest = (req.result as { key: string; storedAt: number }[]).sort((a, b) => a.storedAt - b.storedAt)[0];
            if (oldest) {
                store.delete(oldest.key);
                evicted = true;
            }
        };
        tx.oncomplete = () => resolve(evicted);
        tx.onabort = () => reject(tx.error);
    });
}
