const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const source = readFileSync(join(__dirname, "wcc-shell.js"), "utf8");

function harness(values = {}, href = "file:///C:/wcc/strandknelpunten.html", now = Date.now()) {
  const storage = new Map(Object.entries(values)), timers = [], notices = [];
  const intervals = [], created = [], dispatched = [], windowEvents = {}, documentEvents = {}, mapControls = [];
  const node = (tagName = "DIV") => ({
    tagName, inert: false, open: false, hidden: false, dataset: {}, textContent: "",
    attributes: {}, handlers: {}, classList: { values: {}, toggle(key, value) { this.values[key] = value; }, add() {} }, setAttribute(key, value) { this.attributes[key] = value; }, append() {}, prepend() {}, after() {}, focus() {},
    addEventListener(type, handler) { this.handlers[type] = handler; }, showModal() { this.open = true; }, close() { this.open = false; },
    querySelector() { return this.child ??= node(); }
  });
  const header = node("HEADER"), main = node("MAIN"), menu = node("DIALOG"), screen = node(), countdown = node();
  const control = () => ({ addTo(map) { this.container = this.onAdd(map); mapControls.push(this); return this; } });
  const videoEvents = {};
  const video = {
    ...node("VIDEO"), plays: 0,
    querySelectorAll: () => ["first", "second", "third", "fourth"].map(src => ({ src })),
    addEventListener(event, handler) { videoEvents[event] = handler; },
    play() { this.plays++; return Promise.resolve(); }
  };
  const title = node(), toggle = node(), shareButton = node("BUTTON");
  const homeSpeed = node("INPUT"), homeSpeedValue = node("OUTPUT"), homeFinish = node("P");
  const homeTimeSection = node("SECTION"), homeTime = { ...node("INPUT"), closest: () => homeTimeSection }, homeTimeValue = node("OUTPUT"), homeTimeNow = node("BUTTON");
  const session = new Map();
  const choices = [
    { id: "wisselplanner", role: "deelnemer" },
    { id: "strandadvies", role: "deelnemer" },
    { id: "supporter", role: "supporter" }
  ].map(({ id, role }) => ({ ...node(), dataset: { wccChoice: id, wccOnly: role } }));
  const roles = ["deelnemer", "supporter"].map(role => ({ ...node(), dataset: { wccRole: role } }));
  const elements = { "startup-screen": screen, "menu": menu, "toggle": toggle, "startup-countdown": countdown, "wcc-home-speed": homeSpeed, "wcc-home-speed-value": homeSpeedValue, "wcc-home-finish": homeFinish, "wcc-home-time": homeTime, "wcc-home-time-value": homeTimeValue, "wcc-home-time-now": homeTimeNow, "wcc-about": node("DIALOG"), "wcc-about-open": node("BUTTON") };
  menu.querySelector = () => node();
  const context = {
    open() { assert.fail("Sharing must stay in the current tab"); },
    URL, URLSearchParams, Event, HTMLDialogElement: class {}, CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } },
    navigator: { userAgent: "Test browser", platform: "", maxTouchPoints: 0 },
    matchMedia: () => ({ matches: false }),
    addEventListener(type, handler) { windowEvents[type] = handler; },
    Date: class extends Date { static now() { return now; } },
    location: { href, assign(url) { this.assigned = url; } },
    history: { state: null, replaceState(state, unused, url) { context.location.href = url; } },
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) },
    sessionStorage: { getItem: key => session.get(key) ?? null, setItem: (key, value) => session.set(key, value), removeItem: key => session.delete(key) },
    setTimeout(fn, delay) { const timer = { fn, delay, active: true }; timers.push(timer); return timer; },
    clearTimeout(timer) { if (timer) timer.active = false; },
    setInterval(fn, delay) { const timer = { fn, delay, active: true }; intervals.push(timer); return timer; },
    clearInterval(timer) { if (timer) timer.active = false; },
    document: {
      addEventListener(type, handler) { documentEvents[type] = handler; },
      dispatchEvent(event) { dispatched.push(event); },
      body: { children: [header, main, menu, screen], classList: { toggle() {} }, append() {} },
      documentElement: { dataset: {} },
      createElement(tag) { const element = node(tag.toUpperCase()); created.push(element); return element; },
      createElementNS: () => node(),
      getElementById: id => elements[id] ?? created.find(element => element.id === id),
      querySelector(selector) {
        if (selector === ".startup-video") return video;
        if (selector === "header") return header;
        return selector === "header h1" ? title : choices.find(button => selector.includes('"' + button.dataset.wccChoice + '"'));
      },
      querySelectorAll(selector) {
        if (selector === "[data-wcc-share-location]") return [shareButton];
        if (selector === "[data-wcc-choice]") return choices;
        if (selector === "[data-wcc-only]") return choices;
        if (selector === "[data-wcc-role]") return roles;
        if (selector === "dialog[open]") return menu.open ? [menu] : [];
        return [{ ...node(), set textContent(message) { notices.push(message); } }];
      }
    }
  };
  runInNewContext(source, context);
  return { shell: context.WccShell, context, storage, timers, intervals, main, screen, countdown, choices, roles, notices, node, control, mapControls, video, videoEvents, created, dispatched, windowEvents, documentEvents, toggle, shareButton, homeSpeed, homeSpeedValue, homeFinish, homeTime, homeTimeSection, homeTimeValue, homeTimeNow, session, about: elements["wcc-about"], setNow(value) { now = value; } };
}

function sharingHarness(gap = 20, at = Date.UTC(2026, 11, 12, 9), values = {}) {
  const h = harness(values, "file:///C:/wcc/supporter.html", at);
  const getElement = h.context.document.getElementById;
  h.context.document.getElementById = id => ["embedded-route", "embedded-places"].includes(id)
    ? { textContent: "{}" } : getElement(id);
  h.context.RoutePlanner = {
    prepare: () => ({ total: 100000, points: [[51.9, 4.1], [53, 4.8]] }),
    nearestPlace: () => ({ name: "Noordwijk", meters: 200 }),
    project: () => ({ meters: 25000, gap }),
    distance: (a, b) => {
      if (a[0] === 51.9) {
        assert.deepEqual(Array.from(b), [52.1, 5.2]);
        return 60000;
      }
      assert.deepEqual(Array.from(a), [52.1, 5.2]);
      assert.deepEqual(Array.from(b), [53, 4.8]);
      return 110000;
    }
  };
  return h;
}

