import test from "node:test";
import assert from "node:assert/strict";
import { getFeed, HOME, historyDates, quantile } from "../app/sources.mjs";
import { accumulated, history, forecast, today } from "../app/screens.mjs";
import { readFile } from "node:fs/promises";
const fixture = async (k) =>
  JSON.parse(
    await readFile(new URL("../data/" + k + ".json", import.meta.url)),
  );
test("rain totals retain the distinction between zero and missing", () =>
  assert.deepEqual(accumulated([0, 1, null, 2]), [0, 1, null, null]));
test("archive start and end include exactly 90 days across leap year", () => {
  const q = historyDates(1, new Date("2024-03-06T12:00Z"));
  assert.equal(q.end_date, "2023-02-28");
  assert.equal(
    (Date.parse(q.end_date) - Date.parse(q.start_date)) / 86400000,
    89,
  );
});
test("ensemble excludes missing members and suppresses insufficient samples", async () => {
  const hour = { time: ["2026-01-01T00:00"], temperature_2m: [null] };
  for (let i = 1; i <= 5; i++) hour["temperature_2m_member0" + i] = [i];
  const getter = async () => ({ hourly: hour });
  const good = await getFeed("ensemble", HOME, getter);
  assert.deepEqual([good.low[0], good.mid[0], good.high[0]], [1.4, 3, 4.6]);
  hour.temperature_2m_member03 = [null];
  assert.equal((await getFeed("ensemble", HOME, getter)).mid[0], null);
  assert.equal(quantile([1, 5], 0.5), 3);
});
test("Maidens snapshot has imperial units and 24 synchronized hourly values", async () => {
  const item = await fixture("weather");
  assert.equal(item.data.daily_units.snowfall_sum, "inch");
  for (const t of ["Weather", "Wind", "Field"]) {
    const v = today(t, { weather: item }, HOME);
    assert.equal(v.times.length, 24);
    for (const p of v.panels)
      for (const line of p.lines) assert.equal(line.values.length, 24);
  }
});
test("model lines align to forecast date and stop when unavailable", () => {
  const daily = (time, v) => ({
    data: { daily: { time, temperature_2m_max: v } },
    at: 0,
  });
  const v = forecast("Models", {
    GFS: daily(["2026-01-01", "2026-01-02"], [10, 20]),
    ICON: daily(["2026-01-02"], [15]),
  });
  assert.deepEqual(v.panels[0].lines[2].values, [null, 15]);
});
test("history with one missing year never presents a five-year average", async () => {
  const v = history("7 days", {
    history0: await fixture("history0"),
    history1: await fixture("history1"),
  });
  assert.deepEqual(v.panels[0].lines[1].values, Array(7).fill(null));
});
