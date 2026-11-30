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
const all = new Set(["P", "H", "T"]);
assert.equal(sup.select(items, parts[0], all, false).length, 2);
assert.equal(sup.select(items, parts[0], new Set(["A"]), true).length, 1, "strandopgangen blijven zichtbaar met openingstijdenfilter");
assert.equal(sup.select(items, parts[1], new Set(["P"]), false).length, 0);
assert.equal(sup.select(items, parts[1], all, true).length, 1, "alleen met openingstijden");
const upcomingItems = [46700, 48300, 48800, 50000].map(meters => ({
  k: "P", projection: { meters }
}));
assert.deepEqual(sup.select(upcomingItems, { from: 45000, to: 50000 }, new Set(["P"]), false, 48300)
  .map(item => item.projection.meters), [48300, 48800],
  "alleen plekken op of na de gekozen loperspositie, binnen het routedeel");
assert.deepEqual(sup.select(upcomingItems, { from: 45000, to: 50000 }, new Set(["P"]), false, 49000), [],
  "voorbijgelopen plekken verdwijnen wanneer de lopers verder zijn");
assert.deepEqual(sup.select(upcomingItems, { from: 45000, to: 50000 }, new Set(["P"]), false, 51000), [],
  "een handmatig gekozen routedeel achter de lopers toont geen voorbijgelopen plekken");
assert.throws(() => sup.select(upcomingItems, parts[0], new Set(["P"]), false, NaN), /loperspositie/);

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