test("one share click requests fresh GPS and opens WhatsApp with progress and a finish estimate", () => {
  const h = sharingHarness();
  let requests = 0;
  h.context.navigator.geolocation = {
    getCurrentPosition(success, failure, options) {
      requests++;
      assert.equal(options.maximumAge, 0);
      success({ coords: { latitude: 52.1, longitude: 4.5, accuracy: 10 } });
    }
  };
  h.shell.init("supporter", "menu", "toggle");
  h.shell.setSharePosition({ total: 100000 }, [53, 4.8], new Date("2026-12-12T17:00:00Z"));
  h.shareButton.onclick();
  assert.equal(requests, 1);
  const whatsapp = new URL(h.context.location.assigned);
  assert.equal(whatsapp.origin, "https://api.whatsapp.com");
  assert.equal(whatsapp.pathname, "/send");
  const text = whatsapp.searchParams.get("text");
  assert.ok(text.startsWith("🏃 De West Coast Challenge: om 10:00 zijn/waren we bij Noordwijk."));
  assert.ok(text.includes("We hebben 25 km afgelegd, nog 75 km te gaan. Verwachte finishtijd: ~17:30."));
  const paragraphs = text.split("\n\n");
  assert.equal(paragraphs.length, 3);
  assert.ok(paragraphs[0].startsWith("🏃 De West Coast Challenge:"));
  assert.ok(paragraphs[1].startsWith("We hebben 25 km"));
  assert.ok(paragraphs[2].startsWith("📣 Kom je ons aanmoedigen? Vind ons op:\n"));
  assert.ok(text.slice(0, text.indexOf("https://")).length < 400);
  const link = new URL(text.slice(text.indexOf("https://")));
  assert.equal(new URLSearchParams(link.hash.slice(1)).get("g"), "52.1,4.5,10,1797066000");
  assert.equal((text.match(/https:\/\//g) || []).length, 1);
});

test("shared kilometers round to whole numbers without rounding the finish calculation", () => {
  for (const [meters, covered, remaining, finish] of [
    [25400, 25, 75, "17:27"],
    [25600, 26, 74, "17:26"]
  ]) {
    const h = sharingHarness();
    h.context.RoutePlanner.project = () => ({ meters, gap: 20 });
    h.context.navigator.geolocation = {
      getCurrentPosition(success) { success({ coords: { latitude: 52.1, longitude: 4.5, accuracy: 10 } }); }
    };
    h.shell.init("supporter", "menu", "toggle");
    h.shareButton.onclick();
    const text = new URL(h.context.location.assigned).searchParams.get("text");
    assert.ok(text.includes(`We hebben ${covered} km afgelegd, nog ${remaining} km te gaan. Verwachte finishtijd: ~${finish}.`));
  }
});

test("sharing adds encouragement matching route progress and the planned team pace", () => {
  for (const [meters, speed, expected] of [
    [0, 10, "We zijn onderweg! Het leek op de kaart korter. Had iemand kunnen inzoomen?"],
    [50000, 10, "De helft zit erop! Helaas is de andere helft precies even lang. Slecht geregeld."],
    [75000, 10, "Het schiet al op! Alleen onze benen hebben dat bericht nog niet gelezen."],
    [95000, 8, "De finish ruikt dichtbij. Wij ruiken inmiddels naar een waarschuwing."],
    [30000, 8.9, "Geen recordtempo. We geven de finish gewoon tijd om zich voor te bereiden."],
    [30000, 9, "De kust is lang. Wie dit traject heeft ontworpen, had duidelijk een auto."],
    [30000, 11, "De vaart zit erin! Kennelijk hebben we ergens koffie geroken."]
  ]) {
    const h = sharingHarness();
    h.context.Math = Object.create(Math);
    h.context.Math.random = () => 0;
    h.storage.set("wcc-team-speed-v1", String(speed));
    h.context.RoutePlanner.project = () => ({ meters, gap: 20 });
    h.context.navigator.geolocation = {
      getCurrentPosition(success) { success({ coords: { latitude: 52.1, longitude: 4.5, accuracy: 10 } }); }
    };
    h.shell.init("supporter", "menu", "toggle");
    h.shareButton.onclick();
    const text = new URL(h.context.location.assigned).searchParams.get("text");
    assert.ok(text.includes(expected), meters + " m at " + speed + " km/h: " + text);
  }
});

test("successive shares vary their encouragement even after reopening the app", () => {
  let values = {}, previous;
  for (let i = 0; i < 3; i++) {
    const h = sharingHarness(20, Date.UTC(2026, 11, 12, 9), values);
    h.context.Math = Object.create(Math);
    h.context.Math.random = () => 0;
    h.context.navigator.geolocation = {
      getCurrentPosition(success) { success({ coords: { latitude: 52.1, longitude: 4.5, accuracy: 10 } }); }
    };
    h.shell.init("supporter", "menu", "toggle");
    h.shareButton.onclick();
    const text = new URL(h.context.location.assigned).searchParams.get("text");
    assert.notEqual(text, previous);
    assert.equal(text.split("\n\n").length, 3);
    previous = text;
    values = Object.fromEntries(h.storage);
  }
});

test("sharing can select and restore the additional sarcastic variants without changing the layout", () => {
  const h = sharingHarness(20, Date.UTC(2026, 11, 12, 9), { "wcc-share-variant-v1": "5" });
  h.context.Math = Object.create(Math);
  h.context.Math.random = () => .99;
  h.context.navigator.geolocation = {
    getCurrentPosition(success) { success({ coords: { latitude: 52.1, longitude: 4.5, accuracy: 10 } }); }
  };
  h.shell.init("supporter", "menu", "toggle");
  h.shareButton.onclick();
  const text = new URL(h.context.location.assigned).searchParams.get("text");
  assert.ok(text.includes("Kilometer voor kilometer. De taxi telt niet mee, hebben we extra nagevraagd."));
  assert.equal(h.storage.get("wcc-share-variant-v1"), "4");
  assert.equal(text.split("\n\n").length, 3);
  assert.ok(h.notices.every(message => !message.startsWith("Voorkeur niet geladen:")));
});

test("off-route GPS shares distances from the start and to the finish as straight-line distances", () => {
  const h = sharingHarness(30000);
  h.context.navigator.geolocation = {
    getCurrentPosition(success) { success({ coords: { latitude: 52.1, longitude: 5.2, accuracy: 10 } }); }
  };
  h.shell.init("supporter", "menu", "toggle");
  h.shareButton.onclick();
  const text = new URL(h.context.location.assigned).searchParams.get("text");
  assert.ok(text.includes("Vanaf de start: 60 km hemelsbreed. Nog tot de finish: 110 km hemelsbreed."));
  assert.ok(text.includes("Vind ons op:\nhttps://"));
  assert.ok(!text.includes("afgelegd"));
  assert.ok(text.includes("Verwachte finishtijd: ~21:00 (op basis van hemelsbrede afstand)."));
  assert.equal(text.split("\n\n").length, 3);
  assert.ok(!text.includes("test"));
});

test("before race day Onderweg shares the displayed position and time without requesting GPS", () => {
  const h = sharingHarness(20, Date.UTC(2026, 11, 2, 9));
  h.context.navigator.geolocation = {
    getCurrentPosition() { assert.fail("Before race day the displayed position must be shared"); }
  };
  h.shell.init("wisselplanner", "menu", "toggle");
  h.screen.hidden = true;
  h.shell.setSharePosition({ total: 100000 }, [52.1, 4.5], new Date("2026-12-12T13:00:00Z"));
  h.shareButton.onclick();
  const whatsapp = new URL(h.context.location.assigned);
  assert.equal(whatsapp.origin, "https://api.whatsapp.com");
  assert.equal(whatsapp.pathname, "/send");
  const text = whatsapp.searchParams.get("text");
  assert.ok(text.startsWith("🏃 De West Coast Challenge:"));
  assert.ok(text.includes("\n\n📣 Kom je ons aanmoedigen?"));
  assert.ok(!text.includes("test"));
  assert.ok(text.includes("om 14:00"));
  assert.ok(text.includes("Verwachte finishtijd: ~21:30."));
  const link = new URL(text.slice(text.indexOf("https://")));
  assert.equal(new URLSearchParams(link.hash.slice(1)).get("g"), "52.1,4.5,0,1797080400");
});

test("before race day Home shares the time-slider route position instead of a cached Onderweg point", () => {
  const h = sharingHarness(20, Date.UTC(2026, 11, 2, 9));
  h.context.navigator.geolocation = { getCurrentPosition() { assert.fail("Home should share its planned route position"); } };
  h.context.RoutePlanner.initialPositionTime = () => ({ instant: new Date("2026-12-12T09:00:00Z") });
  h.context.RoutePlanner.metersAtTime = () => 25000;
  h.context.RoutePlanner.pointAt = (route, meters) => {
    assert.equal(meters, 25000);
    return [52.1, 4.5];
  };
  h.shell.init("wisselplanner", "menu", "toggle");
  h.shell.setSharePosition({ total: 100000 }, [53, 4.8], new Date("2026-12-12T17:00:00Z"));
  h.shareButton.onclick();
  const text = new URL(h.context.location.assigned).searchParams.get("text");
  const link = new URL(text.slice(text.indexOf("https://")));
  assert.equal(new URLSearchParams(link.hash.slice(1)).get("g"), "52.1,4.5,0,1797066000");
});

test("sharing reports denied GPS permission without opening WhatsApp", () => {
  const h = sharingHarness();
  h.context.navigator.geolocation = {
    getCurrentPosition(success, failure) { failure({ code: 1 }); }
  };
  h.shell.init("supporter", "menu", "toggle");
  h.shareButton.onclick();
  assert.equal(h.context.location.assigned, undefined);
  assert.ok(h.notices.some(text => text.includes("Toestemming voor locatie is geweigerd")));
});

test("home videos continue in order and repeat the complete playlist", () => {
  const h = harness();
  h.shell.init("strandadvies", "menu", "toggle");
  assert.equal(h.video.loop, false);
  for (const source of ["second", "third", "fourth", "first"]) {
    h.videoEvents.ended();
    assert.equal(h.video.src, source);
  }
  assert.equal(h.video.plays, 4);
});

test("finish estimate uses Amsterdam time and includes the date for a later finish day", () => {
  const { shell } = harness();
  const start = new Date("2026-12-12T03:30:00Z");
  assert.equal(shell.arrivalText(new Date("2026-12-12T15:45:00Z"), start), "Finish ~16:45");
  assert.equal(shell.arrivalText(new Date("2026-12-13T00:15:00Z"), start), "Finish ~13 dec 2026 01:15");
});

test("dark icon is an accessible labelled image", () => {
  const { shell } = harness();
  const icon = shell.darkIcon("Donker bij aankomst");
  assert.equal(icon.title, "Donker bij aankomst");
  assert.equal(icon.attributes["aria-label"], "Donker bij aankomst");
  assert.equal(icon.attributes.role, "img");
});

test("home video playback failures are reported", async () => {
  const h = harness();
  h.shell.init("strandadvies", "menu", "toggle");
  h.video.play = () => Promise.reject(new Error("Playback blocked"));
  h.videoEvents.ended();
  await Promise.resolve();
  assert.ok(h.notices.some(message => message.includes("Homevideo 2") && message.includes("Playback blocked")));
  h.videoEvents.error();
  assert.ok(h.notices.some(message => message.includes("kon niet worden afgespeeld")));
});

test("countdown omits the word 'Nog' and stops after the event start", () => {
  const h = harness({}, "file:///C:/wcc/index.html", Date.parse("2026-12-12T04:29:59+01:00"));
  h.shell.init("wisselplanner", "menu", "toggle");
  assert.equal(h.countdown.textContent, "00 d 00 u 00 m 01 s");
  assert.equal(h.intervals[0].delay, 1000);
  h.setNow(Date.parse("2026-12-12T04:30:00+01:00"));
  h.intervals[0].fn();
  assert.equal(h.countdown.textContent, "De start is geweest.");
});

test("a newer deployed version reloads once with a cache-busting URL", async () => {
  const h = harness({ "wcc-about-seen-v1": "1" }, "https://example.test/wcc/index.html");
  const find = h.context.document.querySelector;
  h.context.document.querySelector = selector => selector === 'meta[name="wcc-version"]' ? { content: "old" } : find(selector);
  const requests = [];
  h.context.fetch = (url, options) => { requests.push([url, options.cache]); return Promise.resolve({ ok: true, json: () => ({ version: "new" }) }); };
  h.context.location.replace = function (url) { this.replaced = url; };
  h.shell.init("wisselplanner", "menu", "toggle");
  await new Promise(resolve => setImmediate(resolve));
  assert.match(requests[0][0], /^version\.json\?t=\d+$/);
  assert.equal(requests[0][1], "no-store");
  assert.equal(new URL(h.context.location.replaced).searchParams.get("v"), "new");
  h.context.location.replaced = undefined;
  h.intervals.find(timer => timer.delay === 5 * 60 * 1000).fn();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.context.location.replaced, undefined);
});

test("startup waits for a choice; the toggle only saves the role and Home stays open", () => {
  const h = harness({ "wcc-about-seen-v1": "1" }, "file:///C:/wcc/index.html");
  h.shell.init("wisselplanner", "menu", "toggle");
  assert.equal(h.main.inert, true);
  assert.equal(h.timers.length, 0);
  assert.equal(h.intervals.length, 2);
  h.roles[1].onclick();
  assert.equal(h.storage.get("wcc-role-v1"), "supporter");
  assert.equal(h.timers.length, 0);
  assert.equal(h.context.location.assigned, undefined);
});

test("supporter home offers one combined Supporters screen", () => {
  const h = harness({ "wcc-role-v1": "supporter" }, "file:///C:/wcc/supporter.html");
  h.shell.init("supporter", "menu", "toggle");
  assert.equal(h.choices[0].hidden, true);
  assert.equal(h.choices[1].hidden, true);
  assert.equal(h.choices[2].hidden, false);
  assert.equal(h.choices.length, 3);
  assert.equal(h.choices[2].classList.values.recommended, undefined, "no highlighted frame");
  h.roles[0].onclick();
  assert.equal(h.choices[0].hidden, false);
  assert.equal(h.choices[1].hidden, false);
  assert.equal(h.choices[2].hidden, true);
  assert.equal(h.storage.get("wcc-role-v1"), "deelnemer");
  const reopened = harness(Object.fromEntries(h.storage), "file:///C:/wcc/supporter.html");
  reopened.shell.init("supporter", "menu", "toggle");
  assert.equal(reopened.roles[0].attributes["aria-pressed"], "true", "the chosen role is remembered");
});

test("participant routes start at the estimated position before race day and at live GPS from race day", () => {
  const before = harness({}, undefined, Date.parse("2026-12-11T23:59:00+01:00"));
  const url = new URL(before.shell.routeUrl([52.1, 4.2], "bicycling", [52.05, 4.25]));
  assert.equal(url.searchParams.get("origin"), "52.050000,4.250000");
  assert.equal(url.searchParams.get("destination"), "52.100000,4.200000");
  assert.equal(url.searchParams.get("travelmode"), "bicycling");
  const raceDay = harness({}, undefined, Date.parse("2026-12-12T08:00:00+01:00"));
  assert.equal(new URL(raceDay.shell.routeUrl([52.1, 4.2], "walking", [52.05, 4.25])).searchParams.has("origin"), false);
  assert.throws(() => before.shell.routeUrl([52.1, 4.2], "flying"), /navigatiemodus/);
});

test("clicking the backdrop closes a modal dialog, clicks inside or drags out do not", () => {
  const h = harness({ "wcc-about-seen-v1": "1" });
  h.shell.init("strandadvies", "menu", "toggle");
  const dialog = Object.assign(Object.create(h.context.HTMLDialogElement.prototype), {
    open: true, matches: selector => selector === ":modal", close() { this.open = false; },
    getBoundingClientRect: () => ({ left: 100, right: 300, top: 100, bottom: 300 })
  });
  const press = (down, up) => {
    h.documentEvents.pointerdown({ target: dialog, ...down });
    h.documentEvents.click({ target: dialog, ...up });
  };
  press({ clientX: 150, clientY: 150 }, { clientX: 150, clientY: 150 });
  assert.equal(dialog.open, true);
  press({ clientX: 150, clientY: 150 }, { clientX: 20, clientY: 20 });
  assert.equal(dialog.open, true);
  press({ clientX: 20, clientY: 20 }, { clientX: 20, clientY: 20 });
  assert.equal(dialog.open, false);
});

test("Over deze app appears briefly on the first Home visit only", () => {
  const h = harness({}, "file:///C:/wcc/index.html");
  h.shell.init("wisselplanner", "menu", "toggle");
  assert.equal(h.about.open, true);
  assert.equal(h.storage.get("wcc-about-seen-v1"), "1");
  h.windowEvents.load();
  const intro = h.timers.find(timer => timer.delay === 1000);
  intro.fn();
  assert.equal(h.about.open, false);
  const again = harness(Object.fromEntries(h.storage), "file:///C:/wcc/index.html");
  again.shell.init("wisselplanner", "menu", "toggle");
  assert.equal(again.about.open, false);
  const opened = harness({}, "file:///C:/wcc/index.html?wcc-open=1");
  opened.shell.init("wisselplanner", "menu", "toggle");
  assert.equal(opened.about.open, false);
});

test("Onderweg opens a knelpunt in Voorbereiden once and strips it from the address", () => {
  const h = harness({}, "file:///C:/wcc/index.html");
  h.shell.init("wisselplanner", "menu", "toggle");
  h.shell.openSection("katwijk");
  const url = new URL(h.context.location.assigned);
  assert.equal(url.pathname, "/C:/wcc/strandknelpunten.html");
  assert.equal(url.searchParams.get("wcc-section"), "katwijk");
  assert.throws(() => h.shell.openSection("<script>"), /Onbekend knelpunt/);
  const incoming = harness({}, url.href);
  incoming.shell.init("strandadvies", "menu", "toggle");
  assert.equal(new URL(incoming.context.location.href).searchParams.has("wcc-section"), false);
  assert.equal(incoming.shell.takeRequestedSection(), "katwijk");
  assert.equal(incoming.shell.takeRequestedSection(), null);
});

test("a short GPS link preserves position, time and course across its redirect without sending them to the shortener", () => {
  const h = harness({}, "file:///C:/wcc/index.html");
  const at = Date.UTC(2026, 11, 12, 9, 30, 15, 900);
  const link = new URL(h.shell.sharedLocationUrl({ latitude: 52.123456, longitude: 4.5, accuracy: 12.4 }, at, "halve"));
  assert.equal(link.origin + link.pathname, "https://is.gd/wcc26");
  assert.equal(link.search, "", "the shortener only receives the static app alias");
  const fragment = new URLSearchParams(link.hash.slice(1));
  assert.equal(fragment.get("wcc-course"), "halve");
  assert.ok(link.href.length < 85);
  assert.ok(!link.href.includes("%2C"));
  const incoming = harness({}, "https://peter-hofstee.github.io/west-coast-challenge/supporter.html" + link.hash);
  incoming.shell.init("supporter", "menu", "toggle");
  assert.equal(incoming.screen.hidden, true);
  assert.equal(incoming.storage.get("wcc-role-v1"), "supporter");
  assert.equal(incoming.shell.course().id, "halve");
  const shared = h.shell.parseSharedLocation(new URL(incoming.context.location.href).searchParams.get("g"));
  assert.equal(new URL(incoming.context.location.href).hash, "");
  assert.deepEqual(Array.from(shared.point), [52.12346, 4.5]);
  assert.equal(shared.accuracy, 12);
  assert.equal(shared.at.toISOString(), "2026-12-12T09:30:15.000Z");
  assert.throws(() => h.shell.parseSharedLocation("52,4,10"), /ongeldig/);
  assert.throws(() => h.shell.parseSharedLocation("95,4,10,1"), /ongeldig/);
  assert.throws(() => h.shell.sharedLocationUrl({ latitude: NaN, longitude: 4, accuracy: 5 }, at, "hele"), /Ongeldige/);
});

test("short full-course GPS links override an old half-course preference", () => {
  const h = harness();
  const link = h.shell.sharedLocationUrl({ latitude: 52.1, longitude: 4.5, accuracy: 10 }, Date.UTC(2026, 11, 12, 9), "hele");
  assert.ok(link.length < 70);
  const incoming = harness({ "wcc-course-v1": "halve" }, link);
  incoming.shell.init("supporter", "menu", "toggle");
  assert.equal(incoming.shell.course().id, "hele");
  assert.equal(incoming.storage.get("wcc-role-v1"), "supporter");
});

test("existing query-based shared links still open the full-course supporter view", () => {
  const incoming = harness({ "wcc-course-v1": "halve" },
    "https://peter-hofstee.github.io/west-coast-challenge/supporter.html?g=52.1,4.5,10,1797066000");
  incoming.shell.init("supporter", "menu", "toggle");
  assert.equal(incoming.screen.hidden, true);
  assert.equal(incoming.shell.course().id, "hele");
  assert.equal(incoming.storage.get("wcc-role-v1"), "supporter");
});

test("self-hosted apps keep sharing directly to their own supporter page", () => {
  const h = harness();
  const link = new URL(h.shell.sharedLocationUrl({ latitude: 52.1, longitude: 4.5, accuracy: 10 },
    Date.UTC(2026, 11, 12, 9), "hele", "https://example.test/team/index.html"));
  assert.equal(link.origin + link.pathname, "https://example.test/team/supporter.html");
  assert.equal(link.searchParams.get("g"), "52.1,4.5,10,1797066000");
  assert.equal(link.hash, "");
});

test("Supporters opens the combined map without selecting a separate view", () => {
  const h = harness({ "wcc-role-v1": "supporter" }, "file:///C:/wcc/supporter.html");
  h.shell.init("wisselplanner", "menu", "toggle");
  h.choices[2].onclick();
  const url = new URL(h.context.location.assigned);
  assert.equal(url.pathname, "/C:/wcc/supporter.html");
  assert.equal(url.searchParams.has("wcc-view"), false);
});

test("opening an app preserves the explicitly selected role", () => {
  const h = harness({}, "file:///C:/wcc/index.html");
  h.shell.init("wisselplanner", "menu", "toggle");
  h.choices[1].onclick();
  assert.equal(h.storage.get("wcc-role-v1"), "deelnemer");
  assert.equal(new URL(h.context.location.assigned).pathname, "/C:/wcc/strandknelpunten.html");
});

test("supporter preference is transferred to another local page and restored on Home and reload", () => {
  const h = harness({}, "file:///C:/wcc/strandknelpunten.html");
  h.shell.init("strandadvies", "menu", "toggle");
  h.roles[1].onclick();
  h.choices[0].onclick();
  const url = h.context.location.assigned;
  assert.equal(new URL(url).searchParams.get("wcc-role"), "supporter");
  const incoming = harness({}, url);
  incoming.shell.init("wisselplanner", "menu", "toggle");
  incoming.shell.home();
  assert.equal(incoming.roles[1].attributes["aria-pressed"], "true");
  assert.equal(incoming.storage.get("wcc-role-v1"), "supporter");
  assert.equal(new URL(incoming.context.location.href).searchParams.has("wcc-role"), false);
  const reloaded = harness(Object.fromEntries(incoming.storage), incoming.context.location.href);
  reloaded.shell.init("wisselplanner", "menu", "toggle");
  assert.equal(reloaded.roles[1].attributes["aria-pressed"], "true");
});

test("simulated time slider replaces today's clock before race day and travels between apps", () => {
  const h = harness({}, "file:///C:/wcc/strandknelpunten.html?wcc-time=09:15", new Date("2026-06-01T10:00:00Z").getTime());
  h.shell.init("strandadvies", "menu", "toggle");
  assert.equal(h.homeTime.value, "555");
  assert.equal(h.homeTimeNow.hidden, false);
  assert.equal(new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", hour: "2-digit", minute: "2-digit" }).format(h.shell.now()), "09:15");
  assert.ok(!h.context.location.href.includes("wcc-time"));
  h.choices[0].onclick();
  assert.equal(new URL(h.context.location.assigned).searchParams.get("wcc-time"), "09:15");
  h.homeTime.value = "1200"; h.homeTime.handlers.change();
  assert.equal(h.dispatched.at(-1).type, "wcc-time-change");
  assert.equal(h.homeTimeValue.textContent, "Simuleer 20:00");
  h.homeTimeNow.onclick();
  assert.equal(h.homeTimeNow.hidden, true);
  assert.ok(Math.abs(h.shell.now().getTime() - Date.now()) < 1000);
  assert.equal(h.session.size, 0);
});

test("choosing an app transfers the map layer across local HTML files", () => {
  const h = harness({ "wcc-map-layer-v4": "luchtfoto" });
  h.shell.init("strandadvies", "menu", "toggle");
  h.choices[0].onclick();
  const url = new URL(h.context.location.assigned);
  assert.equal(url.pathname, "/C:/wcc/index.html");
  assert.equal(url.searchParams.get("wcc-open"), "1");
  assert.equal(url.searchParams.get("wcc-layer"), "luchtfoto");
});

test("an incoming app choice avoids a startup loop and persists the transferred imagery preference", () => {
  const h = harness({}, "file:///C:/wcc/index.html?wcc-open=1&wcc-layer=luchtfoto&scoutTheme=dark");
  h.shell.init("wisselplanner", "menu", "toggle");
  assert.equal(h.storage.get("wcc-map-layer-v4"), "luchtfoto");
  assert.equal(h.storage.get("wcc-role-v1"), "deelnemer");
  assert.equal(h.main.inert, false);
  assert.equal(h.timers.length, 0);
  assert.equal(h.context.location.href, "file:///C:/wcc/index.html?scoutTheme=dark");
  assert.throws(() => h.shell.destination("unknown", "kaart", h.context.location.href), /Ongeldige/);
});

test("map layers restore imagery, save changes and use padded WMTS zoom identifiers", () => {
  const h = harness({ "wcc-map-layer-v4": "luchtfoto" }), layers = [], events = {};
  let active, collapsed = false;
  h.context.L = {
    tileLayer(url, options) {
      const layer = { url, options, on() {}, addTo() { active = this; } };
      layers.push(layer); return layer;
    },
    DomEvent: { disableClickPropagation() {}, disableScrollPropagation() {} },
    control: Object.assign(h.control, { layers: () => ({
      addTo() { return this; }, getContainer: () => ({ querySelector: () => h.node() }),
      collapse() { collapsed = true; }
    }) })
  };
  h.shell.addMapLayers({ on: (event, fn) => { events[event] = fn; } });
  assert.equal(active, layers[1]);
  assert.equal(layers[1].options.matrix({ z: 9 }), "09");
  events.baselayerchange({ layer: layers[0] });
  assert.equal(h.storage.get("wcc-map-layer-v4"), "kaart");
  assert.equal(collapsed, true);
});

test("map layers default to the street map instead of the previous imagery default", () => {
  const h = harness({ "wcc-map-layer-v3": "luchtfoto" }), layers = [];
  let active;
  h.context.L = {
    tileLayer(url, options) {
      const layer = { url, options, on() {}, addTo() { active = this; } };
      layers.push(layer); return layer;
    },
    DomEvent: { disableClickPropagation() {}, disableScrollPropagation() {} },
    control: Object.assign(h.control, { layers: () => ({
      addTo() { return this; }, getContainer: () => ({ querySelector: () => h.node() }),
      collapse() {}
    }) })
  };
  h.shell.addMapLayers({ on() {} });
  assert.equal(active, layers[0]);
});

test("invalid stored choices are reported and require a fresh choice", () => {
  const h = harness({ "wcc-role-v1": "unknown", "wcc-about-seen-v1": "1" });
  h.shell.init("strandadvies", "menu", "toggle");
  assert.ok(h.notices.some(message => message.includes("Voorkeur niet geladen")));
  assert.equal(h.timers.length, 0);
});

test("opening another app defaults to the street map rather than transferring the previous imagery default", () => {
  const h = harness({ "wcc-map-layer-v3": "luchtfoto" });
  h.shell.init("strandadvies", "menu", "toggle");
  assert.equal(h.toggle.hidden, false);
  h.choices[0].onclick();
  assert.equal(new URL(h.context.location.assigned).searchParams.get("wcc-layer"), "kaart");
});

test("changing imagery synchronizes registered maps", () => {
  const h = harness({ "wcc-map-layer-v4": "luchtfoto" }), maps = [];
  h.context.L = {
    tileLayer() {
      return { on() {}, addTo(map) { map.layers.add(this); return this; } };
    },
    DomEvent: { disableClickPropagation() {}, disableScrollPropagation() {} },
    control: Object.assign(h.control, { layers: () => ({
      addTo() { return this; }, getContainer: () => ({ querySelector: () => h.node() }), collapse() {}
    }) })
  };
  for (let i = 0; i < 2; i++) {
    const map = { layers: new Set(), events: {}, on(type, handler) { this.events[type] = handler; },
      hasLayer(layer) { return this.layers.has(layer); }, removeLayer(layer) { this.layers.delete(layer); } };
    h.shell.addMapLayers(map);
    maps.push(map);
  }
  const firstImagery = [...maps[0].layers][0], secondImagery = [...maps[1].layers][0];
  maps[0].events.baselayerchange({ layer: {} });
  assert.equal(maps[1].hasLayer(secondImagery), false);
  assert.equal(maps[1].layers.size, 1);
  maps[0].events.baselayerchange({ layer: firstImagery });
  assert.equal(maps[1].hasLayer(secondImagery), true);
  assert.equal(maps[1].layers.size, 1);
});

test("each map can expand and restore with its button or Escape without leaving another map expanded", () => {
  const h = harness();
  h.context.L = {
    tileLayer: () => ({ on() {}, addTo() {} }),
    DomEvent: { disableClickPropagation() {}, disableScrollPropagation() {} },
    control: Object.assign(h.control, { layers: () => ({
      addTo() { return this; }, getContainer: () => ({ querySelector: () => h.node() }), collapse() {}
    }) })
  };
  const maps = [0, 1].map(() => {
    const container = h.node();
    const map = { resizes: 0, on() {}, getContainer: () => container, invalidateSize() { this.resizes++; } };
    h.shell.addMapLayers(map);
    return map;
  });
  const buttons = h.created.filter(node => node.tagName === "BUTTON" && node.title === "Vergroot kaart");
  assert.equal(buttons.length, 2);
  buttons[0].onclick();
  assert.equal(maps[0].getContainer().classList.values["wcc-map-expanded"], true);
  assert.equal(buttons[0].attributes["aria-pressed"], "true");
  buttons[1].onclick();
  assert.equal(maps[0].getContainer().classList.values["wcc-map-expanded"], false);
  assert.equal(buttons[0].title, "Vergroot kaart");
  assert.equal(maps[1].getContainer().classList.values["wcc-map-expanded"], true);
  let prevented = false;
  h.windowEvents.keydown({ key: "Escape", preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(maps[1].getContainer().classList.values["wcc-map-expanded"], false);
  assert.equal(buttons[1].attributes["aria-pressed"], "false");
  assert.deepEqual(maps.map(map => map.resizes), [2, 2]);
  buttons[0].onclick();
  buttons[0].onclick();
  assert.equal(maps[0].getContainer().classList.values["wcc-map-expanded"], false);
});

test("speed slider saves and transfers speed and previews the earlier finish", () => {
  const h = harness();
  h.shell.init("strandadvies", "menu", "toggle");
  const start = new Date("2026-12-12T03:30:00Z");
  h.shell.updateTeamPlan(100000, start, 10);
  const slider = h.created.find(node => node.id === "wcc-team-speed");
  const finish = h.created.find(node => node.id === "wcc-team-finish");
  assert.equal(finish.textContent, "Finish ~14:30");
  slider.value = "20";
  slider.handlers.input();
  assert.equal(h.storage.get("wcc-team-speed-v1"), "20");
  assert.equal(h.dispatched.at(-1).detail.speed, 20);
  h.shell.updateTeamPlan(100000, start, 20);
  assert.equal(finish.textContent, "Finish ~09:30");
  h.choices[0].onclick();
  assert.equal(new URL(h.context.location.assigned).searchParams.get("wcc-speed"), "20");
  const incoming = harness({}, h.context.location.assigned);
  incoming.shell.init("wisselplanner", "menu", "toggle");
  assert.equal(incoming.shell.teamSpeed(10), 20);
  assert.equal(new URL(incoming.context.location.href).searchParams.has("wcc-speed"), false);
});

test("speed slider spans 8-15 km/u and warns when an official time limit is missed", () => {
  const h = harness();
  h.shell.init("strandadvies", "menu", "toggle");
  assert.equal(h.homeSpeed.min, "8");
  assert.equal(h.homeSpeed.max, "15");
  const start = new Date("2026-12-12T03:30:00Z");
  h.shell.updateTeamPlan(129730, start, 8.6);
  assert.equal(h.homeFinish.textContent, "Te traag voor IJmuiden 12:30 · min. 6:54 /km (8,7 km/u)");
  assert.equal(h.homeFinish.classList.values["wcc-speed-too-slow"], true);
  h.shell.updateTeamPlan(129730, start, 8.7);
  assert.equal(h.homeFinish.textContent, "Finish ~19:24");
  assert.equal(h.homeFinish.classList.values["wcc-speed-too-slow"], false);
});

test("half challenge starts 11:00 at Sea You, skips the IJmuiden limit and counts its route from km 0", () => {
  const h = harness({ "wcc-course-v1": "halve" });
  h.shell.init("strandadvies", "menu", "toggle");
  assert.equal(h.homeSpeed.min, "6");
  assert.equal(h.homeTime.min, "660");
  assert.equal(h.shell.courseStart("04:30"), "11:00");
  assert.equal(h.shell.courseStart("10:15"), "10:15");
  const start = new Date("2026-12-12T10:00:00Z");
  h.shell.updateTeamPlan(60760, start, 6.7);
  assert.equal(h.homeFinish.textContent, "Te traag voor finish 20:00 · min. 8:49 /km (6,8 km/u)");
  h.shell.updateTeamPlan(60760, start, 7);
  assert.equal(h.homeFinish.textContent, "Finish ~19:40");
  h.context.RoutePlanner = {
    pointAt: (route, meters) => [0, meters / 1000],
    project: (route, point) => ({ meters: point[1] * 1000 })
  };
  const full = { name: "GPX", points: [[0, 0], [0, 60], [0, 70], [0, 130]], waypoints: [{ point: [0, 10] }, { point: [0, 100] }], cumulative: [0, 60000, 70000, 130000], total: 130000 };
  const half = h.shell.courseRoute(full), json = value => JSON.parse(JSON.stringify(value));
  assert.deepEqual(json(half.points), [[0, 68.97], [0, 70], [0, 130]]);
  assert.deepEqual(json(half.cumulative), [0, 1030, 61030]);
  assert.equal(half.total, 61030);
  assert.deepEqual(json(half.waypoints), [{ point: [0, 100] }]);
  assert.equal(h.shell.courseName("Strandtrap km 124,7"), "Strandtrap km 55,7");
  assert.equal(half.full, full);
});

test("KNRM posts follow route order and the half challenge keeps only Sea You onwards", () => {
  const h = harness({ "wcc-course-v1": "halve" });
  const meters = { 51.97742: 0, 52.24943: 45000, 52.4625: 68300, 52.46899: 68970, 52.77172: 103300, 52.96312: 130000 };
  h.context.RoutePlanner = {
    pointAt: (route, value) => [0, value],
    project: (route, point) => ({ meters: meters[point[0]] })
  };
  const full = { points: [[0, 0], [0, 130000]], cumulative: [0, 130000], total: 130000 };
  const json = value => JSON.parse(JSON.stringify(value));
  assert.deepEqual(json(h.shell.knrmPosts(full).map(post => post.id)),
    ["knrm-hoek", "knrm-noordwijk", "knrm-ijmuiden", "knrm-wijk", "knrm-petten", "knrm-helder"]);
  const half = h.shell.knrmPosts(h.shell.courseRoute(full));
  assert.deepEqual(json(half.map(post => [post.id, post.meters])), [["knrm-wijk", 0], ["knrm-petten", 34330], ["knrm-helder", 61030]]);
});

test("home speed slider shows speed and finish and stays synchronized with the menu slider", () => {
  const h = harness({ "wcc-team-speed-v1": "12" });
  h.shell.init("strandadvies", "menu", "toggle");
  assert.equal(h.homeSpeed.value, "12");
  assert.equal(h.homeSpeedValue.textContent, "5:00 /km (12 km/u)");
  const start = new Date("2026-12-12T03:30:00Z");
  h.shell.updateTeamPlan(100000, start, 10);
  assert.equal(h.homeFinish.textContent, "Finish ~14:30");
  h.homeSpeed.value = "20";
  h.homeSpeed.handlers.input();
  const menuSlider = h.created.find(node => node.id === "wcc-team-speed");
  assert.equal(menuSlider.value, "20");
  assert.equal(h.homeFinish.textContent, "Finish ~09:30");
  assert.equal(h.dispatched.at(-1).detail.speed, 20);
  h.shell.setTeamSpeed(12.5);
  assert.equal(h.storage.get("wcc-team-speed-v1"), "12.5");
  assert.equal(h.homeSpeedValue.textContent, "4:48 /km (12,5 km/u)");
  assert.equal(h.dispatched.at(-1).detail.speed, 12.5);
  assert.throws(() => h.shell.setTeamSpeed(31));
});

test("moving the speed slider with stored observations asks to keep or delete them", () => {
  const key = "wcc-route-observations-v1";
  const h = harness({ [key]: JSON.stringify([{ id: "a", meters: 1000 }, { id: "b", meters: 2000 }]) });
  h.shell.init("strandadvies", "menu", "toggle");
  h.homeSpeed.value = "11";
  h.homeSpeed.handlers.input();
  h.homeSpeed.handlers.change();
  const dialog = h.created.find(node => node.id === "wcc-observations");
  assert.ok(dialog, "prompt created");
  assert.equal(dialog.open, true);
  dialog.returnValue = "keep";
  dialog.onclose();
  assert.ok(h.storage.has(key));
  dialog.open = false;
  h.homeSpeed.handlers.change();
  assert.equal(dialog.open, false, "kept observations are not asked about again this session");
  h.storage.set(key, JSON.stringify([{ id: "a", meters: 1000 }, { id: "b", meters: 2000 }, { id: "c", meters: 3000 }]));
  h.homeSpeed.handlers.change();
  assert.equal(dialog.open, true);
  assert.match(dialog.querySelector("p").textContent, /3 waarnemingen/);
  dialog.returnValue = "remove";
  dialog.onclose();
  assert.equal(h.storage.has(key), false);
  assert.equal(h.dispatched.at(-1).type, "wcc-observations-change");
  assert.ok(h.notices.includes("Waarnemingen verwijderd; de schuifbalk bepaalt nu de schatting."));
  assert.equal(h.timers.at(-1).delay, 4000, "the confirmation disappears by itself");
});

test("route framing anchors the runner bottom-left and keeps the route and GPS ahead visible", () => {
  const h = harness();
  const point = (x, y) => ({ x, y,
    add(other) { return point(this.x + other.x, this.y + other.y); },
    subtract(other) { return point(this.x - other.x, this.y - other.y); }
  });
  h.context.L = { point };
  h.context.RoutePlanner = { pointAt: (_, meters) => [meters / 100000, 0] };
  const route = { total: 10000, points: [[0, 0], [.04, 0], [.1, 0]], cumulative: [0, 4000, 10000] };
  let view, calls = 0;
  const map = {
    getSize: () => point(400, 500),
    project: (coords, zoom) => point(coords[1] * 256 * 2 ** zoom / 360, -coords[0] * 256 * 2 ** zoom / 360),
    unproject: (pixel, zoom) => [-pixel.y * 360 / (256 * 2 ** zoom), pixel.x * 360 / (256 * 2 ** zoom)],
    setView(center, zoom) { view = { center, zoom }; calls++; }
  };
  h.shell.focusRoutePosition(map, route, 0, [[0, 1]]);
  const offset = coords => map.project(coords, view.zoom).subtract(map.project(view.center, view.zoom)).add(point(200, 250));
  const runner = offset([0, 0]);
  assert.ok(Math.abs(runner.x - 120) < 1e-6 && Math.abs(runner.y - 400) < 1e-6);
  for (const coords of [[.08, 0], [0, 1]]) {
    const projected = offset(coords);
    assert.ok(projected.x > 24 && projected.x < 376 && projected.y > 24 && projected.y < 476);
  }
  assert.equal(calls, 1, "the map is only moved once, after the fitting zoom is computed");
  map.getSize = () => point(0, 0);
  h.shell.focusRoutePosition(map, route, 4000);
  assert.deepEqual(view.center, [.04, 0], "a hidden map still needs an initial center for markers and tooltips");
  assert.equal(view.zoom, 14);
});
