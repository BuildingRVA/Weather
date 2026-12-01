import { $, esc, stamp } from "./ui.mjs";
import { read, save } from "./store.mjs";
export function radarMarkup() {
  return '<div class="maphead"><div><small>NEXRAD BASE REFLECTIVITY</small><h2>Radar loop</h2></div><button id="overlay" aria-pressed="true">Current alerts</button></div><div id="map"><span id="mapstate" role="status"></span></div><div class="radarbar"><div><small>REQUESTED FRAME</small><b id="frame"></b></div><select id="speed" aria-label="Playback speed"><option value="1000">1× speed</option><option value="500">2× speed</option><option value="2000">½× speed</option></select></div><div class="transport"><button id="play" aria-label="Play radar animation">▷</button><input type="range" min="0" max="11" value="11" id="timeline" aria-label="Radar frame"></div><p class="note" id="alertstatus"></p>';
}
export function mountRadar(place) {
  const L = window.L,
    root = $("#map");
  const map = L.map(root, {
    zoomControl: false,
    attributionControl: true,
  }).setView([place.lat, place.lon], 8);
  L.control.zoom({ position: "topright" }).addTo(map);
  const base = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    attribution:
      '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  const coverage =
    place.lat >= 24 && place.lat <= 51 && place.lon >= -126 && place.lon <= -65;
  let baseError = false,
    warningError = false,
    visibleFrame,
    regional,
    layer,
    alertLayer,
    current = 11,
    latest,
    playing = false,
    timer,
    refreshTimer,
    ready = false;
  let alertsShown = read("radarAlerts", true),
    alerts;
  const speed = $("#speed"),
    slider = $("#timeline"),
    play = $("#play"),
    frame = $("#frame"),
    message = $("#mapstate"),
    toggle = $("#overlay");
  speed.value = String(read("radarSpeed", 1000));
  L.circleMarker([place.lat, place.lon], {
    radius: 6,
    color: "#fff",
    weight: 2,
    fillColor: "#101a22",
    fillOpacity: 1,
  }).addTo(map);
  function status(s) {
    message.textContent = [
      s,
      baseError ? "Basemap unavailable" : "",
      warningError && alertsShown ? "Warning tiles unavailable" : "",
    ]
      .filter(Boolean)
      .join(" · ");
  }
  base.on("tileerror", () => {
    baseError = true;
    status("");
  });
  function schedule() {
    clearTimeout(timer);
    if (playing && ready)
      timer = setTimeout(() => draw((current + 1) % 12), +speed.value);
  }
  function draw(idx) {
    clearTimeout(timer);
    current = idx;
    slider.value = idx;
    ready = false;
    const time = new Date(latest - (11 - idx) * 300000);
    frame.textContent = stamp(time);
    if (layer) {
      layer.off();
      if (layer !== visibleFrame) map.removeLayer(layer);
    }
    if (!coverage) {
      status("Outside continental U.S. radar coverage");
      return;
    }
    status("Loading frame…");
    let errors = 0;
    layer = L.tileLayer.wms(
      "https://mesonet.agron.iastate.edu/cgi-bin/wms/nexrad/n0q-t.cgi",
      {
        layers: "nexrad-n0q-wmst",
        format: "image/png",
        transparent: true,
        version: "1.1.1",
        time: time.toISOString(),
        opacity: 0,
        zIndex: 2,
        attribution: "Radar: Iowa Environmental Mesonet",
        maxZoom: 18,
      },
    );
    layer.on("tileerror", () => {
      errors++;
    });
    layer.on("load", () => {
      if (visibleFrame && visibleFrame !== layer) map.removeLayer(visibleFrame);
      visibleFrame = layer;
      layer.setOpacity(0.82);
      ready = true;
      status(errors ? "Radar tiles unavailable" : "");
      schedule();
    });
    layer.addTo(map);
  }
  function resetTime() {
    if (regional) {
      warningError = false;
      regional.setParams({ cycle: Math.floor(Date.now() / 300000) });
    }
    latest = Math.floor(Date.now() / 300000) * 300000 - 300000;
    draw(current);
  }
  function playback(on) {
    playing = on;
    play.textContent = on ? "Ⅱ" : "▷";
    play.setAttribute(
      "aria-label",
      on ? "Pause radar animation" : "Play radar animation",
    );
    schedule();
  }
  function setAlerts(item, failed = false) {
    alerts = item;
    toggle.setAttribute("aria-pressed", String(alertsShown));
    if (alertsShown && !regional && coverage) {
      regional = L.tileLayer.wms(
        "https://mesonet.agron.iastate.edu/cgi-bin/wms/us/wwa.cgi",
        {
          layers: "warnings_c,warnings_p",
          format: "image/png",
          transparent: true,
          version: "1.1.1",
          zIndex: 4,
          opacity: 0.75,
          cycle: Math.floor(Date.now() / 300000),
          attribution: "Warnings: NWS / IEM",
        },
      );
      regional
        .on("tileerror", () => {
          warningError = true;
          status("");
        })
        .addTo(map);
    } else if (!alertsShown && regional) {
      regional.off();
      map.removeLayer(regional);
      regional = null;
      warningError = false;
      status("");
    }
    if (alertLayer) {
      map.removeLayer(alertLayer);
      alertLayer = null;
    }
    const age = Date.now() - (item?.at ?? 0),
      valid = navigator.onLine && item && age < 15 * 60000;
    const features = valid
      ? item.data.features.filter(
          (f) => Date.parse(f.properties.expires) > Date.now(),
        )
      : [];
    const shapes = features.filter((f) => f.geometry);
    if (alertsShown && shapes.length) {
      alertLayer = L.geoJSON(shapes, {
        style: { color: "#ffaf66", weight: 3, fillOpacity: 0.14 },
        onEachFeature: (f, l) =>
          l.bindPopup(esc(f.properties.headline || f.properties.event)),
      }).addTo(map);
    }
    $("#alertstatus").textContent = !valid
      ? failed || item
        ? "NWS alert status unavailable or out of date."
        : "Checking NWS alerts…"
      : "NWS · " +
        features.length +
        " active at selected point · " +
        stamp(item.at) +
        (features.length > shapes.length
          ? " · Some alerts have no polygon."
          : "");
  }
  toggle.onclick = () => {
    alertsShown = !alertsShown;
    save("radarAlerts", alertsShown);
    setAlerts(alerts);
  };
  speed.onchange = () => {
    save("radarSpeed", +speed.value);
    schedule();
  };
  slider.oninput = () => {
    playback(false);
    draw(+slider.value);
  };
  play.onclick = () => {
    if (!playing && current === 11) draw(0);
    playback(!playing);
  };
  if (!coverage) {
    play.disabled = true;
    slider.disabled = true;
  }
  resetTime();
  setAlerts(null);
  refreshTimer = setInterval(() => {
    if (!document.hidden) resetTime();
  }, 300000);
  return {
    setAlerts,
    refresh: resetTime,
    destroy() {
      clearTimeout(timer);
      clearInterval(refreshTimer);
      layer?.off();
      map.remove();
    },
  };
}
