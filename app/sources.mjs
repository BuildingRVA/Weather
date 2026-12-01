// Shared by the browser and the GitHub Actions snapshot job.
export const HOME = { name: "Maidens, VA", lat: 37.67, lon: -77.87 };
export const modelIds = {
  GFS: "gfs_seamless",
  ECMWF: "ecmwf_ifs025",
  ICON: "icon_seamless",
};
const forecast = "https://api.open-meteo.com/v1/forecast";
const hourFields =
  "temperature_2m,precipitation,precipitation_probability,wind_speed_10m,wind_direction_10m,wind_gusts_10m,relative_humidity_2m,cloud_cover,soil_temperature_0cm,soil_moisture_0_to_1cm";
const dayFields =
  "temperature_2m_max,temperature_2m_min,temperature_2m_mean,rain_sum,precipitation_sum,snowfall_sum,weather_code,precipitation_probability_max,sunrise,sunset";
const currentFields =
  "temperature_2m,apparent_temperature,weather_code,is_day,relative_humidity_2m,surface_pressure,wind_speed_10m,wind_direction_10m";
const units = {
  temperature_unit: "fahrenheit",
  wind_speed_unit: "mph",
  precipitation_unit: "inch",
  timezone: "auto",
};
export const dateISO = (d) => d.toISOString().slice(0, 10);
export function historyDates(years = 0, now = new Date()) {
  const end = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 6),
  );
  const day = end.getUTCDate();
  end.setUTCFullYear(end.getUTCFullYear() - years);
  if (end.getUTCDate() !== day) end.setUTCDate(0);
  return {
    start_date: dateISO(new Date(+end - 89 * 86400000)),
    end_date: dateISO(end),
  };
}
export async function json(url, params = {}, options = {}) {
  const target = new URL(url);
  for (const [k, v] of Object.entries(params)) target.searchParams.set(k, v);
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 18000);
  try {
    const response = await fetch(target, {
      ...options,
      signal: controller.signal,
    });
    if (!response.ok) throw Error("HTTP " + response.status);
    const body = await response.json();
    if (body.error) throw Error(body.reason);
    return body;
  } finally {
    clearTimeout(timer);
  }
}
export function quantile(sorted, p) {
  const pos = (sorted.length - 1) * p,
    i = Math.floor(pos);
  return sorted[i] + (sorted[Math.ceil(pos)] - sorted[i]) * (pos - i);
}
export async function getFeed(key, p, get = json) {
  const coord = { latitude: p.lat, longitude: p.lon },
    common = { ...coord, ...units };
  const point = p.lat.toFixed(4) + "," + p.lon.toFixed(4);
  if (key === "weather")
    return get(forecast, {
      ...common,
      forecast_days: 16,
      current: currentFields,
      hourly: hourFields,
      daily: dayFields,
    });
  if (modelIds[key])
    return get(forecast, {
      ...common,
      models: modelIds[key],
      forecast_days: key === "ICON" ? 7 : 15,
      daily: "temperature_2m_max",
    });
  if (key === "ensemble") {
    const { hourly, timezone } = await get(
      "https://ensemble-api.open-meteo.com/v1/ensemble",
      {
        ...common,
        models: "gfs025",
        forecast_days: 10,
        hourly: "temperature_2m",
      },
    );
    const members = Object.keys(hourly).filter((k) =>
      /^temperature_2m(_member\d+)?$/.test(k),
    );
    const out = { time: [], low: [], mid: [], high: [], count: [], timezone };
    hourly.time.forEach((t, i) => {
      if (i % 6) return;
      const values = members
        .map((k) => hourly[k][i])
        .filter(Number.isFinite)
        .sort((a, b) => a - b);
      out.time.push(t);
      out.count.push(values.length);
      for (const [name, pct] of [
        ["low", 0.1],
        ["mid", 0.5],
        ["high", 0.9],
      ])
        out[name].push(values.length >= 5 ? quantile(values, pct) : null);
    });
    return out;
  }
  if (key.startsWith("history")) {
    const offset = Number(key.slice(7));
    return get("https://archive-api.open-meteo.com/v1/archive", {
      ...common,
      ...historyDates(offset),
      models: "era5_land",
      daily: "temperature_2m_mean,rain_sum",
    });
  }
  if (key === "nws") {
    const data = await get("https://api.weather.gov/points/" + point);
    return (await get(data.properties.forecast)).properties;
  }
  if (key === "alerts")
    return get("https://api.weather.gov/alerts/active", { point });
  if (key === "river") {
    const data = await get(
      "https://api.waterdata.usgs.gov/ogcapi/v1/collections/latest-continuous/items",
      {
        f: "json",
        monitoring_location_id: "USGS-02035000",
        parameter_code: "00060",
        limit: 2,
      },
    );
    return (
      data.features
        .map((f) => f.properties)
        .sort((a, b) => b.time.localeCompare(a.time))[0] ?? null
    );
  }
  throw Error("Unknown feed");
}
export const feedKeys = [
  "weather",
  ...Object.keys(modelIds),
  "ensemble",
  "nws",
  "alerts",
  "river",
  ...Array.from({ length: 6 }, (_, i) => "history" + i),
];
