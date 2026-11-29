const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const source = readFileSync(join(__dirname, "wcc-shell.js"), "utf8");

function harness(values = {}, href = "file:///C:/wcc/strandknelpunten.html", now = Date.now()) {
  const storage = new Map(Object.entries(values)), timers = [], notices = [];
  const intervals = [];
  const node = (tagName = "DIV") => ({
    tagName, inert: false, open: false, hidden: false, dataset: {}, textContent: "",
    attributes: {}, classList: { values: {}, toggle(key, value) { this.values[key] = value; }, add() {} }, setAttribute(key, value) { this.attributes[key] = value; }, append() {}, prepend() {}, after() {}, focus() {},
    addEventListener() {}, showModal() { this.open = true; }, close() { this.open = false; }
  });
  const header = node("HEADER"), main = node("MAIN"), menu = node("DIALOG"), screen = node(), countdown = node();
  const videoEvents = {};
  const video = {
    ...node("VIDEO"), plays: 0,
    querySelectorAll: () => ["first", "second", "third", "fourth"].map(src => ({ src })),
    addEventListener(event, handler) { videoEvents[event] = handler; },
    play() { this.plays++; return Promise.resolve(); }
  };
  const title = node(), toggle = node();
  const choices = [
    { id: "wisselplanner", role: "deelnemer" },
    { id: "strandadvies", role: "deelnemer" },
    { id: "supporter", role: "supporter" },
    { id: "supporter-location", role: "supporter" }
  ].map(({ id, role }) => ({ ...node(), dataset: { wccChoice: id, wccOnly: role } }));
  const roles = ["deelnemer", "supporter"].map(role => ({ ...node(), dataset: { wccRole: role } }));
  const elements = { "startup-screen": screen, "menu": menu, "toggle": toggle, "startup-countdown": countdown };
  menu.querySelector = () => node();
  const context = {
    URL, Event, Date: class extends Date { static now() { return now; } },
    location: { href, assign(url) { this.assigned = url; } },
    history: { state: null, replaceState(state, unused, url) { context.location.href = url; } },
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    setTimeout(fn, delay) { const timer = { fn, delay, active: true }; timers.push(timer); return timer; },
    clearTimeout(timer) { if (timer) timer.active = false; },
    setInterval(fn, delay) { const timer = { fn, delay, active: true }; intervals.push(timer); return timer; },
    clearInterval(timer) { if (timer) timer.active = false; },
    document: {
      dispatchEvent() {},
      body: { children: [header, main, menu, screen], classList: { toggle() {} } },
      documentElement: { dataset: {} }, createElement: () => node(), createElementNS: () => node(),
      getElementById: id => elements[id],
      querySelector(selector) {
        if (selector === ".startup-video") return video;
        if (selector === "header") return header;
        return selector === "header h1" ? title : choices.find(button => selector.includes('"' + button.dataset.wccChoice + '"'));
      },
      querySelectorAll(selector) {
        if (selector === "[data-wcc-choice]") return choices;
        if (selector === "[data-wcc-only]") return choices;
        if (selector === "[data-wcc-role]") return roles;
        if (selector === "dialog[open]") return menu.open ? [menu] : [];
        return [{ ...node(), set textContent(message) { notices.push(message); } }];
      }
    }
  };
  runInNewContext(source, context);
  return { shell: context.WccShell, context, storage, timers, intervals, main, screen, countdown, choices, roles, notices, node, video, videoEvents, setNow(value) { now = value; } };
}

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

test("startup waits for a choice; the toggle only saves the role and Home stays open", () => {
  const h = harness({}, "file:///C:/wcc/index.html");
  h.shell.init("wisselplanner", "menu", "toggle");
  assert.equal(h.main.inert, true);
  assert.equal(h.timers.length, 0);
  assert.equal(h.intervals.length, 1);
  h.roles[1].onclick();
  assert.equal(h.storage.get("wcc-role-v1"), "supporter");
  assert.equal(h.timers.length, 0);
  assert.equal(h.context.location.assigned, undefined);
});

test("supporter home offers Waar zijn ze? and Waar ben ik?", () => {
  const h = harness({ "wcc-role-v1": "supporter" }, "file:///C:/wcc/supporter.html");
  h.shell.init("supporter", "menu", "toggle");
  assert.equal(h.choices[0].hidden, true);
  assert.equal(h.choices[1].hidden, true);
  assert.equal(h.choices[2].hidden, false);
  assert.equal(h.choices[2].classList.values.recommended, true);
  assert.equal(h.choices[3].hidden, false);
  assert.equal(h.choices[3].classList.values.recommended, false);
  h.roles[0].onclick();
  assert.equal(h.choices[0].hidden, false);
  assert.equal(h.choices[1].hidden, false);
  assert.equal(h.choices[2].hidden, true);
  assert.equal(h.choices[3].hidden, true);
});

test("Waar ben ik? opens the supporter locations view", () => {
  const h = harness({ "wcc-role-v1": "supporter" }, "file:///C:/wcc/supporter.html");
  h.shell.init("supporter", "menu", "toggle");
  h.choices[3].onclick();
  const url = new URL(h.context.location.assigned);
  assert.equal(url.pathname, "/C:/wcc/supporter.html");
  assert.equal(url.searchParams.get("wcc-view"), "me");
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

test("choosing an app transfers the map layer across local HTML files", () => {
  const h = harness({ "wcc-map-layer-v2": "luchtfoto" });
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
  assert.equal(h.storage.get("wcc-map-layer-v2"), "luchtfoto");
  assert.equal(h.storage.get("wcc-role-v1"), "deelnemer");
  assert.equal(h.main.inert, false);
  assert.equal(h.timers.length, 0);
  assert.equal(h.context.location.href, "file:///C:/wcc/index.html?scoutTheme=dark");
  assert.throws(() => h.shell.destination("unknown", "kaart", h.context.location.href), /Ongeldige/);
});

test("map layers restore imagery, save changes and use padded WMTS zoom identifiers", () => {
  const h = harness({ "wcc-map-layer-v2": "luchtfoto" }), layers = [], events = {};
  let active, collapsed = false;
  h.context.L = {
    tileLayer(url, options) {
      const layer = { url, options, on() {}, addTo() { active = this; } };
      layers.push(layer); return layer;
    },
    control: { layers: () => ({
      addTo() { return this; }, getContainer: () => ({ querySelector: () => h.node() }),
      collapse() { collapsed = true; }
    }) }
  };
  h.shell.addMapLayers({ on: (event, fn) => { events[event] = fn; } });
  assert.equal(active, layers[1]);
  assert.equal(layers[1].options.matrix({ z: 9 }), "09");
  events.baselayerchange({ layer: layers[0] });
  assert.equal(h.storage.get("wcc-map-layer-v2"), "kaart");
  assert.equal(collapsed, true);
});

test("map layers default to imagery when no layer preference is saved", () => {
  const h = harness(), layers = [];
  let active;
  h.context.L = {
    tileLayer(url, options) {
      const layer = { url, options, on() {}, addTo() { active = this; } };
      layers.push(layer); return layer;
    },
    control: { layers: () => ({
      addTo() { return this; }, getContainer: () => ({ querySelector: () => h.node() }),
      collapse() {}
    }) }
  };
  h.shell.addMapLayers({ on() {} });
  assert.equal(active, layers[1]);
});

test("invalid stored choices are reported and require a fresh choice", () => {
  const h = harness({ "wcc-role-v1": "unknown" });
  h.shell.init("strandadvies", "menu", "toggle");
  assert.ok(h.notices.some(message => message.includes("Voorkeur niet geladen")));
  assert.equal(h.timers.length, 0);
});
