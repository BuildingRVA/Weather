import { HOME, json } from "./sources.mjs";
import { load, read, save, cached, placeKey, ttl } from "./store.mjs";
import { $, icon, esc, stamp } from "./ui.mjs";
import { today, forecast, history, screenTabs } from "./screens.mjs";
import { mountCharts } from "./charts.mjs";
import { radarMarkup, mountRadar } from "./radar.mjs";
const pages = ["Today", "Forecast", "Radar", "History"];
let place = read("place", HOME),
  page = "Today",
  choice = read("layers", {
    Today: "Weather",
    Forecast: "Outlook",
    History: "30 days",
  });
let feeds = {},
  failures = {},
  generation = 0,
  radar,
  toastTimer,
  dialogType = "",
  searchToken = 0,
  busy = 0;
const favorites = () => read("favorites", [HOME]);
const same = (a, b) => placeKey(a) === placeKey(b);
const activeAlerts = () =>
  (feeds.alerts?.data.features || []).filter(
    (f) => Date.parse(f.properties.expires) > Date.now(),
  );
const alertsFresh = () =>
  navigator.onLine && feeds.alerts && Date.now() - feeds.alerts.at < 900000;
function toast(msg) {
  $("#toast").textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").textContent = ""), 2900);
}
function header() {
  $("#location").innerHTML =
    icon("pin", 15) + "<span>" + esc(place.name) + "</span>" + icon("down", 14);
  $("h1").textContent = page;
  $("#kicker").textContent = {
    Today: "LOCAL WEATHER",
    Forecast: "FORECAST GUIDANCE",
    Radar: "REGIONAL RADAR",
    History: "CLIMATE ARCHIVE",
  }[page];
  $("#alerts").classList.toggle(
    "warning",
    !!(alertsFresh() && activeAlerts().length),
  );
  $("#alerts").setAttribute(
    "aria-label",
    alertsFresh()
      ? activeAlerts().length + " active weather alerts"
      : "View weather alert status",
  );
  for (const btn of document.querySelectorAll("nav button"))
    btn.setAttribute(
      "aria-current",
      btn.dataset.page === page ? "page" : "false",
    );
}
function paint() {
  $("#screen").setAttribute("aria-busy", String(busy > 0));
  header();
  if (page === "Radar") {
    if (!radar) {
      $("#screen").innerHTML = radarMarkup();
      radar = mountRadar(place);
    }
    radar.setAlerts(feeds.alerts, failures.alerts);
    $("#source").textContent =
      "Iowa Environmental Mesonet / NEXRAD · 5-minute frames";
    return;
  }
  const view =
    page === "Today"
      ? today(choice.Today, feeds, place)
      : page === "Forecast"
        ? forecast(choice.Forecast, feeds)
        : history(choice.History, feeds);
  $("#screen").innerHTML = view.html;
  $("#source").textContent =
    (navigator.onLine ? "" : "Offline · ") +
    view.source +
    (view.zone ? " · " + view.zone.replaceAll("_", " ") : "");
  if (view.panels?.length)
    mountCharts($("#charts"), view.times, view.panels, 0, view.inspect);
  if (busy && !view.times.length && !$("#screen .periods")) {
    const box = $("#screen .empty");
    if (box)
      box.innerHTML = icon("layers", 28) + "<b>Retrieving source data…</b>";
  }
}
function keys() {
  if (page === "Today")
    return choice.Today === "Field" &&
      Math.abs(place.lat - HOME.lat) < 0.55 &&
      Math.abs(place.lon - HOME.lon) < 0.7
      ? ["weather", "river", "alerts"]
      : ["weather", "alerts"];
  if (page === "Radar") return ["alerts"];
  if (page === "History")
    return Array.from({ length: 6 }, (_, i) => "history" + i).concat("alerts");
  return (
    {
      Outlook: ["weather"],
      Models: ["GFS", "ECMWF", "ICON"],
      Spread: ["ensemble"],
      NWS: ["nws"],
    }[choice.Forecast] || ["weather"]
  ).concat("alerts");
}
async function refresh(force = false) {
  const token = ++generation,
    p = { ...place },
    list = keys();
  const pending = list.filter(
    (k) =>
      force ||
      !feeds[k] ||
      Date.now() - feeds[k].at >= ttl(k) ||
      feeds[k].via === "Device cache",
  );
  if (!pending.length) {
    busy = 0;
    paint();
    return;
  }
  busy = pending.length;
  for (const k of pending) {
    const old = cached(k, p);
    if (!feeds[k] && old) feeds[k] = { ...old, via: "Device cache" };
  }
  paint();
  await Promise.all(
    pending.map(async (k) => {
      // A packaged Maidens reading can render while the upstream request is in flight.
      if (same(p, HOME) && !feeds[k]) {
        fetch("./data/" + k + ".json")
          .then((r) => (r.ok ? r.json() : null))
          .then((s) => {
            if (
              token === generation &&
              s?.data &&
              same(s.place, p) &&
              !feeds[k]
            ) {
              feeds[k] = { ...s, via: "Pages snapshot" };
              paint();
            }
          })
          .catch(() => {});
      }
      try {
        const row = await load(k, p, force);
        if (token === generation) {
          feeds[k] = row;
          failures[k] = false;
        }
      } catch {
        if (token === generation) failures[k] = true;
      } finally {
        if (token === generation) {
          busy--;
          paint();
          if (dialogType === "alerts") showAlerts();
        }
      }
    }),
  );
  if (force && token === generation)
    toast(
      pending.some((k) => failures[k])
        ? "Some feeds unavailable"
        : Object.values(feeds).some((r) => r.via === "Device cache")
          ? "Showing saved readings"
          : "Refresh complete",
    );
}
function changePage(next) {
  radar?.destroy();
  radar = null;
  page = next;
  $("#screen").replaceChildren();
  $("main").scrollTop = 0;
  refresh();
}
function openSheet(title, type) {
  dialogType = type;
  $("#sheet h2").textContent = title;
  if (!$("#sheet").open) $("#sheet").showModal();
}
function closeSheet() {
  $("#sheet").close();
}
$("#sheet").onclose = () => {
  dialogType = "";
  searchToken++;
};
$("#dismiss").onclick = closeSheet;
function changePlace(p) {
  closeSheet();
  place = p;
  save("place", p);
  feeds = {};
  failures = {};
  changePage(page);
}
function showLocations() {
  openSheet("Locations", "location");
  const favs = favorites();
  $("#sheetbody").innerHTML =
    '<button id="gps" class="primary">Use my GPS location</button><small>SAVED LOCATIONS</small>' +
    favs
      .map(
        (p, i) =>
          '<div class="fav"><button data-fav="' +
          i +
          '">' +
          esc(p.name) +
          '</button><button data-remove="' +
          i +
          '" aria-label="Remove ' +
          esc(p.name) +
          '">×</button></div>',
      )
      .join("") +
    (!favs.some((p) => same(p, place))
      ? '<button id="saveplace">Save ' + esc(place.name) + "</button>"
      : "") +
    '<form id="searchform"><label>Find a city or town<input id="query" required minlength="2" placeholder="e.g. Richmond" autocomplete="off"></label><button>Search locations</button></form><div id="results"></div><details><summary>Enter coordinates</summary><form id="coords"><label>Location name<input name="label" required maxlength="45"></label><div class="pair"><label>Latitude<input required name="lat" type="number" step="any" min="-90" max="90"></label><label>Longitude<input required name="lon" type="number" step="any" min="-180" max="180"></label></div><button>Use coordinates</button></form></details><p class="error" id="locerror" role="status"></p>';
  $("#gps").onclick = () => {
    if (!navigator.geolocation) {
      $("#locerror").textContent = "GPS is unavailable in this browser.";
      return;
    }
    $("#locerror").textContent = "Locating…";
    const token = ++searchToken;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (token === searchToken && dialogType === "location")
          changePlace({
            name: "My location",
            lat: +pos.coords.latitude.toFixed(4),
            lon: +pos.coords.longitude.toFixed(4),
          });
      },
      (err) => {
        if (token === searchToken && $("#locerror"))
          $("#locerror").textContent =
            err.code === 1
              ? "Location access declined. Choose a saved place or enter coordinates."
              : "GPS fix unavailable. Try a city search.";
      },
      { timeout: 12000, maximumAge: 60000 },
    );
  };
  document
    .querySelectorAll("[data-fav]")
    .forEach((b) => (b.onclick = () => changePlace(favs[b.dataset.fav])));
  document.querySelectorAll("[data-remove]").forEach(
    (b) =>
      (b.onclick = () => {
        save(
          "favorites",
          favs.filter((_, i) => i !== +b.dataset.remove),
        );
        showLocations();
      }),
  );
  if ($("#saveplace"))
    $("#saveplace").onclick = () => {
      save("favorites", [...favs, place]);
      showLocations();
    };
  $("#coords").onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    changePlace({
      name: f.get("label").trim() || "Custom location",
      lat: Number(f.get("lat")),
      lon: Number(f.get("lon")),
    });
  };
  $("#searchform").onsubmit = async (e) => {
    e.preventDefault();
    const token = ++searchToken;
    $("#locerror").textContent = "Searching…";
    $("#results").replaceChildren();
    try {
      const body = await json(
        "https://geocoding-api.open-meteo.com/v1/search",
        { name: $("#query").value.trim(), count: 6, language: "en" },
      );
      if (token !== searchToken) return;
      const locations = (body.results || []).map((r) => ({
        name: [r.name, r.admin1 || r.country_code].filter(Boolean).join(", "),
        lat: r.latitude,
        lon: r.longitude,
      }));
      $("#locerror").textContent = locations.length
        ? ""
        : "No matches. Try coordinates.";
      $("#results").innerHTML = locations
        .map(
          (r, i) =>
            '<button data-result="' + i + '">' + esc(r.name) + "</button>",
        )
        .join("");
      document
        .querySelectorAll("[data-result]")
        .forEach(
          (b) => (b.onclick = () => changePlace(locations[b.dataset.result])),
        );
    } catch {
      if (token === searchToken)
        $("#locerror").textContent =
          "Search unavailable. You can enter coordinates.";
    }
  };
}
function showAlerts() {
  openSheet("Weather alerts", "alerts");
  const item = feeds.alerts,
    features = activeAlerts(),
    current = alertsFresh();
  $("#sheetbody").innerHTML =
    "<small>NATIONAL WEATHER SERVICE · " +
    esc(place.name) +
    "</small><p>" +
    (!current
      ? "Current alert status unavailable."
      : features.length
        ? features.length + " active at this location."
        : "No active alerts at this location.") +
    "</p>" +
    (current
      ? features
          .map(
            (f) =>
              '<article class="alertcard"><b>' +
              esc(f.properties.event) +
              "</b><p>" +
              esc(f.properties.headline) +
              "</p><details><summary>Details & instructions</summary><p>" +
              esc(f.properties.description) +
              "</p><p>" +
              esc(f.properties.instruction) +
              "</p></details></article>",
          )
          .join("")
      : "") +
    (item
      ? '<p class="note">Last checked ' +
        esc(stamp(item.at)) +
        " · " +
        esc(item.via) +
        "</p>"
      : "") +
    '<a href="https://www.weather.gov/" target="_blank" rel="noopener">Open weather.gov ↗</a>';
}
$("#mark").innerHTML = icon("mount", 23);
$("#alerts").innerHTML = icon("alert", 17);
$("#refresh").innerHTML = icon("refresh", 17);
$("nav").innerHTML = pages
  .map(
    (p) =>
      '<button data-page="' +
      p +
      '">' +
      icon(p.toLowerCase(), 20) +
      "<span>" +
      p +
      "</span></button>",
  )
  .join("");
