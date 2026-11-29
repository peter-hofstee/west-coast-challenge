const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const html = readFileSync(join(__dirname, "index.html"), "utf8");
const context = {};
runInNewContext(html.match(/<script id="route-core">([\s\S]*?)<\/script>/)[1], context);
const core = context.RoutePlanner;
const route = core.prepare({ points: [[0, 0], [0, 0.2]] });

test("5 km switches measure distance along route and omit finish", () => {
  const plan = core.switches(route, 5000);
  assert.equal(plan.length, 3);
  assert.deepEqual(Array.from(plan, s => s.meters), [5000, 10000, 15000]);
  const exact = { ...route, total: 20000 };
  assert.equal(core.switches(exact, 5000).length, 3);
  assert.equal(core.switches({ ...route, total: 4999 }, 5000).length, 0);
});

test("interpolation and projection preserve route kilometer", () => {
  const point = core.pointAt(route, 5000);
  assert.ok(Math.abs(core.distance(route.points[0], point) - 5000) < 0.01);
  const projected = core.project(route, [0.001, point[1]]);
  assert.ok(Math.abs(projected.meters - 5000) < 0.01);
  assert.ok(projected.gap > 110 && projected.gap < 112);
});

test("GPS projection accepts nearby fixes and rejects inaccurate or off-route fixes", () => {
  const nearby = core.projectGps(route, [0.0005, 0.1], 10);
  assert.ok(Math.abs(nearby.meters - 11119.5) < 1);
  assert.ok(nearby.gap < 60);
  assert.throws(() => core.projectGps(route, [0.01, 0.1], 10), /van de GPX-route/);
  for (const accuracy of [-1, NaN, Infinity]) {
    assert.throws(() => core.projectGps(route, [0, 0.1], accuracy), /GPS-nauwkeurigheid/);
  }
});

test("chosen switch shifts later targets and leg distances", () => {
  const plan = core.switches(route, 5000, { 1: { meters: 4800, name: "Test" } });
  assert.deepEqual(Array.from(plan, s => s.meters), [4800, 9800, 14800]);
  assert.deepEqual(Array.from(plan, s => s.leg), [4800, 5000, 5000]);
});

test("invalid routes, intervals and non-monotonic switches are rejected", () => {
  for (const points of [[], [[0, 0]], [[0, 0], [NaN, 1]], [[91, 0], [0, 1]], [[0, 0], [0, 0]]]) {
    assert.throws(() => core.prepare({ points }));
  }
  for (const interval of [0, NaN, 3999, 11001]) assert.throws(() => core.switches(route, interval));
  assert.throws(() => core.switches({ ...route, total: 3999 }, 5000));
  assert.throws(() => core.switches(route, 5000, { 2: { meters: 4000 } }));
});

test("duplicate vertices do not break interpolation", () => {
  const repeated = core.prepare({ points: [[0, 0], [0, 0], [0, 0.1], [0, 0.1], [0, 0.2]] });
  assert.ok(core.pointAt(repeated, 5000).every(Number.isFinite));
  assert.ok(Math.abs(core.project(repeated, core.pointAt(repeated, 5000)).meters - 5000) < 0.01);
});

