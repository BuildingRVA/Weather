import { mkdir, writeFile, rename, readFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { getFeed, feedKeys, HOME, historyDates } from "../app/sources.mjs";
const run = promisify(execFile);
const dir = new URL("../data/", import.meta.url);
await mkdir(dir, { recursive: true });
async function read(url, params = {}) {
  const target = new URL(url);
  for (const [k, v] of Object.entries(params)) target.searchParams.set(k, v);
  const { stdout } = await run(
    "curl",
    [
      "-fsSL",
      "--retry",
      "2",
      "--max-time",
      "25",
      "-A",
      "Fieldcast personal weather (GitHub Pages; " +
        (process.env.GITHUB_REPOSITORY || "local build") +
        ")",
      target.href,
    ],
    { maxBuffer: 12e6 },
  );
  return JSON.parse(stdout);
}
const queue = [...feedKeys];
async function worker() {
  while (queue.length) {
    const key = queue.shift();
    try {
      if (key.startsWith("history")) {
        try {
          const cached = JSON.parse(
            await readFile(new URL(key + ".json", dir), "utf8"),
          );
          if (
            cached.data.daily.time.at(-1) ===
            historyDates(+key.slice(7)).end_date
          )
            continue;
        } catch {
          /* First run or unreadable snapshot. */
        }
      }
      const data = await getFeed(key, HOME, read);
      if (!data) throw Error("No records");
      const target = new URL(key + ".json", dir),
        temp = new URL(key + ".tmp", dir);
      await writeFile(
        temp,
        JSON.stringify({ at: Date.now(), place: HOME, data }),
      );
      await rename(temp, target);
      console.log(key, "OK");
    } catch (error) {
      console.warn(key, "unavailable:", error.message.slice(0, 180));
      if (key === "weather") process.exitCode = 1;
    }
  }
}
await Promise.all([worker(), worker(), worker()]);