$("nav").onclick = (e) => {
  const b = e.target.closest("[data-page]");
  if (b && page !== b.dataset.page) changePage(b.dataset.page);
};
$("#screen").onclick = (e) => {
  const b = e.target.closest("[data-tab]");
  if (b && b.dataset.tab !== choice[page]) {
    choice[page] = b.dataset.tab;
    save("layers", choice);
    refresh();
  }
};
const sourceLinks = {
  weather: ["Open-Meteo forecast", "https://open-meteo.com/en/docs"],
  river: [
    "USGS · James River at Cartersville",
    "https://waterdata.usgs.gov/monitoring-location/USGS-02035000/",
  ],
  alerts: [
    "NWS active alerts",
    "https://www.weather.gov/documentation/services-web-api",
  ],
  nws: [
    "National Weather Service",
    "https://www.weather.gov/documentation/services-web-api",
  ],
  ensemble: [
    "GEFS via Open-Meteo",
    "https://open-meteo.com/en/docs/ensemble-api",
  ],
  history: [
    "ERA5-Land via Open-Meteo",
    "https://open-meteo.com/en/docs/historical-weather-api",
  ],
};
function showSources() {
  openSheet("Data sources", "sources");
  const rows = keys()
    .filter((k) => k !== "alerts" || page === "Radar")
    .map((k) => {
      const row = feeds[k],
        src =
          sourceLinks[k] ||
          (k.startsWith("history")
            ? sourceLinks.history
            : [k + " via Open-Meteo", sourceLinks.weather[1]]);
      const name =
        src[0] +
        (k.startsWith("history")
          ? " · " + (row?.data.daily.time.at(-1)?.slice(0, 4) || "archive")
          : "");
      return (
        '<div class="feedrow"><a href="' +
        src[1] +
        '" target="_blank" rel="noopener">' +
        esc(name) +
        ' ↗</a><p class="note">' +
        (row
          ? esc(row.via || "Device cache") +
            " · Retrieved " +
            esc(stamp(row.at))
          : "Unavailable") +
        "</p></div>"
      );
    });
  if (page === "Radar")
    rows.unshift(
      '<a href="https://mesonet.agron.iastate.edu/ogc/" target="_blank" rel="noopener">Iowa Environmental Mesonet · NEXRAD ↗</a>',
    );
  $("#sheetbody").innerHTML =
    rows.join("") +
    '<p class="note">Retrieval times use your device clock. Forecast charts use the selected location’s local time. Open-Meteo current conditions are model estimates.</p>';
}
$("#source").onclick = showSources;
$("#source").onkeydown = (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    showSources();
  }
};
$("#location").onclick = showLocations;
$("#alerts").onclick = showAlerts;
$("#refresh").onclick = () => {
  radar?.refresh();
  refresh(true);
};
for (const [p, t] of Object.entries(screenTabs))
  if (!t.includes(choice[p])) choice[p] = t[0];
setInterval(() => {
  if (!document.hidden && !busy) refresh();
}, 300000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refresh();
});
window.addEventListener("online", () => refresh(true));
window.addEventListener("offline", () => {
  paint();
  toast("Offline · saved readings available");
});
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js").catch(() => {});
refresh();