test("embedded Garmin route is complete and produces regular switches", () => {
  const embedded = JSON.parse(html.match(/<script id="embedded-route" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  const actual = core.prepare(embedded);
  assert.equal(actual.points.length, 3869);
  assert.ok(actual.total > 120000 && actual.total < 150000);
  const plan = core.switches(actual, 5000);
  assert.equal(plan.length, Math.ceil(actual.total / 5000) - 1);
  assert.ok(plan.every(s => Math.abs(s.leg - 5000) < 0.001));
});

test("every leg including the finish stays within 4-11 km at all supported intervals", () => {
  for (let total = 4000; total <= 150000; total += 250) {
    for (let interval = 4000; interval <= 11000; interval += 500) {
      const plan = core.switches({ ...route, total }, interval);
      const legs = [...Array.from(plan, s => s.leg), total - (plan.at(-1)?.meters || 0)];
      assert.ok(legs.every(leg => leg >= 4000 && leg <= 11000), `total=${total}, interval=${interval}, legs=${legs}`);
      assert.equal(legs.reduce((sum, leg) => sum + leg, 0), total);
    }
  }
  assert.deepEqual(Array.from(core.switches({ ...route, total: 12000 }, 11000), s => s.leg), [8000]);
});

test("chosen switches enforce minimum, maximum and enough distance for the finish", () => {
  for (const meters of [3999, 11001, NaN]) {
    assert.throws(() => core.switches(route, 5000, { 1: { meters } }), /4 en 11/);
  }
  for (const meters of [4000, 11000]) {
    const plan = core.switches(route, 5000, { 1: { meters } });
    assert.equal(plan[0].leg, meters);
    assert.ok(route.total - plan.at(-1).meters >= 4000);
  }
  assert.throws(() => core.validateSwitch({ ...route, total: 12999 }, 5000, 9000), /finish/);
});

test("position reports next switch, current leg and finish, including exact switch boundaries", () => {
  const plan = core.switches(route, 5000);
  const before = core.progress(route, plan, 4800);
  assert.equal(before.next.index, 1);
  assert.equal(before.remaining, 200);
  assert.equal(before.legCovered, 4800);
  const atSwitch = core.progress(route, plan, 5000);
  assert.equal(atSwitch.next.index, 2);
  assert.equal(atSwitch.legCovered, 0);
  assert.equal(atSwitch.remaining, 5000);
  const finalLeg = core.progress(route, plan, route.total - 200);
  assert.equal(finalLeg.next, null);
  assert.equal(finalLeg.remaining, 200);
  assert.equal(core.progress(route, plan, route.total).finished, true);
  for (const meters of [-1, NaN, route.total + 1]) assert.throws(() => core.progress(route, plan, meters));
});

test("position uses shifted switches rather than fixed 5 km boundaries", () => {
  const plan = core.switches(route, 5000, { 1: { meters: 4800 } });
  const state = core.progress(route, plan, 5100);
  assert.equal(state.next.index, 2);
  assert.equal(state.legCovered, 300);
  assert.equal(state.remaining, 4700);
});

test("race estimates use Amsterdam local time and the selected average speed", () => {
  const winterStart = core.eventStart("2026-12-12", "04:30");
  const summerStart = core.eventStart("2026-07-12", "04:30");
  const localClock = date => new Intl.DateTimeFormat("nl-NL", {
    timeZone: "Europe/Amsterdam", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).format(date);
  assert.equal(localClock(winterStart), "04:30");
  assert.equal(winterStart.toISOString(), "2026-12-12T03:30:00.000Z");
  assert.equal(localClock(summerStart), "04:30");
  assert.equal(summerStart.toISOString(), "2026-07-12T02:30:00.000Z");
  assert.equal(localClock(core.arrivalTime(10000, winterStart, 10)), "05:30");
  assert.equal(localClock(core.arrivalTime(10000, winterStart, 5)), "06:30");
  for (const [date, time] of [["2026-02-30", "04:30"], ["2026-12-12", "25:00"], ["2026/12/12", "04:30"]]) {
    assert.throws(() => core.eventStart(date, time));
  }
  for (const speed of [0, 31, NaN]) assert.throws(() => core.arrivalTime(1000, winterStart, speed));
  assert.throws(() => core.arrivalTime(-1, winterStart, 10));
});

test("estimated route position follows event time and speed, bounded by start and finish", () => {
  const start = core.eventStart("2026-12-12", "04:30");
  const twoHoursLater = core.eventStart("2026-12-12", "06:30");
  const route = { total: 50000 };
  assert.equal(core.metersAtTime(route, start, start, 10), 0);
  assert.equal(core.metersAtTime(route, start, twoHoursLater, 10), 20000);
  assert.equal(core.metersAtTime(route, start, core.eventStart("2026-12-12", "04:00"), 10), 0);
  assert.equal(core.metersAtTime(route, start, core.eventStart("2026-12-12", "11:00"), 10), route.total);
  for (const speed of [0, 31, NaN]) assert.throws(() => core.metersAtTime(route, start, twoHoursLater, speed));
  assert.throws(() => core.metersAtTime(route, start, new Date(NaN), 10));
});

test("startup simulates the current Amsterdam clock on event day only before the event date", () => {
  const start = core.eventStart("2026-12-12", "04:30");
  const initial = core.initialPositionTime(start, new Date("2026-11-29T10:24:00Z"));
  assert.equal(initial.simulated, true);
  assert.equal(initial.value, "2026-12-12T11:24");
  assert.equal(core.metersAtTime({ total: 130000 }, start, initial.instant, 10), 69000);
  const early = core.initialPositionTime(start, new Date("2026-11-29T02:00:00Z"));
  assert.equal(core.metersAtTime({ total: 130000 }, start, early.instant, 10), 0);
  for (const timestamp of ["2026-12-12T02:00:00Z", "2026-12-12T10:24:00Z", "2026-12-13T10:24:00Z"]) {
    const actual = core.initialPositionTime(start, new Date(timestamp));
    assert.equal(actual.simulated, false);
    assert.equal(actual.instant.toISOString(), timestamp.replace("Z", ".000Z"));
  }
  const summer = core.initialPositionTime(start, new Date("2026-07-12T09:24:00Z"));
  assert.equal(summer.value, "2026-12-12T11:24");
  assert.throws(() => core.initialPositionTime(start, new Date(NaN)), /Ongeldig tijdstip/);
});

test("random simulation positions stay on the route and differ from the current point", () => {
  for (const current of [0, 69000, 130000]) {
    for (const random of [0, 0.5, 0.999999]) {
      const meters = core.randomPosition({ total: 130000 }, current, random);
      assert.ok(meters >= 0 && meters <= 130000);
      assert.ok(Math.abs(meters - current) >= 100);
    }
  }
  for (const random of [-0.1, 1, NaN]) {
    assert.throws(() => core.randomPosition(route, 0, random), /Controleer/);
  }
});

test("sunrise and sunset estimates distinguish dark start from daylight", () => {
  const start = [51.97704792022705, 4.126567840576172];
  const sun = core.solarTimes(start, "2026-12-12");
  const localMinutes = date => {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Europe/Amsterdam", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(date);
    const values = Object.fromEntries(parts.filter(part => part.type !== "literal").map(part => [part.type, Number(part.value)]));
    return values.hour * 60 + values.minute;
  };
  assert.ok(localMinutes(sun.sunrise) >= 520 && localMinutes(sun.sunrise) <= 525);
  assert.ok(localMinutes(sun.sunset) >= 990 && localMinutes(sun.sunset) <= 995);
  assert.equal(core.lightAt(start, core.eventStart("2026-12-12", "04:30")).dark, true);
  assert.equal(core.lightAt(start, core.eventStart("2026-12-12", "12:00")).dark, false);
  assert.equal(core.lightAt(start, core.eventStart("2026-12-12", "18:00")).dark, true);
  assert.throws(() => core.solarTimes(start, "2026-02-30"));
});

test("official Hoek van Holland tide references are estimated only within the event window", () => {
  const start = date => core.eventStart("2026-12-12", date);
  const before = core.tideAt("2026-12-12", start("04:30"));
  assert.equal(before.phase, "rond hoogwater");
  assert.equal(before.centimeters, 112);
  const high = core.tideAt("2026-12-12", start("04:32"));
  assert.equal(high.centimeters, 112);
  assert.equal(high.aboveMidpoint, true);
  const low = core.tideAt("2026-12-12", start("09:50"));
  assert.equal(low.centimeters, -61);
  assert.equal(low.aboveMidpoint, false);
  const secondHigh = core.tideAt("2026-12-12", start("16:48"));
  assert.equal(secondHigh.centimeters, 129);
  assert.equal(secondHigh.aboveMidpoint, true);
  assert.equal(core.tideAt("2026-12-12", start("08:00")).phase, "eb / dalend water");
  assert.equal(core.tideAt("2026-12-12", start("12:00")).phase, "vloed / stijgend water");
  assert.equal(core.tideAt("2026-12-11", start("09:50")), null);
  assert.equal(core.tideAt("2026-12-12", start("18:00")), null);
});

test("nearest place uses geographic distance, including duplicate place names", () => {
  const places = [
    { name: "Zandvoort", point: [51.88272, 5.94841] },
    { name: "Scheveningen", point: [52.10461, 4.27557] },
    { name: "Zandvoort", point: [52.37125, 4.53306] }
  ];
  const nearest = core.nearestPlace([52.37125, 4.52], places);
  assert.equal(nearest.name, "Zandvoort");
  assert.equal(nearest.point[0], 52.37125);
  assert.ok(nearest.meters > 800 && nearest.meters < 1000);
  assert.equal(core.nearestPlace(places[1].point, places).meters, 0);
  assert.throws(() => core.nearestPlace([52, 4], []));
  assert.throws(() => core.nearestPlace([NaN, 4], places));
});

test("embedded place data identifies the start and the nearest northern coastal town", () => {
  const places = JSON.parse(html.match(/<script id="embedded-places" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(core.nearestPlace([51.97704792022705, 4.126567840576172], places).name, "Hoek van Holland");
  assert.equal(core.nearestPlace([52.86167, 4.71667], places).name, "Groote Keeten");
});

test("meeting target is measured from the actual agreed departure, not planned switches", () => {
  assert.equal(core.nextTarget(route, 6300, 5000), 11300);
  const ride = { startMeters: 6300, meeting: { meters: 10300, accessPoint: [0.001, 0.09], name: "Opgang" } };
  assert.doesNotThrow(() => core.validateRide(route, ride));
  assert.throws(() => core.validateRide(route, { ...ride, meeting: { ...ride.meeting, meters: 10299 } }), /4 en 11/);
  assert.throws(() => core.validateRide(route, { ...ride, meeting: { ...ride.meeting, meters: 17301 } }), /4 en 11/);
});

test("meeting preserves a valid final leg and permits a meeting at the finish", () => {
  const short = { ...route, total: 12999 };
  const ride = { startMeters: 5000, meeting: { meters: 9000, accessPoint: [0, 0.1], name: "Opgang" } };
  assert.throws(() => core.validateRide(short, ride), /finish/);
  assert.doesNotThrow(() => core.validateRide(short, { ...ride, meeting: { ...ride.meeting, meters: short.total } }));
  assert.throws(() => core.validateRide(short, { startMeters: 10000, meeting: null }), /minstens 4/);
});

test("cyclist distance follows access coordinates while runner agreement remains along GPX", () => {
  const goal = core.pointAt(route, 10000);
  const ride = { startMeters: 5000, meeting: { meters: 10000, accessPoint: [0.005, goal[1]], name: "Opgang" } };
  const before = core.meetingDistances(route, ride, core.pointAt(route, 5000));
  const closer = core.meetingDistances(route, ride, [0.004, goal[1]]);
  assert.equal(before.runnerLeg, 5000);
  assert.equal(closer.runnerLeg, 5000);
  assert.ok(before.cyclistStraight > 5000);
  assert.ok(closer.cyclistStraight > 110 && closer.cyclistStraight < 112);
  assert.ok(before.accessToBeach > 550 && before.accessToBeach < 560);
  assert.equal(core.meetingDistances(route, ride, ride.meeting.accessPoint).cyclistStraight, 0);
});

test("initial 5 km points remain fixed when planned switches move or interval changes", () => {
  const initial = core.initialPoints(route);
  assert.deepEqual(Array.from(initial, p => p.meters), [5000, 10000, 15000, 20000]);
  const shifted = core.switches(route, 5000, { 1: { meters: 4800 } });
  assert.equal(shifted[0].meters, 4800);
  assert.equal(core.switches(route, 11000)[0].meters, 11000);
  assert.deepEqual(Array.from(core.initialPoints(route), p => p.meters), Array.from(initial, p => p.meters));
  assert.equal(core.initialPoints({ ...route, total: 5000 }).length, 1);
});

test("demo samples are within 100 m of an entrance and constrained to the active leg", () => {
  const access = { name: "Test entrance", point: [0.0005, core.pointAt(route, 5000)[1]] };
  for (const random of [0, 0.25, 0.5, 0.999999]) {
    const sample = core.sampleAccessPosition(route, [access], 4995, 5005, random);
    assert.ok(sample.meters >= 4995 && sample.meters <= 5005);
    assert.ok(core.distance(core.pointAt(route, sample.meters), access.point) <= 100);
  }
  assert.throws(() => core.sampleAccessPosition(route, [access], 10000, 15000, 0.5), /Geen demo-opgang/);
  assert.throws(() => core.sampleAccessPosition(route, [{ ...access, point: [1, 1] }], 0, route.total, 0.5), /Geen demo-opgang/);
});

test("embedded beach stair supports offline demo positions near the real Garmin route", () => {
  const embedded = JSON.parse(html.match(/<script id="embedded-route" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  const accesses = JSON.parse(html.match(/<script id="embedded-accesses" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  const actual = core.prepare(embedded);
  for (const random of [0, 0.5, 0.999999]) {
    const sample = core.sampleAccessPosition(actual, accesses, 0, actual.total - 4000, random);
    assert.ok(core.distance(core.pointAt(actual, sample.meters), sample.access.point) <= 100);
    assert.ok(sample.meters >= 0 && sample.meters <= actual.total - 4000);
  }
  assert.ok(accesses.length > 50);
});
