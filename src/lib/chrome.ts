/* Small typed door to the extension APIs we use, so components don't have to poke at
   globalThis.chrome (and the popup still renders when it is opened outside an extension). */

export interface StorageChange {
  oldValue?: unknown;
  newValue?: unknown;
}

export interface ChromeStorageLocal {
  get(defaults: Record<string, unknown> | string[] | null, callback: (items: Record<string, any>) => void): void;
  set(items: Record<string, unknown>, callback?: () => void): void;
  remove(keys: string | string[], callback?: () => void): void;
}

export interface ChromeLike {
  storage?: {
    local: ChromeStorageLocal;
    onChanged?: { addListener(fn: (changes: Record<string, StorageChange>, area: string) => void): void };
  };
  runtime?: { lastError?: { message?: string } };
}

export function getChrome(): ChromeLike | undefined {
  return (globalThis as { chrome?: ChromeLike }).chrome;
}

/** Resolve a chrome.storage.local.get call, rejecting on runtime.lastError. */
export function storageGet(defaults: Record<string, unknown> | string[] | null): Promise<Record<string, any>> {
  return new Promise((resolve, reject) => {
    const c = getChrome();
    if (!c?.storage?.local) { reject(new Error("storage unavailable")); return; }
    try {
      c.storage.local.get(defaults, (items) => {
        if (c.runtime?.lastError) reject(new Error(c.runtime.lastError.message || "storage error"));
        else resolve(items || {});
      });
    } catch (err) { reject(err); }
  });
}

/** Resolve a chrome.storage.local.set call, rejecting on runtime.lastError. */
export function storageSet(items: Record<string, unknown>): Promise<void> {
  return new Promise((resolve, reject) => {
    const c = getChrome();
    if (!c?.storage?.local) { reject(new Error("storage unavailable")); return; }
    try {
      c.storage.local.set(items, () => {
        if (c.runtime?.lastError) reject(new Error(c.runtime.lastError.message || "storage error"));
        else resolve();
      });
    } catch (err) { reject(err); }
  });
}
