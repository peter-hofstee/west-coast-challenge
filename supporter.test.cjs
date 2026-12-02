"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs"), path = require("node:path");
const { runInNewContext } = require("node:vm");
require("./supporter-core.js");
const sup = globalThis.SupporterCore;

const route = { total: 25000 };
const project = (_, p) => ({ meters: p[0] * 1000, gap: p[1] });
const data = { items: [
  { k: "H", a: "cafe", n: "Strandtent", p: [12, 100], oh: "Mo-Su 10:00-17:00" },
  { k: "A", a: "beach_access", n: "Strandopgang", p: [6, 50] },
  { k: "P", a: "parking", n: null, p: [3, 50], fee: "no", cap: 40 },
  { k: "T", a: "toilets", n: null, p: [4, 900] },
  { k: "H", a: "restaurant", n: "Zomertent", p: [5, 10], sea: "summer" }
] };
const items = sup.prepare(route, project, data);
assert.deepEqual(items.map(item => item.n), [null, "Zomertent", "Strandopgang", "Strandtent"], "te ver weg gefilterd en op km gesorteerd");

const nearbyAccesses = sup.prepare(route, (_, point) => ({
  meters: point[1] * 1000, gap: point[0] * 100000
}), { items: [
  { k: "A", n: "Dubbele opgang", p: [0.0002, 2] },
  { k: "A", n: "Dichtst bij de route", p: [0.0001, 2.0005] },
  { k: "A", n: "Verderop", p: [0.0003, 2.0015] },
  { k: "P", n: "Parkeerplaats", p: [0.0002, 2.0001] }
] }).filter(item => item.k === "A");
assert.deepEqual(nearbyAccesses.map(item => item.n), ["Dichtst bij de route", "Verderop"],
  "opgangen binnen 100 m worden samengevoegd, waarbij de dichtstbijzijnde bij de route blijft");

const parts = sup.segments(route.total, 10000);
assert.deepEqual(parts.map(part => part.to), [10000, 20000, 25000]);
assert.equal(sup.segmentIndexAt(parts, 0), 0);
assert.equal(sup.segmentIndexAt(parts, 10000), 1);
assert.equal(sup.segmentIndexAt(parts, 25000), 2);
assert.throws(() => sup.segmentIndexAt(parts, NaN), /routepositie/);
const raceStart = new Date("2026-12-12T03:30:00Z");
assert.equal(sup.expectedMeters(raceStart, new Date("2026-12-12T04:30:00Z"), 10, 25000), 10000);
assert.equal(sup.expectedMeters(raceStart, new Date("2026-12-12T03:00:00Z"), 10, 25000), 0);
assert.equal(sup.expectedMeters(raceStart, new Date("2026-12-12T08:00:00Z"), 10, 25000), 25000);
assert.throws(() => sup.expectedMeters(raceStart, new Date(), 0, 25000), /snelheid/);
const forecastMetrics = [
  { meters: 10000, observedAt: Date.parse("2026-12-12T06:00:00Z"), segmentSpeed: 8, averageSpeed: 7 },
  { meters: 20000, observedAt: Date.parse("2026-12-12T07:00:00Z"), segmentSpeed: 10, averageSpeed: 8 }
];
assert.deepEqual(sup.predictLocation(forecastMetrics, new Date("2026-12-12T08:00:00Z"), 50000), {
  meters: 30000, speed: 10, observedAt: Date.parse("2026-12-12T07:00:00Z"),
  estimatedAt: Date.parse("2026-12-12T08:00:00Z"), basis: "het laatste traject"
});
assert.equal(sup.predictLocation(forecastMetrics, new Date("2026-12-12T06:00:00Z"), 50000), null,
  "no prediction before the latest observation");
assert.equal(sup.predictLocation([{ meters: 49000, observedAt: 0, segmentSpeed: 10, averageSpeed: 8 }],
  new Date(3600000), 50000).meters, 50000, "predictions stop at the finish");

test("half-hour route positions follow observed pace through the exact finish, without duplicate finish markers", () => {
  const now = new Date("2026-12-12T08:00:00Z");
  const positions = sup.futurePositions(forecastMetrics, raceStart, now, 12, 42500);
  assert.deepEqual(positions, [
    { meters: 35000, at: now.getTime() + 30 * 60000, finish: false },
    { meters: 40000, at: now.getTime() + 60 * 60000, finish: false },
    { meters: 42500, at: now.getTime() + 75 * 60000, finish: true }
  ]);
  assert.equal(sup.futurePositions(forecastMetrics, raceStart, now, 12, 40000).length, 2);
  assert.deepEqual(sup.futurePositions(forecastMetrics, raceStart, now, 12, 30000), []);
});

