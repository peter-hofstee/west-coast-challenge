const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const html = readFileSync(join(__dirname, "strandknelpunten.html"), "utf8");
const context = {};
for (const id of ["route-core", "beach-core"]) {
  runInNewContext(html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`))[1], context);
}
const core = context.RoutePlanner, beach = context.BeachPlanner;
const route = core.prepare({ points: [[0, 0], [0, 0.2]] });
const access = (meters, name) => ({ name, point: core.pointAt(route, meters) });

test("upcoming accesses include exactly 10 km ahead, but not passed, off-route or farther points", () => {
  const from = 2000;
  const candidate = (meters, gap = 0) => ({ ...access(meters, String(meters)), projection: { meters, gap } });
  const points = [candidate(1000), candidate(from), candidate(2500), candidate(12000),
    candidate(12000.1), candidate(14000), candidate(6000, 151), { ...candidate(7000, 1000), beachConnection: true }];
  assert.deepEqual(Array.from(beach.upcomingAccesses(route, points, from), point => point.projection.meters), [2500, 7000, 12000]);
  const finish = candidate(route.total);
  assert.equal(beach.upcomingAccesses(route, [finish], route.total - 1000)[0].name, finish.name);
  assert.equal(beach.upcomingAccesses(route, points, route.total).length, 0);
  const duplicates = [candidate(3000), { ...candidate(3030), point: core.pointAt(route, 3100) },
    { ...candidate(3040), point: core.pointAt(route, 3000), confirmed: true }];
  assert.deepEqual(Array.from(beach.upcomingAccesses(route, duplicates, from), point => point.projection.meters), [3030]);
  assert.throws(() => beach.upcomingAccesses(route, points, NaN), /Ongeldige positie/);
});

test("upcoming accesses keep one per 300 route meters, including exactly 300 m and chains of nearby accesses", () => {
  for (const [positions, expected] of [
    [[1000, 1299], [1000]],
    [[1300, 1000], [1000, 1300]],
    [[1600, 1200, 1000, 1400], [1000, 1400]]
  ]) {
    const points = positions.map(meters => ({ ...access(meters, String(meters)), projection: { meters, gap: 0 } }));
    const selected = beach.upcomingAccesses(route, points, 0);
    assert.deepEqual(Array.from(selected, point => point.projection.meters), expected);
    assert.ok(selected.every((point, index) => !index || point.projection.meters - selected[index - 1].projection.meters >= 300));
  }
});

test("beach indication distinguishes good gaps, terrain, passages and finish from access availability", () => {
  const sections = [{ from: 5000, to: 10000, kind: "fixed" },
    { from: 12000, to: 13000, kind: "passage", boat: true },
    { from: 16000, to: 18000, kind: "conditional" },
    { from: 20000, to: 25000, kind: "passage", finish: true }];
  const windows = [{ from: 1000, to: 2000 }];
  for (const [meters, color] of [[0, "green"], [1000, "orange"], [2000, "green"], [5000, "red"],
    [9999, "red"], [10000, "green"], [12000, "blue"], [16000, "orange"], [20000, "blue"], [25000, "blue"]]) {
    assert.equal(beach.conditionAtPosition(sections, windows, meters).color, color);
  }
  assert.equal(beach.conditionAtPosition(sections, [], 3000).color, "unknown");
  assert.equal(beach.conditionAtPosition(sections, [], 5000).color, "red");
  assert.throws(() => beach.conditionAtPosition(sections, windows, NaN), /Ongeldige positie/);
});

test("access highlights show a nearby point and the valid meeting closest to 5 km without inventing one", () => {
  const point = (meters, bicycle) => ({ name:String(meters), projection:{meters,gap:0}, bicycle });
  const points = [point(500),point(3900),point(4900,"no"),point(5200),point(6500)];
  const highlights = beach.accessHighlights({total:20000},points,0);
  assert.equal(highlights.nearby,points[0]);
  assert.equal(highlights.suggested,points[3]);
  assert.equal(beach.accessHighlights({total:20000},[points[0]],0).suggested,null);
  assert.equal(beach.accessHighlights({total:8000},[point(5000)],0).suggested,null);
  const finish = point(8000);
  assert.equal(beach.accessHighlights({total:8000},[finish],0).suggested,finish);
  assert.equal(beach.accessHighlights({total:20000},[points[3]],0).nearby,points[3]);
  assert.equal(beach.accessHighlights({total:20000},[],0).nearby,null);
});

test("time position selects the current hazard, otherwise the next, including boundaries and finish", () => {
  const sections = [{ from: 5000, to: 10000 }, { from: 15000, to: 16000 }, { from: 20000, to: 25000 }];
  for (const [meters, expected] of [[0, 0], [5000, 0], [9999, 0], [10000, 1], [12000, 1],
    [15000, 1], [16000, 2], [20000, 2], [25000, 2]]) {
    assert.equal(beach.sectionAtPosition(sections, meters), expected);
  }
  assert.throws(() => beach.sectionAtPosition(sections, NaN), /Ongeldige positie/);
  assert.throws(() => beach.sectionAtPosition(sections, 25001), /Ongeldige positie/);
});

test("beach startup uses the same clock simulation as the planner", () => {
  const start = core.eventStart("2026-12-12", "04:30");
  const initial = core.initialPositionTime(start, new Date("2026-11-29T10:24:00Z"));
  const meters = core.metersAtTime({ total: 130000 }, start, initial.instant, 10);
  assert.equal(initial.simulated, true);
  assert.equal(meters, 69000);
  assert.equal(beach.sectionAtPosition([{ from: 5000, to: 10000 }, { from: 68000, to: 70000 },
    { from: 95000, to: 130000 }], meters), 1);
});

test("high-water advice projects exactly one hour after each published event onto the route", () => {
  const schedule = { start: core.eventStart("2026-12-12", "04:30"), speed: 10 };
  const windows = beach.highWaterWindows({ total: 140000 }, schedule, "2026-12-12");
  assert.equal(windows.length, 2);
  assert.equal(windows[0].until - windows[0].high, 3600000);
  assert.ok(Math.abs(windows[0].from - 1000 / 3) < 0.001);
  assert.ok(Math.abs(windows[0].to - 31000 / 3) < 0.001);
  assert.equal(windows[1].from, 123000);
  assert.equal(windows[1].to, 133000);
  const slower = beach.highWaterWindows({ total: 140000 }, { ...schedule, speed: 5 }, "2026-12-12");
  assert.equal(slower[1].from, 61500);
  assert.equal(slower[1].to, 66500);
});

test("high-water windows clip at start and finish without inventing a route interval", () => {
  const schedule = { start: core.eventStart("2026-12-12", "05:00"), speed: 10 };
  const windows = beach.highWaterWindows({ total: 5000 }, schedule, "2026-12-12");
  assert.equal(windows[0].from, 0);
  assert.equal(windows[0].to, 5000);
  assert.equal(windows[1].from, null);
  assert.equal(windows[1].to, null);
  const afterHour = beach.highWaterWindows({ total: 5000 }, {
    ...schedule, start: core.eventStart("2026-12-12", "05:32")
  }, "2026-12-12");
  assert.equal(afterHour[0].from, null);
  assert.equal(afterHour[0].to, null);
});

test("unsupported tide dates have no invented high-water advice", () => {
  const schedule = { start: core.eventStart("2026-12-13", "04:30"), speed: 10 };
  assert.equal(beach.highWaterWindows(route, schedule, "2026-12-13").length, 0);
  assert.throws(() => beach.highWaterWindows({ total: NaN }, schedule, "2026-12-12"), /Ongeldige route/);
});

test("a section shows only high water relevant to its planned passage", () => {
  const schedule = { start: core.eventStart("2026-12-12", "04:30"), speed: 10 };
  const windows = beach.highWaterWindows({ total: 140000 }, schedule, "2026-12-12");
  const zandmotor = beach.highWaterForSection(windows, { from: 5000, to: 10000 });
  assert.equal(zandmotor.length, 1);
  assert.equal(zandmotor[0].high.toISOString(), "2026-12-12T03:32:00.000Z");
  assert.equal(beach.highWaterForSection(windows, { from: windows[0].to, to: 20000 }).length, 0);
  for (const flag of ["finish", "boat"]) {
    assert.equal(beach.highWaterForSection(windows, { from: 123000, to: 133000, [flag]: true }).length, 0);
  }
  const slower = beach.highWaterWindows({ total: 140000 }, { ...schedule, speed: 5 }, "2026-12-12");
  const evening = beach.highWaterForSection(slower, { from: 60000, to: 67000 });
  assert.equal(evening.length, 1);
  assert.equal(evening[0].high.toISOString(), "2026-12-12T15:48:00.000Z");
});

test("access candidates stay on the correct side of the buffer and within 3 km", () => {
  const accesses = [access(4900, "Too late"), access(4300, "Exit"), access(10500, "Entry")];
  assert.equal(beach.candidate(route, accesses, 4500, "exit").name, "Exit");
  assert.equal(beach.candidate(route, accesses, 10400, "entry").name, "Entry");
  assert.equal(beach.candidate(route, accesses, 16000, "entry"), null);
  assert.equal(beach.candidate(route, [{ point: [0.01, 0.1] }], 12000, "exit"), null);
});

test("manual exit must precede the hazard and reentry must follow it", () => {
  const section = { from: 5000, to: 10000 };
  assert.ok(beach.validateEndpoint(route, section, "exit", core.pointAt(route, 4500)).meters < 5000);
  assert.ok(beach.validateEndpoint(route, section, "entry", core.pointAt(route, 10500)).meters > 10000);
  assert.throws(() => beach.validateEndpoint(route, section, "exit", core.pointAt(route, 6000)), /voor/);
  assert.throws(() => beach.validateEndpoint(route, section, "entry", core.pointAt(route, 9000)), /na/);
  assert.throws(() => beach.validateEndpoint(route, section, "exit", [0.02, 0]), /GPX-route/);
});

test("intermediate accesses exclude endpoints, outside points and off-route stairs", () => {
  const section = { from: 5000, to: 10000 };
  const result = beach.accessesBetween(route, [
    access(5000, "Boundary A"), access(7000, "Within"), access(10000, "Boundary B"),
    access(11000, "After"), { point: [0.01, 0.06], name: "Off route" }
  ], section);
  assert.deepEqual(Array.from(result, point => point.name), ["Within"]);
  assert.equal(result[0].confirmed, undefined);
  assert.equal(beach.accessesBetween(route, [], section).length, 0);
});

test("nearby stair vertices count once and a user-confirmed access takes precedence", () => {
  const section = { from: 5000, to: 10000 };
  const result = beach.accessesBetween(route, [
    access(7000, "Stair vertex"), access(7020, "Other vertex"),
    { ...access(7010, "Confirmed entrance"), confirmed: true }, access(8000, "Other entrance")
  ], section);
  assert.equal(result.length, 2);
  assert.equal(result[0].name, "Confirmed entrance");
  assert.equal(result[0].confirmed, true);
  assert.equal(result[1].name, "Other entrance");
});

test("a mapped beach connection can be inland from the GPX waterline", () => {
  const section = { from: 5000, to: 10000 };
  const point = [0.005, core.pointAt(route, 7000)[1]];
  const mapped = { name: "Beach road", point, beachConnection: true };
  assert.equal(beach.accessesBetween(route, [mapped], section).length, 1);
  assert.equal(beach.accessesBetween(route, [{ ...mapped, beachConnection: false }], section).length, 0);
  assert.ok(beach.validateEndpoint(route, section, "exit", [0.005, 0.02]).gap > 500);
});

test("mapped cycle access replaces a duplicate generic stair without increasing the count", () => {
  const section = { from: 5000, to: 10000 };
  const points = [
    access(7000, "Generic stair"),
    { ...access(7010, "Cycle connection"), beachConnection: true, bicycle: "yes" }
  ];
  const result = beach.accessesBetween(route, points, section);
  assert.equal(result.length, 1);
  assert.equal(result[0].name, "Cycle connection");
  assert.equal(result[0].bicycle, "yes");
});

test("beach connections locate road entries rather than count every path or vertex", () => {
  const beaches = [{ outer: [[0,0], [0,.02], [.02,.02], [.02,0], [0,0]] }];
  const entries = beach.beachConnections([[.01,.03],[.01,.015],[.01,.005]], beaches);
  assert.equal(entries.length, 1);
  assert.ok(Math.abs(entries[0][1] - .02) < 1e-7);
  assert.equal(beach.beachConnections([[.005,.005],[.01,.01]], beaches).length, 0);
  assert.equal(beach.beachConnections([[.01,.03],[.015,.03]], beaches).length, 0);
});

test("map context includes the nearest access before and after but not every distant access", () => {
  const section = { from: 5000, to: 10000 };
  const points = [
    access(1000, "Too far before"), access(3500, "Earlier"), access(4800, "Just before"),
    { ...access(7000, "Walking access"), confirmed: true, cycling: false },
    access(10200, "Just after"), access(12000, "Later"), access(14000, "Too far after")
  ];
  const context = beach.accessesAround(route, points, section);
  assert.deepEqual(Array.from(context, a => a.name), ["Just before", "Walking access", "Just after"]);
  const inside = beach.accessesBetween(route, points, section);
  assert.equal(inside.length, 1);
  assert.equal(inside[0].cycling, false);
  assert.equal(beach.accessRisk(section, context).color, "orange");
  assert.equal(beach.accessRisk(section, context).count, 1);
});

test("Strandslag 11 is a mapped walking candidate just before the harbor, despite bicycle=no", () => {
  const data = JSON.parse(html.match(/<script id="embedded-route"[^>]*>([\s\S]*?)<\/script>/)[1]);
  const actual = core.prepare(data);
  const walking = JSON.parse(html.match(/<script id="embedded-walking-accesses"[^>]*>([\s\S]*?)<\/script>/)[1]);
  const section = { from: core.project(actual, [52.092, 4.254]).meters, to: core.project(actual, [52.107, 4.27]).meters };
  const points = beach.accessesAround(actual, walking, section);
  assert.equal(points.length, 1);
  assert.equal(points[0].name, "Strandslag 11");
  assert.equal(points[0].bicycle, "no");
  const distanceBefore = section.from - points[0].projection.meters;
  assert.ok(distanceBefore > 50 && distanceBefore < 150);
  const walkingSection = { from: section.from - 200, to: section.from };
  assert.equal(beach.accessesBetween(actual, walking, walkingSection).length, 1);
});

test("Zandmotor includes road connections such as Verlengde Strandweg, not only stairs", () => {
  const data = JSON.parse(html.match(/<script id="embedded-route"[^>]*>([\s\S]*?)<\/script>/)[1]);
  const actual = core.prepare(data);
  const coastal = JSON.parse(html.match(/<script id="embedded-coastal-accesses"[^>]*>([\s\S]*?)<\/script>/)[1]);
  const points = beach.accessesBetween(actual, coastal, { from: 5000, to: 10000 });
  const road = points.find(point => point.name === "Verlengde Strandweg");
  assert.ok(road);
  assert.equal(road.highway, "unclassified");
  assert.equal(road.beachConnection, true);
  assert.equal(road.bicycle, "unknown");
  assert.ok(road.sources.includes("https://www.openstreetmap.org/way/1522690873"));
  assert.ok(road.projection.meters > 6500 && road.projection.meters < 6600);
  assert.ok(points.some(point => point.name === "Slag Vlugtenburg" && point.bicycle === "yes"));
  assert.ok(points.some(point => point.name === "Strandweg"));
});

test("hazard length, early exit, later reentry and team duration use separate distances", () => {
  const result = beach.metrics(
    { from: 5000, to: 10000 },
    { projection: { meters: 4500 } },
    { projection: { meters: 11000 } },
    10
  );
  assert.equal(result.length, 5000);
  assert.equal(result.span, 6500);
  assert.equal(result.earlier, 500);
  assert.equal(result.later, 1000);
  assert.equal(result.minutes, 39);
});

test("access signal distinguishes zero, one and multiple candidates within five kilometres", () => {
  const section = { from: 5000, to: 10000 };
  const points = meters => meters.map(m => ({ projection: { meters: m } }));
  assert.equal(beach.accessRisk(section, []).color, "red");
  assert.equal(beach.accessRisk(section, points([7500])).color, "orange");
  assert.equal(beach.accessRisk(section, points([6500, 8500])).color, "green");
  const short = beach.accessRisk({ from: 0, to: 2000 }, points([1000]));
  assert.equal(short.color, "orange");
  assert.equal(short.to - short.from, 2000);
});

test("a long section is rated by its least served five-kilometre window, not total count", () => {
  const section = { from: 0, to: 15000 };
  const points = meters => meters.map(m => ({ projection: { meters: m } }));
  const clustered = beach.accessRisk(section, points([1000, 2000, 3000, 4000, 5000, 6000]));
  assert.equal(clustered.color, "red");
  assert.equal(clustered.count, 0);
  assert.equal(clustered.to - clustered.from, 5000);
  const sparse = beach.accessRisk(section, points([1000, 5500, 10000, 14000]));
  assert.equal(sparse.color, "orange");
  const distributed = beach.accessRisk(section, points([1000, 3000, 5500, 7500, 10000, 12000, 14000]));
  assert.equal(distributed.color, "green");
});

test("single-target navigation never invents a bicycle crossing for a boat passage", () => {
  const bike = new URL(beach.navigationUrl([52.1, 4.2], false));
  assert.equal(bike.searchParams.get("destination"), "52.1,4.2");
  assert.equal(bike.searchParams.get("travelmode"), "bicycling");
  assert.equal(bike.searchParams.has("waypoints"), false);
  assert.equal(bike.searchParams.has("origin"), false);
  const boat = new URL(beach.navigationUrl([52.46, 4.56], true));
  assert.equal(boat.pathname, "/maps/search/");
  assert.equal(boat.searchParams.has("travelmode"), false);
  const walking = new URL(beach.navigationUrl([52.1, 4.2], false, "walking"));
  assert.equal(walking.searchParams.get("travelmode"), "walking");
  const driving = new URL(beach.navigationUrl([52.1, 4.2], false, "driving"));
  assert.equal(driving.searchParams.get("travelmode"), "driving");
  assert.throws(() => beach.navigationUrl([52.1, 4.2], false, "invalid"), /navigatiemodus/);
});

test("planning inputs reject invalid values rather than showing plausible times", () => {
  const values = { date: "2026-12-12", time: "04:30", speed: 10, margin: 500, bikeSpeed: 15 };
  assert.equal(beach.settings(values).start.toISOString(), "2026-12-12T03:30:00.000Z");
  for (const [key, value] of [["speed", 0], ["margin", -1], ["margin", 3001], ["bikeSpeed", 0], ["date", "2026-02-30"]]) {
    assert.throws(() => beach.settings({ ...values, [key]: value }));
  }
});
