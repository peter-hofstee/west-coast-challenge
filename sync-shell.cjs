const fs = require("node:fs");
const path = require("node:path");
const js = fs.readFileSync(path.join(__dirname, "wcc-shell.js"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "wcc-shell.css"), "utf8");
const routeCore = fs.readFileSync(path.join(__dirname, "index.html"), "utf8").match(/<script id="route-core">([\s\S]*?)<\/script>/)?.[1]?.replace(/^\r?\n/, "");
if (!routeCore) throw new Error("Route core missing in index.html.");
const beachHtml = fs.readFileSync(path.join(__dirname, "strandknelpunten.html"), "utf8");
const beachSources = ["beach-core", "embedded-walking-accesses", "embedded-coastal-accesses"].map(id => {
  const content = beachHtml.match(new RegExp(`<script id="${id}"[^>]*>([\\s\\S]*?)</script>`))?.[1];
  if (!content) throw new Error("Beach source missing: " + id);
  return [id, content];
});
if (/<\/script\b/i.test(js) || /<\/style\b/i.test(css)) throw new Error("Shared source contains an HTML closing tag.");
// Compact route table for the home time slider: every 500 m the route point and its nearest built-in place.
const routeStops = (() => {
  const index = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
  const sandbox = {}; sandbox.globalThis = sandbox;
  require("node:vm").runInNewContext(routeCore, sandbox);
  const planner = sandbox.RoutePlanner;
  const data = id => JSON.parse(index.match(new RegExp(`<script id="${id}"[^>]*>([\\s\\S]*?)</script>`))?.[1] ?? "null");
  const route = planner.prepare(data("embedded-route")), places = data("embedded-places");
  if (!Array.isArray(places) || !places.length) throw new Error("Places missing in index.html.");
  const step = 500, stops = [];
  for (let meters = 0; meters < route.total + step; meters += step) {
    const point = planner.pointAt(route, Math.min(meters, route.total));
    stops.push([+point[0].toFixed(5), +point[1].toFixed(5), planner.nearestPlace(point, places).name]);
  }
  return JSON.stringify({ step, total: Math.round(route.total), stops }).replace(/</g, "\\u003c");
})();
const videos = [
  "20261025_090339-h264.mp4",
  "20261025_081635-h264.mp4",
  "20261025_101800-h264.mp4",
  "Videoproject-h264.mp4"
];
const sources = videos.map(file => {
  const video = fs.readFileSync(path.join(__dirname, file)).toString("base64");
  return `<source data-wcc-video="${file}" src="data:video/mp4;base64,${video}" type="video/mp4">`;
}).join("\n");
const stopwatch = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="14" r="7"/><path d="M12 10v4l2 2M10 3h4M12 3v4"/></svg>`;
const startupMedia = `<div class="startup-media" aria-hidden="true">
    <video class="startup-video" autoplay muted playsinline preload="auto">
      ${sources}
    </video>
  </div>`;
const startupCopy = `<div class="startup-copy">
      <button type="button" id="wcc-about-open" class="wcc-about-open" aria-haspopup="dialog" aria-label="Over deze app" title="Over deze app"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg></button>
      <dialog id="wcc-about" class="wcc-about" aria-labelledby="wcc-about-title">
        <div class="dialog-header"><h2 id="wcc-about-title">Over deze app</h2><form method="dialog"><button>Sluiten</button></form></div>
        <p>Deze app is bedacht door Peter &amp; Lennart, zelf deelnemers aan de West Coast Challenge. We wilden onderweg snel weten waar het strand lastig wordt, waar we kunnen wisselen en waar we elkaar terugvinden.</p>
        <p>Voorbereiden helpt vooraf met knelpunten, hoogwater en opgangen. Onderweg toont tijdens de race de volgende wissel en opgang. Supporters zien waar het team ongeveer is.</p>
        <p>Alles werkt offline en zonder account. Dit is geen officiële WCC-app: controleer opgangen en regels altijd ter plaatse.</p>
        <div class="wcc-about-actions">
          <a href="https://www.westcoastchallenge.nl/" target="_blank" rel="noopener noreferrer">WCC-website →</a>
          <a href="https://www.samenvoorknrm.nl/fundraisers/onverantwoord-fanatiek" target="_blank" rel="noopener noreferrer">Doneer aan ons team →</a>
        </div>
      </dialog>
      <h1 class="startup-title">West Coast<br>Challenge</h1>
      <p class="startup-date">12 december 2026 · 04:30</p>
      <p id="startup-countdown" class="startup-countdown" role="timer" aria-label="Aftellen tot de start" aria-live="off"></p>
      <div class="role-toggle" role="group" aria-label="Rol">
        <button type="button" data-wcc-role="deelnemer" aria-pressed="true">Strijders</button>
        <button type="button" data-wcc-role="supporter" aria-pressed="false">Supporters</button>
      </div>
      <div class="start-choices">
        <button type="button" data-wcc-choice="strandadvies" data-wcc-only="deelnemer"><strong>Voorbereiden</strong><small>Knelpunten, hoogwater en opgangen per stuk</small></button>
        <div class="wcc-onroad-choices" data-wcc-only="deelnemer">
          <button type="button" data-wcc-choice="wisselplanner"><strong>Onderweg</strong><small>Volgende wissel, opgang en navigatie</small></button>
          <button class="wcc-share-location" type="button" data-wcc-share-location aria-label="Deel onze locatie via WhatsApp" title="Deel onze locatie via WhatsApp"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a9 9 0 0 1-13.5 7.8L3 21l1.5-4.8A9 9 0 1 1 21 11.5Z"/><path d="m8 7 2 3-1 1c1 2 2 3 4 4l1-1 3 1c0 2-1 3-3 2-4-1-7-4-8-7 0-2 0-3 2-3Z"/></svg></button>
        </div>
        <button type="button" data-wcc-choice="supporter" data-wcc-only="supporter" hidden><strong>Waar zijn ze?</strong><small>Passages, tempo en verwachte finish</small></button>
        <button type="button" data-wcc-choice="supporter-location" data-wcc-only="supporter" hidden><strong>Waar ben ik?</strong><small>Voorzieningen, parkeren en strandopgangen</small></button>
      </div>
      <section class="wcc-home-speed" aria-label="Verwachte teamsnelheid">
        <input id="wcc-home-speed" type="range" min="8" max="15" step="0.1" value="10" aria-label="Verwachte teamsnelheid">
        <output id="wcc-home-speed-value" for="wcc-home-speed"></output>
        <p id="wcc-home-finish" aria-live="polite"></p>
      </section>
      <section class="wcc-home-speed wcc-home-time" aria-label="Simuleer tijdstip op wedstrijddag">
        <div class="wcc-time-track">
          <span id="wcc-home-start" class="wcc-cutoff wcc-start" role="img"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M10 8l6 4-6 4z"/></svg></span>
          <span id="wcc-home-sunrise" class="wcc-sun" role="img" hidden><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 18a7 7 0 0 1 14 0M2 18h20M12 3v5M9 6l3-3 3 3M4.2 10.2l1.4 1.4M19.8 10.2l-1.4 1.4"/></svg></span>
          <span id="wcc-home-sunset" class="wcc-sun" role="img" hidden><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 18a7 7 0 0 1 14 0M2 18h20M12 3v5M9 5l3 3 3-3M4.2 10.2l1.4 1.4M19.8 10.2l-1.4 1.4"/></svg></span>
          <input id="wcc-home-time" type="range" min="270" max="1200" step="5" value="270" aria-label="Simuleer tijdstip op wedstrijddag (04:30 tot 20:00)" aria-describedby="wcc-home-time-place">
          <span class="wcc-cutoff" data-wcc-cutoff="0" role="img" hidden>${stopwatch}</span>
          <span class="wcc-cutoff" data-wcc-cutoff="1" role="img" hidden>${stopwatch}</span>
          <span class="wcc-cutoff" data-wcc-cutoff="2" role="img" hidden><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h12l-2.5 4L17 12H5"/></svg></span>
        </div>
        <span><output id="wcc-home-time-value" for="wcc-home-time"></output> <button id="wcc-home-time-now" type="button" hidden>Nu</button></span>
        <p id="wcc-home-time-place" aria-live="polite"></p>
        <script id="wcc-route-stops" type="application/json">${routeStops}</script>
      </section>
      <p id="wcc-message" role="status"></p>
    </div>
      <footer class="startup-footer">
        <span class="startup-emergency">Nood op zee of strand: <a href="tel:112">112</a> · Kustwacht <a href="tel:09000111">0900-0111</a></span>
        <span class="startup-copyright">© 2026 Peter Hofstee - fouten voorbehouden.</span>
      </footer>
  </div>

  `;
for (const file of ["strandknelpunten.html", "index.html"]) {
  const target = path.join(__dirname, file);
  let html = fs.readFileSync(target, "utf8");
  html = html.replace(/<link rel="(?:manifest|apple-touch-icon)"[^>]*>\s*/g, "")
    .replace(/<meta name="(?:apple-mobile-web-app-capable|wcc-version)"[^>]*>\s*/g, "");
  html = html.replace("</head>", '<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="icon-192.png?v=2">\n<meta name="apple-mobile-web-app-capable" content="yes">\n</head>');
  for (const [id, content] of beachSources) {
    const pattern = new RegExp(`(<script id="${id}"[^>]*>)[\\s\\S]*?(</script>)`);
    if (!pattern.test(html)) throw new Error("Beach source placeholder missing in " + file + ": " + id);
    html = html.replace(pattern, (_, start, end) => start + content + end);
  }
  for (const [id, tag, content] of [["wcc-shell-style", "style", css], ["wcc-shell", "script", js], ["route-core", "script", routeCore]]) {
    const pattern = new RegExp(`(<${tag} id="${id}">)[\\s\\S]*?(</${tag}>)`);
    if (!pattern.test(html)) throw new Error("Shared source placeholder missing in " + file + ": " + id);
    html = html.replace(pattern, (_, start, end) => start + "\n" + content + end);
  }
  const mediaPattern = /<div class="startup-media"[^>]*>[\s\S]*?<\/div>|<img class="startup-photo"[^>]*>/;
  if (!mediaPattern.test(html)) throw new Error("Startup media placeholder missing in " + file);
  html = html.replace(mediaPattern, () => startupMedia);
  const copyPattern = /<div class="startup-copy">[\s\S]*?(?=<header)/;
  if (!copyPattern.test(html)) throw new Error("Startup copy missing in " + file);
  html = html.replace(copyPattern, () => startupCopy);
  html = html.replace(/aria-label="West Coast Challenge - [^"]*"/, "aria-label=\"West Coast Challenge\"");
  fs.writeFileSync(target, html);
  console.log("Updated shared interface in " + file);
}
require("./build-supporter.cjs");
// Content-hash build version: the apps compare it with version.json to reload after a new deploy.
const appFiles = ["index.html", "strandknelpunten.html", "supporter.html"];
const versionMeta = /<meta name="wcc-version"[^>]*>\s*/g;
const appPages = appFiles.map(file => fs.readFileSync(path.join(__dirname, file), "utf8").replace(versionMeta, ""));
const hash = require("node:crypto").createHash("sha256");
for (const page of appPages) hash.update(page);
const version = hash.digest("hex").slice(0, 12);
appFiles.forEach((file, index) => {
  fs.writeFileSync(path.join(__dirname, file), appPages[index].replace("</head>", `<meta name="wcc-version" content="${version}">\n</head>`));
});
fs.writeFileSync(path.join(__dirname, "version.json"), JSON.stringify({ version }) + "\n");
console.log("Build version " + version);