test("half-hour positions use the configured pace without observations and wait for the start", () => {
  const positions = sup.futurePositions([], raceStart, new Date("2026-12-12T03:00:00Z"), 8, 10000);
  assert.deepEqual(positions.map(point => point.meters), [4000, 8000, 10000]);
  assert.equal(positions[0].at, raceStart.getTime() + 30 * 60000);
  assert.throws(() => sup.futurePositions([], raceStart, raceStart, 0, 10000), /snelheid/);
});

const all = new Set(["P", "H", "T"]);
assert.equal(sup.select(items, parts[0], all, false).length, 2);
assert.equal(sup.select(items, parts[0], new Set(["A"]), true).length, 1, "strandopgangen blijven zichtbaar met openingstijdenfilter");
assert.equal(sup.select(items, parts[1], new Set(["P"]), false).length, 0);
assert.equal(sup.select(items, parts[1], all, true).length, 1, "alleen met openingstijden");
const upcomingItems = [46700, 48300, 48800, 50000].map(meters => ({
  k: "P", projection: { meters }
}));
assert.deepEqual(sup.select(upcomingItems, { from: 45000, to: 50000 }, new Set(["P"]), false, 48300)
  .map(item => item.projection.meters), [48800],
  "alleen geselecteerde plekken vooruit, zonder een dichtbije vervanger voor een gepasseerde plek");
assert.deepEqual(sup.select(upcomingItems, { from: 45000, to: 50000 }, new Set(["P"]), false, 49000), [],
  "voorbijgelopen plekken verdwijnen wanneer de lopers verder zijn");
assert.deepEqual(sup.select(upcomingItems, { from: 45000, to: 50000 }, new Set(["P"]), false, 51000), [],
  "een handmatig gekozen routedeel achter de lopers toont geen voorbijgelopen plekken");
assert.throws(() => sup.select(upcomingItems, parts[0], new Set(["P"]), false, NaN), /loperspositie/);

test("supporter suggestions are spread out, capped at three and prefer car parks within the chosen filters", () => {
  const candidates = [
    ...[100300, 100450, 100800, 101000, 102400, 104600, 104800]
      .map(meters => ({ k: "P", a: "parking", projection: { meters } })),
    ...[100100, 102500, 104900]
      .map(meters => ({ k: "A", a: "beach_access", projection: { meters } }))
  ];
  const segment = { from: 100000, to: 105000 }, kinds = new Set(["P", "A"]);
  const selection = sup.select(candidates, segment, kinds, false);
  assert.deepEqual(selection.map(item => item.projection.meters), [100300, 102400, 104800]);
  assert.ok(selection.every(item => sup.isCarParking(item)));
  assert.deepEqual(sup.select(candidates, segment, kinds, false, 100500)
    .map(item => item.projection.meters), [102400, 104800], "passed suggestions disappear without promoting a nearby duplicate");
  assert.ok(sup.select(candidates, segment, new Set(["A"]), false).every(item => item.k === "A"),
    "parking preference does not override the selected facility types");
});

test("real route suggestions include at most three car-accessible places per 5 km, at least 1 km apart", () => {
  const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
  const sandbox = { Math };
  runInNewContext(html.match(/<script id="route-core">([\s\S]*?)<\/script>/)[1], sandbox);
  const core = sandbox.RoutePlanner;
  const route = core.prepare(JSON.parse(html.match(/<script id="embedded-route"[^>]*>([\s\S]*?)<\/script>/)[1]));
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, "supporter-data.json"), "utf8"));
  const prepared = sup.prepare(route, core.project, data, 400);
  for (const segment of sup.segments(route.total, 5000)) {
    const selection = sup.select(prepared, segment, new Set(["P"]), false);
    assert.ok(selection.length <= 3, "too many suggestions at route-km " + segment.from / 1000);
    assert.ok(selection.every(item => sup.isCarParking(item)));
    for (let i = 1; i < selection.length; i++) {
      assert.ok(selection[i].projection.meters - selection[i - 1].projection.meters >= 1000);
    }
    if (segment.from === 100000) assert.equal(selection.length, 3, "the reported crowded section retains three useful stops");
  }
});

