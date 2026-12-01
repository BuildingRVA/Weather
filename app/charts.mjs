import { esc, fmt, hour, shortDate } from "./ui.mjs";
const W = 600,
  H = 112,
  left = 5,
  right = 546,
  top = 9,
  bottom = 104;
export function windName(v) {
  return Number.isFinite(v)
    ? [
        "N",
        "NNE",
        "NE",
        "ENE",
        "E",
        "ESE",
        "SE",
        "SSE",
        "S",
        "SSW",
        "SW",
        "WSW",
        "W",
        "WNW",
        "NW",
        "NNW",
      ][Math.round(v / 22.5) % 16]
    : "";
}
function segments(values, x, y, circular) {
  const groups = [];
  let group = [];
  values.forEach((v, i) => {
    if (
      !Number.isFinite(v) ||
      (circular && i && Math.abs(v - values[i - 1]) > 180)
    ) {
      if (group.length) groups.push(group);
      group = [];
    }
    if (Number.isFinite(v)) group.push([x(i), y(v)]);
  });
  if (group.length) groups.push(group);
  return groups;
}
export function mountCharts(host, times, panels, initial = 0, inspect) {
  if (!host || !times?.length) return;
  const longRange =
    times.at(-1).slice(0, 10) >
    new Date(Date.parse(times[0].slice(0, 10) + "T00:00Z") + 86400000)
      .toISOString()
      .slice(0, 10);
  const axisLabel = longRange ? shortDate : hour;
  const x = (i) => left + (i * (right - left)) / Math.max(1, times.length - 1);
  host.innerHTML =
    '<div class="chartclock"><span>INSPECT</span><output></output></div>' +
    panels
      .map((panel, pi) => {
        const all = panel.lines.flatMap((l) =>
          l.values.filter(Number.isFinite),
        );
        let lo =
            panel.range?.[0] ?? (panel.zero ? 0 : Math.floor(Math.min(...all))),
          hi = panel.range?.[1] ?? Math.ceil(Math.max(...all) * 10) / 10;
        if (!all.length) {
          lo = 0;
          hi = 1;
        } else if (hi <= lo) hi = lo + 1;
        const y = (v) => bottom - ((v - lo) / (hi - lo)) * (bottom - top);
        let svg = "";
        for (const [v, py] of [
          [hi, top],
          [(hi + lo) / 2, (top + bottom) / 2],
          [lo, bottom],
        ]) {
          svg +=
            '<path d="M5 ' +
            py +
            'H546" stroke="#37464a" stroke-dasharray="3 6"/>';
        }
        if (panel.band) {
          const [low, high] = panel.band;
          const indices = low.map((v, i) =>
            Number.isFinite(v) && Number.isFinite(high[i]) ? i : null,
          );
          let run = [];
          const fill = () => {
            if (run.length) {
              svg +=
                '<polygon fill="#85cfb2" opacity=".20" points="' +
                [
                  ...run.map((i) => [x(i), y(high[i])]),
                  ...run.reverse().map((i) => [x(i), y(low[i])]),
                ].join(" ") +
                '"/>';
              run = [];
            }
          };
          indices.forEach((i) => {
            if (i == null) fill();
            else run.push(i);
          });
          fill();
        }
        panel.lines.forEach((line) => {
          for (const points of segments(
            line.values,
            x,
            y,
            line.unit === "° dir",
          )) {
            if (line.bars) {
              svg += points
                .map(
                  ([px, py]) =>
                    '<path d="M' +
                    px +
                    " " +
                    bottom +
                    "V" +
                    py +
                    '" stroke="' +
                    line.color +
                    '" stroke-width="' +
                    Math.max(1, ((right - left) / times.length) * 0.6) +
                    '"/>',
                )
                .join("");
            } else
              svg +=
                '<polyline fill="none" vector-effect="non-scaling-stroke" stroke="' +
                line.color +
                '" stroke-width="1.8" points="' +
                points.join(" ") +
                '"/>' +
                (points.length === 1
                  ? '<circle cx="' +
                    points[0][0] +
                    '" cy="' +
                    points[0][1] +
                    '" r="2" fill="' +
                    line.color +
                    '"/>'
                  : "");
          }
        });
        return (
          '<section class="plot"><div class="legend">' +
          panel.lines
            .map(
              (l, i) =>
                '<span style="--ink:' +
                l.color +
                '"><i></i>' +
                esc(l.label) +
                ' <b data-val="' +
                pi +
                "-" +
                i +
                '"></b></span>',
            )
            .join("") +
          '</div><div class="plotbody"><svg class="grid" viewBox="0 0 600 112" preserveAspectRatio="none" aria-hidden="true">' +
          svg +
          '<line class="cursor" y1="1" y2="110"/></svg><div class="yaxis">' +
          [hi, (hi + lo) / 2, lo]
            .map((v) => "<span>" + fmt(v, panel.axisDigits ?? 0) + "</span>")
            .join("") +
          "</div></div></section>"
        );
      })
      .join("") +
    '<div class="axis">' +
    [0, 0.5, 1]
      .map(
        (f) =>
          "<span>" +
          esc(axisLabel(times[Math.round((times.length - 1) * f)])) +
          "</span>",
      )
      .join("") +
    '</div><input class="sr" aria-label="Inspect chart time" type="range" min="0" max="' +
    (times.length - 1) +
    '">';
  const input = host.querySelector("input");
  function update(i) {
    i = Math.min(times.length - 1, Math.max(0, i));
    input.value = i;
    const t = times[i],
      label = shortDate(t) + (t.includes("T") ? " · " + hour(t) : "");
    input.setAttribute("aria-valuetext", label);
    host.querySelector("output").textContent =
      (inspect ? inspect(i) + " · " : "") + label;
    for (const cursor of host.querySelectorAll(".cursor")) {
      cursor.setAttribute("x1", x(i));
      cursor.setAttribute("x2", x(i));
    }
    panels.forEach((p, j) =>
      p.lines.forEach((l, k) => {
        const v = l.values[i];
        host.querySelector('[data-val="' + j + "-" + k + '"]').textContent =
          Number.isFinite(v)
            ? fmt(v, l.digits) +
              (l.unit === "° dir" ? "° " + windName(v) : l.unit)
            : "—";
      }),
    );
  }
  host.querySelectorAll(".plot").forEach((plot) => {
    function scrub(e) {
      const r = plot.querySelector("svg").getBoundingClientRect();
      update(
        Math.round(
          ((((e.clientX - r.left) / r.width) * W - left) / (right - left)) *
            (times.length - 1),
        ),
      );
    }
    plot.onpointerdown = (e) => {
      plot.setPointerCapture(e.pointerId);
      scrub(e);
    };
    plot.onpointermove = (e) => {
      if (plot.hasPointerCapture(e.pointerId) || e.pointerType === "mouse")
        scrub(e);
    };
  });
  input.oninput = () => update(+input.value);
  update(initial);
}
