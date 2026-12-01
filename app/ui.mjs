export const $ = (s) => document.querySelector(s);
export const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const fmt = (v, d = 0) => (Number.isFinite(v) ? v.toFixed(d) : "—");
export const shortDate = (t) =>
  t
    ? new Date(t.slice(0, 10) + "T12:00:00Z").toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      })
    : "—";
export const hour = (t) => {
  if (!t?.includes("T")) return shortDate(t);
  const h = Number(t.slice(11, 13));
  return (
    (h % 12 || 12) +
    (t.slice(14, 16) === "00" ? "" : ":" + t.slice(14, 16)) +
    (h < 12 ? "a" : "p")
  );
};
export const stamp = (t) =>
  new Date(t).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
export const colors = {
  gold: "#ffca78",
  blue: "#7bbdfa",
  mint: "#84d9c0",
  purple: "#bfabf7",
  gray: "#a6b7c1",
};
export const paths = {
  today: "M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2",
  forecast: "M3 17l5-6 4 3 8-9M3 21h18",
  radar: "M20 13a8 8 0 1 1-9-9m5 8a4 4 0 1 1-5-4m1 4 8-8",
  history: "M3 10a9 9 0 1 1 1 8M3 4v6h6m3-3v6l4 2",
  pin: "M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z",
  down: "m6 9 6 6 6-6",
  refresh: "M20 7a9 9 0 1 0 0 10m0-14v5h-5",
  layers: "m3 8 9-5 9 5-9 5Zm0 5 9 5 9-5m-18 5 9 5 9-5",
  arrow: "M5 18 18 5m-9 0h9v9",
  alert: "m12 3 10 17H2Zm0 6v5m0 2v1",
  wind: "M2 9h11c5 0 5-7 1-6M2 13h17c4 0 4 6 0 6M5 17h5",
  drop: "M12 2C10 6 5 11 5 15a7 7 0 0 0 14 0c0-4-5-9-7-13Z",
  close: "m5 5 14 14M5 19 19 5",
  mount: "m2 18 7-12 4 7 3-5 6 10Z",
};
export function icon(name, size = 20) {
  return (
    '<svg width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    paths[name] +
    '"/>' +
    (name === "today"
      ? '<circle cx="12" cy="12" r="4"/>'
      : name === "pin"
        ? '<circle cx="12" cy="10" r="2"/>'
        : "") +
    "</svg>"
  );
}
export function condition(c) {
  if (c == null) return "Conditions unavailable";
  if (c <= 3)
    return ["Clear sky", "Mainly clear", "Partly cloudy", "Overcast"][c];
  if (c <= 48) return "Fog";
  if (c <= 57) return "Drizzle";
  if (c <= 67) return "Rain";
  if (c <= 77) return "Snow";
  if (c <= 82) return "Rain showers";
  if (c <= 86) return "Snow showers";
  return "Thunderstorms";
}
export function wxArt(code, isDay) {
  const cloud = code >= 2,
    wet = code >= 51,
    night = isDay === 0;
  return (
    '<svg viewBox="0 0 120 90" class="weather-art" aria-hidden="true">' +
    (code == null
      ? ""
      : (night
          ? '<path d="M79 13a21 21 0 1 0 22 29 21 21 0 0 1-22-29Z" fill="#fbe1a7"/>'
          : '<g fill="none" stroke="#ffca78" stroke-width="2"><circle cx="78" cy="31" r="14" fill="#ffca78"/>' +
            Array.from(
              { length: 8 },
              (_, i) =>
                '<path d="M78 7v-5" transform="rotate(' + 45 * i + ' 78 31)"/>',
            ).join("") +
            "</g>") +
        (cloud
          ? '<path d="M27 66a13 13 0 0 1-1-26 20 20 0 0 1 38-4 15 15 0 0 1 17 30Z" fill="#afc0cd" stroke="#d9e2e5" stroke-width="1.8"/>'
          : "") +
        (wet
          ? '<path d="m36 73-3 6m17-6-3 6m17-6-3 6" stroke="#82bdf1" stroke-width="3"/>'
          : "")) +
    "</svg>"
  );
}
export function tabs(items, active) {
  return (
    '<div class="tabs">' +
    items
      .map(
        (x) =>
          '<button data-tab="' +
          esc(x) +
          '" aria-pressed="' +
          (x === active) +
          '">' +
          esc(x) +
          "</button>",
      )
      .join("") +
    "</div>"
  );
}
export function stats(items) {
  return (
    '<div class="stats">' +
    items
      .map(
        ([k, v]) =>
          "<div><small>" + esc(k) + "</small><b>" + esc(v) + "</b></div>",
      )
      .join("") +
    "</div>"
  );
}
export const metric = (label, values, color, unit, digits = 0) => ({
  label,
  values,
  color,
  unit,
  digits,
});