assert.equal(sup.title(items[0]), "Parkeerplaats");
assert.equal(sup.feeNote(items[0]), "Gratis, 40 plekken");
assert.match(sup.navigationUrl({ k: "A", p: [52, 4] }), /travelmode=walking/);
assert.match(sup.hoursNote(items[1]), /vermoedelijk gesloten/);
assert.match(sup.hoursNote({ k: "H", a: "cafe" }), /controleer zelf/);
assert.match(sup.navigationUrl(items[0]), /destination=3,50&travelmode=driving/);
assert.throws(() => sup.prepare(route, project, {}), /ontbreekt/);
const parking = { k: "P", a: "parking", p: [3, 50] };
for (const restriction of [
  { a: "bicycle_parking" }, { access: "private" }, { motorcar: "no" },
  { motorVehicle: "no" }, { vehicle: "no" }, { access: "delivery" }, { access: "agricultural" },
  { parking: "bicycle" }, { capacityCars: 0 }
]) {
  assert.equal(sup.prepare(route, project, { items: [{ ...parking, ...restriction }] }).length, 0,
    "parkeerplekken zonder toegestane autotoegang worden niet aangeboden");
}
assert.equal(sup.prepare(route, project, { items: [{ ...parking, access: "no", motorcar: "yes" }] }).length, 1,
  "expliciete autotoegang gaat voor een algemene toegangsbeperking");
assert.equal(new URL(sup.navigationUrl(parking)).searchParams.get("travelmode"), "driving");

const searched = sup.searchPlaces({ total: 25000 }, [
  { name: "Scheveningen", point: [52, 4] },
  { name: "Scheveningen ver weg", point: [53, 4] },
  { name: "Hoek van Holland", point: [51, 4] }
], "scheve", (_, point) => ({ meters: point[0] * 1000, gap: point[0] === 52 ? 250 : 20000 }), 1000);
assert.deepEqual(searched.map(place => place.name), ["Scheveningen"]);
assert.deepEqual(sup.searchPlaces({}, [], "s", () => ({})), [], "korte zoektermen doen geen zoekopdracht");
assert.throws(() => sup.searchPlaces({}, [], "ab", null), /Ongeldige plaatszoekopdracht/);

