const fs = require("node:fs");
const path = require("node:path");
const js = fs.readFileSync(path.join(__dirname, "wcc-shell.js"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "wcc-shell.css"), "utf8");
const routeCore = fs.readFileSync(path.join(__dirname, "index.html"), "utf8").match(/<script id="route-core">([\s\S]*?)<\/script>/)?.[1];
if (!routeCore) throw new Error("Route core missing in index.html.");
const beachHtml = fs.readFileSync(path.join(__dirname, "strandknelpunten.html"), "utf8");
const beachSources = ["beach-core", "embedded-walking-accesses", "embedded-coastal-accesses"].map(id => {
  const content = beachHtml.match(new RegExp(`<script id="${id}"[^>]*>([\\s\\S]*?)</script>`))?.[1];
  if (!content) throw new Error("Beach source missing: " + id);
  return [id, content];
});
if (/<\/script\b/i.test(js) || /<\/style\b/i.test(css)) throw new Error("Shared source contains an HTML closing tag.");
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
      </dialog>
      <h1 class="startup-title">West Coast<br>Challenge</h1>
      <p class="startup-date">12 december 2026 · 04:30</p>
      <p id="startup-countdown" class="startup-countdown" role="timer" aria-label="Aftellen tot de start" aria-live="off"></p>
      <div class="role-toggle" role="group" aria-label="Rol">
        <button type="button" data-wcc-role="deelnemer" aria-pressed="true">Deelnemer</button>
        <button type="button" data-wcc-role="supporter" aria-pressed="false">Supporter</button>
      </div>
      <div class="start-choices">
        <button type="button" data-wcc-choice="strandadvies" data-wcc-only="deelnemer"><strong>Voorbereiden</strong><small>Knelpunten, hoogwater en opgangen per stuk</small></button>
        <button type="button" data-wcc-choice="wisselplanner" data-wcc-only="deelnemer"><strong>Onderweg</strong><small>Volgende wissel, opgang en navigatie</small></button>
        <button type="button" data-wcc-choice="supporter" data-wcc-only="supporter" hidden><strong>Waar zijn ze?</strong><small>Passages, tempo en verwachte finish</small></button>
        <button type="button" data-wcc-choice="supporter-location" data-wcc-only="supporter" hidden><strong>Waar ben ik?</strong><small>Voorzieningen, parkeren en strandopgangen</small></button>
      </div>
      <section class="wcc-home-speed" aria-label="Verwachte teamsnelheid">
        <input id="wcc-home-speed" type="range" min="1" max="30" step="0.1" value="10" aria-label="Verwachte teamsnelheid">
        <output id="wcc-home-speed-value" for="wcc-home-speed"></output>
        <p id="wcc-home-finish" aria-live="polite"></p>
      </section>
      <p id="wcc-message" role="status"></p>
    </div>
      <footer class="startup-footer">
        <span>Meer info → <a href="https://www.westcoastchallenge.nl/" target="_blank" rel="noopener noreferrer">westcoastchallenge.nl</a></span>
        <span class="startup-copyright">© 2026 Peter Hofstee - fouten voorbehouden.</span>
      </footer>
  </div>

  `;
for (const file of ["strandknelpunten.html", "index.html"]) {
  const target = path.join(__dirname, file);
  let html = fs.readFileSync(target, "utf8");
  html = html.replace(/<link rel="(?:manifest|apple-touch-icon)"[^>]*>\s*/g, "")
    .replace(/<meta name="apple-mobile-web-app-capable"[^>]*>\s*/g, "");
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
