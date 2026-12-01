import {
  colors as C,
  esc,
  fmt,
  hour,
  shortDate,
  stamp,
  stats,
  tabs,
  metric,
  condition,
  wxArt,
  icon,
} from "./ui.mjs";
import { ttl } from "./store.mjs";
export const screenTabs = {
  Today: ["Weather", "Wind", "Field"],
  Forecast: ["Outlook", "Models", "Spread", "NWS"],
  History: ["7 days", "30 days", "90 days"],
};
const chart = '<div class="charts" id="charts"></div>';
const empty = (message = "This feed is unavailable.") =>
  '<div class="empty">' +
  icon("layers", 30) +
  "<b>" +
  esc(message) +
  "</b><span>Pull fresh data with the refresh button.</span></div>";
export function sourceLine(records, source) {
  const items = records.filter(Boolean);
  if (!items.length) return source + " · No data received";
  const at = Math.min(...items.map((i) => i.at)),
    methods = [...new Set(items.map((i) => i.via || "Device cache"))];
  return source + " · " + methods.join(" / ") + " · Retrieved " + stamp(at);
}
export function today(tab, feeds, place) {
  const item = feeds.weather,
    w = item?.data,
    c = w?.current ?? {},
    d = w?.daily,
    h = w?.hourly;
  const i = Math.max(0, h?.time.indexOf(c.time?.slice(0, 13) + ":00") ?? 0);
  const stale = item && Date.now() - item.at > ttl("weather") * 2;
  const hero =
    '<section class="hero terrain"><div class="eyebrow"><i class="dot"></i>' +
    (stale ? "SAVED CONDITIONS" : "CURRENT CONDITIONS") +
    (c.time ? " · " + hour(c.time) : "") +
    "</div>" +
    wxArt(c.weather_code, c.is_day) +
    '<div class="big">' +
    fmt(c.temperature_2m) +
    "<sup>°F</sup></div><h2>" +
    esc(condition(c.weather_code)) +
    '</h2><div class="herofoot">Feels like ' +
    fmt(c.apparent_temperature) +
    "° · " +
    fmt(d?.precipitation_probability_max?.[0]) +
    "% precip. <span>↑ " +
    fmt(d?.temperature_2m_max[0]) +
    "° &nbsp; ↓ " +
    fmt(d?.temperature_2m_min[0]) +
    "°</span></div></section>";
  let html =
    hero +
    '<div class="sectionhead"><h2>Hourly outlook</h2><small>24 HOURS</small></div>' +
    tabs(screenTabs.Today, tab);
  const times = h?.time.slice(i, i + 24) ?? [];
  function line(label, k, color, unit, digits) {
    return metric(label, h[k].slice(i, i + 24), color, unit, digits);
  }
  let panels = [],
    records = [item],
    source = "Open-Meteo";
  if (h && tab === "Weather") {
    panels = [
      { lines: [line("Temperature", "temperature_2m", C.gold, "°F")] },
      {
        zero: true,
        axisDigits: 2,
        lines: [
          {
            ...line("Precipitation", "precipitation", C.blue, " in", 2),
            bars: true,
          },
        ],
      },
      {
        range: [0, 100],
        lines: [
          line("Humidity", "relative_humidity_2m", C.mint, "%"),
          line("Cloud", "cloud_cover", C.purple, "%"),
        ],
      },
    ];
  }
  if (h && tab === "Wind") {
    panels = [
      {
        zero: true,
        lines: [
          line("Wind", "wind_speed_10m", C.mint, " mph"),
          line("Gusts", "wind_gusts_10m", C.gold, " mph"),
        ],
      },
      {
        range: [0, 360],
        lines: [line("From", "wind_direction_10m", C.purple, "° dir")],
      },
    ];
  }
  if (tab === "Field") {
    const age =
      ((((Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000) %
        29.53058885) +
        29.53058885) %
      29.53058885;
    const illumination = Math.round(
      (1 - Math.cos((age / 29.53058885) * 2 * Math.PI)) * 50,
    );
    html += stats([
      ["Sunrise", hour(d?.sunrise[0])],
      ["Sunset", hour(d?.sunset[0])],
      ["Moon · approx.", illumination + "% lit"],
    ]);
    if (
      Math.abs(place.lat - 37.67) < 0.55 &&
      Math.abs(place.lon + 77.87) < 0.7
    ) {
      const r = feeds.river?.data;
      html +=
        '<div class="river"><small>JAMES RIVER · CARTERSVILLE</small><b>' +
        esc(r?.value ?? "—") +
        " ft³/s</b><span>USGS · " +
        (r
          ? esc(stamp(r.time)) + " · " + esc(r.approval_status)
          : "Unavailable") +
        "</span></div>";
    }
    if (h)
      panels = [
        { lines: [line("Surface soil", "soil_temperature_0cm", C.gold, "°F")] },
        {
          range: [0, 100],
          lines: [
            metric(
              "Top 1 cm moisture",
              h.soil_moisture_0_to_1cm
                .slice(i, i + 24)
                .map((x) => (Number.isFinite(x) ? x * 100 : null)),
              C.mint,
              "% vol",
              1,
            ),
          ],
        },
      ];
  }
  html += times.length ? chart : empty("Hourly forecast unavailable");
  return {
    html,
    times,
    panels,
    source: sourceLine(records, source),
    zone: w?.timezone,
  };
}
export function forecast(tab, feeds) {
  const w = feeds.weather?.data,
    d = w?.daily;
  let html = tabs(screenTabs.Forecast, tab),
    times = [],
    panels = [],
    records = [],
    source = "Open-Meteo",
    inspect;
  if (tab === "Outlook" && d) {
    times = d.time;
    records = [feeds.weather];
    inspect = (i) =>
      condition(d.weather_code[i]) +
      " · " +
      fmt(d.precipitation_probability_max[i]) +
      "% precip.";
    html +=
      '<div class="lead"><small>' +
      times.length +
      "-DAY OUTLOOK</small><h2>Temperature & precipitation</h2><p>" +
      shortDate(times[0]) +
      " – " +
      shortDate(times.at(-1)) +
      "</p></div>";
    panels = [
      {
        lines: [
          metric("High", d.temperature_2m_max, C.gold, "°F"),
          metric("Low", d.temperature_2m_min, C.blue, "°F"),
        ],
      },
      {
        zero: true,
        axisDigits: 2,
        lines: [
          {
            ...metric("Precip.", d.precipitation_sum, C.blue, " in", 2),
            bars: true,
          },
        ],
      },
      {
        zero: true,
        axisDigits: 1,
        lines: [
          {
            ...metric("Snowfall", d.snowfall_sum, C.purple, " in", 1),
            bars: true,
          },
        ],
      },
    ];
  } else if (tab === "Models") {
    const models = ["GFS", "ECMWF", "ICON"];
    records = models.map((k) => feeds[k]);
    times = [
      ...new Set(records.flatMap((r) => r?.data.daily.time ?? [])),
    ].sort();
    html +=
      '<div class="lead"><small>DETERMINISTIC MODELS</small><h2>Daily high comparison</h2><p>Each line ends at the model’s available horizon.</p></div>';
    panels = [
      {
        lines: models.map((k, i) => {
          const data = feeds[k]?.data.daily;
          return metric(
            k,
            times.map(
              (t) => data?.temperature_2m_max[data.time.indexOf(t)] ?? null,
            ),
            [C.gold, C.blue, C.mint][i],
            "°F",
          );
        }),
      },
    ];
  } else if (tab === "Spread") {
    const e = feeds.ensemble?.data;
    html +=
      '<div class="lead"><small>GEFS ENSEMBLE</small><h2>Temperature uncertainty</h2><p>Shading spans the 10th to 90th percentile of members at each forecast time.</p></div>';
    if (e) {
      times = e.time;
      records = [feeds.ensemble];
      panels = [
        {
          band: [e.low, e.high],
          lines: [
            metric("P10", e.low, C.blue, "°F"),
            metric("Median", e.mid, C.gold, "°F"),
            metric("P90", e.high, C.mint, "°F"),
          ],
        },
      ];
    }
  } else if (tab === "NWS") {
    const n = feeds.nws?.data;
    records = [feeds.nws];
    source = "National Weather Service";
    html +=
      '<div class="lead"><small>OFFICIAL FORECAST</small><h2>National Weather Service</h2><p>' +
      (n
        ? "Issued " + esc(stamp(n.updateTime || n.updated))
        : "Forecast office unavailable") +
      "</p></div>";
    if (n?.periods.length) {
      html +=
        '<div class="periods">' +
        n.periods
          .map(
            (p) =>
              "<details><summary><span>" +
              esc(p.name) +
              "</span><b>" +
              fmt(p.temperature) +
              "°" +
              esc(p.temperatureUnit) +
              "</b></summary><p>" +
              esc(p.detailedForecast) +
              "</p></details>",
          )
          .join("") +
        "</div>";
    } else html += empty("Official forecast unavailable");
  }
  if (tab !== "NWS")
    html += times.length ? chart : empty("Forecast data unavailable");
  return {
    html,
    times,
    panels,
    inspect,
    source: sourceLine(records, source),
    zone: w?.timezone,
  };
}
export function accumulated(values) {
  let total = 0;
  return values.map((v) => {
    total = Number.isFinite(v) && total !== null ? total + v : null;
    return total;
  });
}
export function history(tab, feeds) {
  const n = parseInt(tab),
    recent = feeds.history0?.data.daily,
    times = recent?.time.slice(-n) ?? [];
  const archive = Array.from(
    { length: 5 },
    (_, i) => feeds["history" + (i + 1)]?.data.daily,
  ).filter(Boolean);
  const aligned = archive.filter((a) => {
    if (!recent) return false;
    const end = recent.time.at(-1),
      prev = a.time.at(-1);
    return (
      end.slice(5) === prev.slice(5) ||
      (end.endsWith("02-29") && prev.endsWith("02-28"))
    );
  });
  let html = tabs(screenTabs.History, tab),
    panels = [];
  if (recent) {
    const temp = recent.temperature_2m_mean.slice(-n),
      rain = accumulated(recent.rain_sum.slice(-n));
    const baseline = (field) =>
      times.map((_, i) => {
        const cols = aligned.map((a) => a[field].slice(-n)[i]);
        return cols.length === 5 && cols.every(Number.isFinite)
          ? cols.reduce((s, v) => s + v, 0) / 5
          : null;
      });
    const baseRain = accumulated(baseline("rain_sum"));
    html +=
      '<div class="lead"><small>ERA5-LAND REANALYSIS</small><h2>Rainfall & temperature</h2><p>' +
      shortDate(times[0]) +
      " – " +
      shortDate(times.at(-1)) +
      " · " +
      times.at(-1).slice(0, 4) +
      "</p></div>" +
      stats([
        ["Period rainfall", fmt(rain.at(-1), 2) + " in"],
        ["5-year average", fmt(baseRain.at(-1), 2) + " in"],
        [
          "Difference",
          rain.at(-1) != null && baseRain.at(-1) != null
            ? fmt(rain.at(-1) - baseRain.at(-1), 2) + " in"
            : "—",
        ],
      ]);
    panels = [
      {
        lines: [
          metric("Daily mean", temp, C.gold, "°F"),
          metric("5-yr avg", baseline("temperature_2m_mean"), C.purple, "°F"),
        ],
      },
      {
        zero: true,
        axisDigits: 1,
        lines: [
          metric("Accum. rain", rain, C.blue, " in", 2),
          metric("5-yr avg", baseRain, C.mint, " in", 2),
        ],
      },
    ];
    html +=
      chart +
      '<p class="note">Average of the same ' +
      n +
      "-day window in the prior five years. Archive target lag: six days.</p>";
  } else html += empty("Historical record unavailable");
  return {
    html,
    times,
    panels,
    source: sourceLine(
      [
        feeds.history0,
        ...Array.from({ length: 5 }, (_, i) => feeds["history" + (i + 1)]),
      ],
      "Open-Meteo / ERA5-Land",
    ),
  };
}