function supporterAppHarness(stored = [], href = "https://example.test/supporter.html?wcc-view=me", gpsError = null) {
  const source = fs.readFileSync(path.join(__dirname, "supporter-app.js"), "utf8");
  const template = fs.readFileSync(path.join(__dirname, "build-supporter.cjs"), "utf8");
  function node(text = "") {
    return {
      children: [], value: "", hidden: false, classList: { toggle() {} },
      get textContent() { return text + this.children.map(child => child.textContent).join(""); },
      set textContent(value) { text = value; this.children = []; },
      append(...children) { this.children.push(...children); },
      replaceChildren(...children) { text = ""; this.children = children; },
      close() {}, showModal() {}, setAttribute() {}
    };
  }
  const elements = Object.fromEntries([...template.matchAll(/id="([^"]+)"/g)].map(match => [match[1], node()]));
  Object.assign(elements, { "embedded-route": node("{}"), "embedded-places": node("[]"), "startup-screen": { hidden: true } });
  elements["supporter-data"].textContent = JSON.stringify({ items: [{ k: "P", a: "parking", p: [52.41, 4], n: "Parkeren vooruit" }] });
  elements.date.value = "2026-12-12";
  elements.time.value = "04:30";
  elements.speed.value = "10";
  const storage = new Map([["wcc-route-observations-v1", JSON.stringify(stored)]]);
  const groups = [], maps = [], events = {}, focused = [];
  const parkingCheckbox = { checked: true, dataset: { facilityKind: "P" } };
  const headerTitle = node("WCC - Supporters");
  let gpsRequests = 0;
  const marker = (point, options) => ({
    point, options, bindPopup() { return this; }, bindTooltip(text) { this.tooltip = text; return this; },
    addTo(layer) { layer.layers.push(this); return this; }, remove() {}
  });
  const context = {
    URL, Date, SupporterCore: sup,
    location: { href },
    history: { state: null, replaceState(state, unused, url) { context.location.href = url; } },
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) },
    navigator: { geolocation: { getCurrentPosition(success, failure) {
      gpsRequests++;
      if (gpsError) failure({ message: gpsError });
      else success({ coords: { latitude: 52.38, longitude: 4.01 } });
    } } },
    window: { setInterval() {}, confirm: () => true },
    document: {
      getElementById(id) { assert.ok(elements[id], "Missing UI element: " + id); return elements[id]; },
      querySelector: selector => selector === "header h1" ? headerTitle : node(),
      querySelectorAll: selector => selector.startsWith("[data-facility-kind]") ? [parkingCheckbox] : [],
      createElement: () => node(), createTextNode: text => node(text),
      addEventListener(type, handler) { (events[type] ??= []).push(handler); }
    },
    RoutePlanner: {
      prepare: () => ({ total: 100000, points: [[52, 4], [53, 4]], cumulative: [0, 100000] }),
      pointAt: (_, meters) => [52 + meters / 100000, 4],
      project: (_, point) => ({ meters: Math.round((point[0] - 52) * 100000), gap: 0 }),
      projectGps: (_, point) => ({ meters: Math.round((point[0] - 52) * 100000), point }),
      nearestPlace: () => ({ name: "Kustplaats" }), distance: () => 2000,
      eventStart: () => new Date("2026-12-12T03:30:00Z"),
      initialPositionTime: () => ({ instant: new Date("2026-12-12T07:30:00Z"), simulated: false }),
      arrivalTime: () => new Date("2026-12-12T08:00:00Z")
    },
    WccShell: {
      courseRoute: route => route, courseStart: value => value, teamSpeed: value => value,
      now: () => new Date("2026-12-12T07:30:00Z"), speedText: speed => speed + " km/u",
      updateTeamPlan() {}, arrivalText: () => "Finish 14:30", addMapLayers() {}, knrmPosts: () => [],
      focusRoutePosition(map, route, meters, extra) { focused.push({ meters, extra }); },
      parseSharedLocation(value) {
        const [lat, lon, accuracy, seconds] = value.split(",").map(Number);
        return { point: [lat, lon], accuracy, at: new Date(seconds * 1000) };
      }
    },
    L: {
      map(id) {
        const map = {
          id, layers: [], attributionControl: { addAttribution() {} },
          getSize: () => ({ x: 400, y: 600 }), getZoom: () => 12,
          getBounds() {
            assert.ok(this.center, "the map needs an initial view before rendering predictions");
            return { contains: point => point[1] === 4 };
          },
          latLngToContainerPoint: () => ({ x: 200, y: 300 }),
          fitBounds() {}, setView(point) { this.center = point; }, invalidateSize() {}
        };
        maps.push(map); return map;
      },
      polyline: marker, circleMarker: marker, marker, divIcon: options => options, latLngBounds: points => points,
      layerGroup() {
        const group = { layers: [], addTo() { return this; }, clearLayers() { this.layers = []; } };
        groups.push(group); return group;
      }
    }
  };
  runInNewContext(source, context);
  return { elements, maps, groups, storage, context, events, focused, gpsRequests, headerTitle };
}

const receivedLocations = [
  { id: "first", name: "Oude locatie", meters: 20000, observedAt: "2026-12-12T05:30:00Z" },
  { id: "second", name: "Nieuwste locatie", meters: 30000, observedAt: "2026-12-12T06:30:00Z" }
];

test("without shared positions the supporter summary estimates progress from the configured speed and keeps the header place-free", () => {
  const h = supporterAppHarness();
  assert.equal(h.headerTitle.textContent, "WCC - Supporters");
  assert.equal(h.context.document.title, "Supporters - West Coast Challenge");
  assert.equal(h.elements["tracking-title"].textContent, "Supporters · ~Bij Kustplaats");
  assert.match(h.elements["tracking-basis"].textContent, /^Verwacht 08:30 · 40,0 km · nog 60,0 km · 10 km\/u · finish /);
  assert.equal(h.groups[2].layers.length, 0);
  h.events["wcc-speed-change"][0]({ detail: { speed: 12 } });
  assert.match(h.elements["tracking-basis"].textContent, /^Verwacht 08:30 · 48,0 km · nog 52,0 km · 12 km\/u · finish /);
  assert.deepEqual(Array.from(h.groups[1].layers[0].point), [52.48, 4]);
  assert.equal(h.headerTitle.textContent, "WCC - Supporters");
});

