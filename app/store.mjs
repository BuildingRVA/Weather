import { HOME, getFeed } from "./sources.mjs";
const PREFIX = "fieldcast.v1.";
export function read(key, fallback = null) {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
export function save(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* Private mode or storage quota. */
  }
}
export const placeKey = (p) => [p.lat.toFixed(4), p.lon.toFixed(4)].join(",");
const inFlight = new Map();
export const ttl = (k) =>
  k.startsWith("history")
    ? 86400000
    : k === "alerts"
      ? 300000
      : k === "weather" || k === "river"
        ? 900000
        : 3600000;
export function cached(k, p) {
  return read("feed." + placeKey(p) + "." + k);
}
export async function load(k, p, force = false) {
  const id = "feed." + placeKey(p) + "." + k,
    old = read(id);
  if (old && !force && Date.now() - old.at < ttl(k)) return old;
  if (inFlight.has(id)) return inFlight.get(id);
  const request = (async () => {
    let item;
    try {
      const data = await getFeed(k, p);
      if (!data) throw Error("Empty response");
      item = { at: Date.now(), data, via: "Direct" };
    } catch {
      if (placeKey(p) === placeKey(HOME)) {
        try {
          const r = await fetch("./data/" + k + ".json", { cache: "no-store" });
          if (!r.ok) throw Error();
          const snap = await r.json();
          if (
            snap.data &&
            placeKey(snap.place) === placeKey(p) &&
            (!old || snap.at >= old.at)
          )
            item = { ...snap, via: "Pages snapshot" };
        } catch {
          /* Older device copy may still be available. */
        }
      }
      if (!item) {
        if (old) return { ...old, via: "Device cache" };
        throw Error("Feed unavailable");
      }
    }
    save(id, item);
    return item;
  })().finally(() => inFlight.delete(id));
  inFlight.set(id, request);
  return request;
}