test("one supporter map shows only the latest received point alongside the estimate, facilities and own GPS", () => {
  const h = supporterAppHarness(receivedLocations);
  assert.equal(h.maps.length, 1);
  assert.equal(h.maps[0].id, "map");
  assert.equal(h.groups[2].layers.length, 1, "only the latest observation is drawn");
  assert.deepEqual(Array.from(h.groups[2].layers[0].point), [52.3, 4]);
  assert.equal(h.groups[1].layers.length, 1, "one estimated marker, not a second tracking-map copy");
  assert.deepEqual(Array.from(h.groups[1].layers[0].point), [52.4, 4], "older points still inform the last-segment pace");
  assert.match(h.elements["tracking-basis"].textContent, /Laatste update 07:30/);
  assert.match(h.elements["tracking-basis"].textContent, /nog 70,0 km/);
  assert.match(h.elements["tracking-basis"].textContent, /finish /);
  assert.equal(h.headerTitle.textContent, "WCC - Supporters");
  assert.equal(h.context.document.title, "Supporters - West Coast Challenge");
  assert.equal(h.elements["tracking-title"].textContent, "Supporters · Bij Kustplaats");
  assert.match(h.elements["team-prediction"].textContent, /^Geschat 08:30 · km 40,0/);
  assert.equal(h.elements["tracking-summary"], undefined, "the last update is not repeated below the map");
  assert.equal(h.elements["use-time"], undefined);
  assert.equal(h.elements["focus-note"].textContent, "", "no duplicated prediction paragraph");
  assert.equal(h.gpsRequests, 1);
  assert.match(h.maps[0].layers.at(-1).tooltip.textContent, /Jij bent hier/);
  assert.equal(h.groups[0].layers.length, 1, "parking ahead is shown on the same map");
  assert.equal(h.elements["reset-observations"].hidden, true);
  assert.ok(h.focused.every(focus => !focus.extra?.length), "a supporter outside the map never expands the team frame");
  assert.equal(new URL(h.context.location.href).searchParams.has("wcc-view"), false);
  assert.equal(JSON.parse(h.storage.get("wcc-route-observations-v1")).length, 2);
  h.elements["use-location"].onclick();
  assert.deepEqual(Array.from(h.maps[0].center), [52.38, 4.01]);
  h.events["wcc-time-change"][0]();
  assert.equal(h.focused.at(-1).meters, 40000);
});

test("new shared locations replace the visible point but keep earlier observations for calculation", () => {
  const seconds = Date.parse("2026-12-12T07:00:00Z") / 1000;
  const h = supporterAppHarness(receivedLocations, "https://example.test/supporter.html?g=52.36,4,10," + seconds);
  assert.equal(JSON.parse(h.storage.get("wcc-route-observations-v1")).length, 3);
  assert.equal(h.groups[2].layers.length, 1);
  assert.deepEqual(Array.from(h.groups[2].layers[0].point), [52.36, 4]);
  assert.match(h.elements["tracking-basis"].textContent, /Laatste update 08:00/);
  assert.match(h.elements["tracking-basis"].textContent, /nog 64,0 km/);
  assert.equal(new URL(h.context.location.href).searchParams.has("g"), false);
});

test("the combined supporter map remains usable when own GPS permission is denied", () => {
  const h = supporterAppHarness([], "https://example.test/supporter.html", "Geweigerd");
  assert.equal(h.groups[1].layers.length, 1, "estimated team position is still visible");
  assert.match(h.elements.status.textContent, /Locatie niet beschikbaar: Geweigerd/);
});

test("facility passage times use the same observed pace as the team marker", () => {
  const h = supporterAppHarness([
    { id: "first", name: "Eerste", meters: 24000, observedAt: "2026-12-12T05:30:00Z" },
    { id: "second", name: "Laatste", meters: 32000, observedAt: "2026-12-12T06:30:00Z" }
  ]);
  assert.match(h.elements.list.textContent, /team ± 08:37/);
});

test("the supporter map renders half-hour labels until the finish and replaces them on a time change", () => {
  const h = supporterAppHarness(receivedLocations);
  assert.equal(h.groups[3].layers.length, 12);
  assert.equal(h.groups[3].layers[0].options.title, "~09:00 (geschat)");
  assert.equal(h.groups[3].layers.at(-1).options.title, "Finish ~14:30 (geschat)");
  assert.deepEqual(Array.from(h.groups[3].layers[0].point), [52.45, 4]);
  h.events["wcc-time-change"][0]();
  assert.equal(h.groups[3].layers.length, 12, "refreshing does not duplicate the time labels");
});

test("changing supporter options updates the forecast without an extra map-updated notice", () => {
  const h = supporterAppHarness(receivedLocations);
  h.elements["expected-place"].value = "30";
  h.elements["location-options-form"].onsubmit({ preventDefault() {} });
  assert.match(h.elements["team-prediction"].textContent, /Geschat over 30 min · km 45,0/);
  assert.equal(h.elements.status.textContent, "");
});

const start = new Date("2026-12-12T03:30:00Z");
const tracked = sup.trackMetrics([
  { id: "first", name: "Scheveningen", meters: 20000, observedAt: "2026-12-12T06:30:00+01:00" },
  { id: "second", name: "Kijkduin", meters: 50000, observedAt: "2026-12-12T09:30:00+01:00" },
  { id: "third", name: "Katwijk", meters: 80000, observedAt: "2026-12-12T11:30:00+01:00" }
], start, 100000);
assert.equal(tracked[0].averageSpeed, 10);
assert.equal(tracked[1].segmentSpeed, 10);
assert.equal(tracked[2].segmentSpeed, 15);
assert.equal(tracked[2].priorAverageSpeed, 10);
assert.equal(tracked[2].finishAt.toISOString(), "2026-12-12T12:15:00.000Z");
assert.throws(() => sup.trackMetrics([
  { id: "late", name: "B", meters: 50000, observedAt: "2026-12-12T08:30:00Z" },
  { id: "early", name: "A", meters: 40000, observedAt: "2026-12-12T09:30:00Z" }
], start, 100000), /teruglopen/);
assert.throws(() => sup.trackMetrics([
  { id: "same", name: "A", meters: 10000, observedAt: "2026-12-12T04:30:00+01:00" }
], start, 100000), /na de start/);
async function parkingRefresh(responseData) {
  const previous = { fetched: "2026-11-29", items: data.items };
  const writes = [], warnings = [], requests = [];
  const source = fs.readFileSync(path.join(__dirname, "fetch-supporter-data.cjs"), "utf8");
  const context = {
    __dirname, SupporterCore: sup, AbortSignal,
    require(name) {
      if (name === "node:path") return path;
      if (name === "node:fs") return {
        readFileSync(file) {
          return file.endsWith("supporter-data.json") ? JSON.stringify(previous) :
            '<script id="embedded-route">' + JSON.stringify({ points: [[52, 4], [52.01, 4.01]] }) + '</script>';
        },
        writeFileSync(file, value) { writes.push(JSON.parse(value)); }
      };
      if (name === "./supporter-core.js") return {};
      throw new Error("Onverwachte testdependency: " + name);
    },
    process: { argv: ["node", "fetch-supporter-data.cjs", "--parking-only"], exit(code) { throw new Error("exit " + code); } },
    console: { log() {}, warn(message) { warnings.push(message); }, error() {} },
    setTimeout(fn) { fn(); },
    async fetch(url, options) { requests.push({ url, query: decodeURIComponent(options.body) }); return { ok: true, async json() { return responseData; } }; }
  };
  return { previous, writes, warnings, requests, completed: runInNewContext(source, context) };
}

test("parking-only refresh replaces car parks, preserves other facilities and retains motor-access metadata", async () => {
  const run = await parkingRefresh({ elements: [
    { type: "node", id: 1, lat: 52, lon: 4, tags: { amenity: "parking", motor_vehicle: "no" } },
    { type: "way", id: 2, center: { lat: 52.01, lon: 4.01 },
      tags: { amenity: "parking", name: "Autoparkeren", access: "no", motorcar: "yes", "capacity:motorcar": "5" } }
  ] });
  await run.completed;
  const result = run.writes[0], carParks = result.items.filter(item => item.k === "P");
  assert.deepEqual(result.items.filter(item => item.k !== "P"), run.previous.items.filter(item => item.k !== "P"));
  assert.equal(result.fetched, run.previous.fetched);
  assert.equal(carParks.length, 1);
  assert.equal(carParks[0].n, "Autoparkeren");
  assert.equal(carParks[0].motorcar, "yes");
  assert.equal(carParks[0].capacityCars, 5);
  assert.ok(run.requests[0].query.includes('["amenity"="parking"]'));
});

test("Overpass timeout remarks never replace existing facilities with partial or empty data", async () => {
  const run = await parkingRefresh({ elements: [], remark: "runtime error: Query timed out" });
  await assert.rejects(run.completed, /exit 1/);
  assert.equal(run.writes.length, 0);
  assert.equal(run.requests.length, 4);
  assert.equal(run.warnings.length, 4);
});
console.log("supporter core checks passed");
