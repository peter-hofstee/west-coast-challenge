// Bouwt supporter.html uit strandknelpunten.html (shell, route, Leaflet) plus de supporter-bestanden.
// Wordt aangeroepen door sync-shell.cjs, daarna is supporter.html klaar.
const fs = require("node:fs");
const path = require("node:path");
const read = name => fs.readFileSync(path.join(__dirname, name), "utf8");
const beach = read("strandknelpunten.html");
const index = read("index.html");
const cut = beach.indexOf("<header inert>");
if (cut < 0) throw new Error("Header ontbreekt in strandknelpunten.html.");
const header = beach.match(/<header inert>[\s\S]*?<\/header>/)?.[0];
const route = beach.match(/<script id="embedded-route"[^>]*>[\s\S]*?<\/script>/)?.[0];
const places = index.match(/<script id="embedded-places"[^>]*>[\s\S]*?<\/script>/)?.[0];
const leaflet = beach.match(/<script>\/\* Leaflet[\s\S]*?<\/script>/)?.[0];
const routeCore = beach.match(/<script id="route-core">[\s\S]*?<\/script>/)?.[0];
if (!header || !route || !places || !leaflet || !routeCore) throw new Error("Bronblok ontbreekt in de WCC-pagina's.");
const data = read("supporter-data.json");
const accesses = ["embedded-accesses", "embedded-walking-accesses"].flatMap(id => {
  const source = beach.match(new RegExp(`<script id="${id}"[^>]*>([\\s\\S]*?)<\\/script>`));
  if (!source) throw new Error("Strandopgangen ontbreken in strandknelpunten.html.");
  return JSON.parse(source[1]).filter(item => item.name && Array.isArray(item.point))
    .map(item => ({ k: "A", a: "beach_access", n: item.name, p: item.point }));
});
const supporterData = JSON.parse(data);
supporterData.items.push(...accesses);
const coreJs = read("supporter-core.js"), appJs = read("supporter-app.js");
const supporterDataJson = JSON.stringify(supporterData);
if (/<\/script/i.test(supporterDataJson + places.replace(/<\/script>$/, "") + coreJs + appJs)) throw new Error("Supporterbron bevat een script-einde.");
const prefix = beach.slice(0, cut).replace("<title>Voorbereiden - West Coast Challenge</title>", "<title>Waar zijn ze? - West Coast Challenge</title>");
const body = `${header}
  <main inert>
    <div class="supporter-views" role="group" aria-label="Supporterweergave">
      <button id="show-tracking" type="button" aria-pressed="true">Waar zijn ze?</button>
      <button id="show-location" type="button" aria-pressed="false">Waar ben ik?</button>
    </div>
    <p id="status" role="status" aria-live="polite"></p>
    <section id="tracking-view" class="panel" aria-label="Waar zijn ze?">
      <h2 id="tracking-title">Waar zijn ze?</h2>
      <p id="tracking-basis" class="muted tracking-basis"></p>
      <div id="tracker-map"></div>
      <button id="open-observation" data-wcc-share-location class="observation-open primary" type="button" title="Deel mijn GPS-locatie via WhatsApp">Deel mijn locatie via WhatsApp</button>
      <p id="tracking-summary" class="muted" aria-live="polite"></p>
      <ol id="observations" class="tracker-observations"></ol>
      <button id="reset-observations" class="tracker-reset" type="button" hidden>Reset waarnemingen</button>
    </section>
    <section id="location-view" class="panel" hidden aria-label="Waar ben ik?">
      <h2 id="location-title">Waar ben ik?</h2>
      <p id="location-basis" class="muted tracking-basis"></p>
      <div id="map"></div>
      <p id="team-prediction" class="tracker-summary" hidden aria-live="polite"></p>
      <button id="open-location-options" class="observation-open" type="button">Kies tijd, plaats en faciliteiten</button>
      <div class="actions">
        <button id="use-location" class="supporter-action" type="button" aria-label="Bij mijn locatie">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg>
          <span>Bij mijn locatie</span>
        </button>
        <button id="use-time" class="supporter-action" type="button" aria-label="Bij verwacht tijdstip">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
          <span>Bij verwacht tijdstip</span>
        </button>
      </div>
      <p id="focus-note" class="muted" role="status"></p>
      <h2 id="list-title"></h2>
      <ul id="list" class="supporter-list"></ul>
    </section>
  </main>
  <dialog id="observation-dialog" aria-labelledby="observation-title">
    <div class="dialog-header">
      <h2 id="observation-title">Geef waarneming door</h2>
      <form method="dialog"><button>Sluiten</button></form>
    </div>
    <form id="observation-form" class="time-entry">
      <label for="observation-time">Tijd van de passage</label>
      <input id="observation-time" class="time-24h" type="text" inputmode="text" pattern="([01][0-9]|2[0-3]):[0-5][0-9]" maxlength="5" placeholder="16:03" required>
      <button id="save-observation" class="icon-button" type="submit" aria-label="Waarneming toevoegen" title="Waarneming toevoegen" disabled>
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
      </button>
    </form>
    <form id="place-search-form">
      <div class="tracker-search">
        <input id="place-query" type="search" minlength="2" autocomplete="off" aria-label="Zoek een plaats" placeholder="Zoek een plaats" required>
        <button type="submit">Zoek</button>
        <button id="use-gps" class="icon-button" type="button" aria-label="Speld mijn huidige GPS-locatie" title="Speld mijn huidige GPS-locatie">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="10" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>
        </button>
      </div>
    </form>
    <ul id="place-results" class="tracker-results" aria-label="Gevonden plaatsen"></ul>
    <p id="selected-place" class="muted" aria-live="polite"></p>
    <p id="observation-status" role="status" aria-live="polite"></p>
  </dialog>
  <dialog id="location-options-dialog" aria-labelledby="location-options-title">
    <div class="dialog-header">
      <h2 id="location-options-title">Wat wil je weten?</h2>
      <form method="dialog"><button>Sluiten</button></form>
    </div>
    <form id="location-options-form">
      <fieldset>
        <legend>Waar zijn de lopers over…?</legend>
        <label for="expected-place">Kies tijd of plaats</label>
        <select id="expected-place"></select>
        <button id="correct-location-observation" type="button">Klopt dit niet? Geef waarneming door</button>
        <label id="forecast-time-field" hidden>Over <input id="forecast-minutes" type="number" min="0" max="180" step="1" value="30" disabled required> minuten</label>
        <div id="facility-place-fields" hidden>
          <label for="facility-place-query">Zoek een plaats langs de route</label>
          <div class="tracker-search">
            <input id="facility-place-query" type="search" minlength="2" autocomplete="off" placeholder="Zoek een plaats" disabled>
            <button id="facility-place-search" type="button">Zoek</button>
          </div>
          <ul id="facility-place-results" class="tracker-results" aria-label="Gevonden plaatsen"></ul>
          <p id="facility-place-selected" class="muted" aria-live="polite"></p>
        </div>
      </fieldset>
      <p id="location-options-error" class="error" role="alert" hidden></p>
      <fieldset class="facility-options">
        <legend>Faciliteiten</legend>
        <label><input type="checkbox" data-facility-kind="P" checked> Parkeerplaatsen (auto)</label>
        <label><input type="checkbox" data-facility-kind="H"> Eten en drinken</label>
        <label><input type="checkbox" data-facility-kind="T"> Toiletten</label>
        <label><input type="checkbox" data-facility-kind="A"> Strandopgangen</label>
      </fieldset>
      <button type="submit">Toon op kaart</button>
    </form>
  </dialog>
  <dialog id="settings-dialog" aria-labelledby="settings-title">
    <div class="dialog-header">
      <h2 id="settings-title">Menu</h2>
      <form method="dialog"><button>Sluiten</button></form>
    </div>
    <details><summary>Instellingen</summary>
      <div class="settings">
        <label>Wedstrijddatum<input id="date" type="date" value="2026-12-12"></label>
        <label>Starttijd<input id="time" class="time-24h" type="text" inputmode="text" pattern="([01][0-9]|2[0-3]):[0-5][0-9]" maxlength="5" value="04:30" required></label>
        <label>Teamsnelheid (km/u)<input id="speed" type="number" min="1" max="30" step=".1" value="10"></label>
      </div>
    </details>
  </dialog>
  <script>WccShell.init(new URLSearchParams(location.search).get("wcc-view") === "me" ? "supporter-location" : "supporter","settings-dialog","open-settings");</script>
  ${route}
  ${places}
  <script id="supporter-data" type="application/json">${supporterDataJson}</script>
  ${leaflet}
  ${routeCore}
  <script id="supporter-core">
${coreJs}</script>
  <script id="supporter-app">
${appJs}</script>
</body>
</html>
`;
const style = `<style id="supporter-style">
#map { height: min(68vh, 600px); min-height: 360px; }
#tracker-map { height: min(60vh, 520px); min-height: 320px; }
#tracker-map { margin: 0 0 12px; }
.supporter-views { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 12px auto; width: min(460px, calc(100% - 24px)); }
.supporter-views button[aria-pressed="true"] { border-color: var(--cp-accent); background: var(--cp-accent); color: var(--cp-accent-fg); font-weight: 700; }
#tracking-view[hidden], #location-view[hidden] { display: none; }
#location-options-dialog { width: min(520px, calc(100% - 24px)); max-width: min(520px, calc(100% - 24px)); }
#location-options-form { display: grid; gap: 8px; max-height: 72vh; overflow-y: auto; }
#location-options-form fieldset { display: grid; gap: 6px; margin: 4px 0; }
#location-options-form fieldset label, .facility-options label { display: flex; align-items: center; gap: 8px; }
#location-options-form [hidden] { display: none; }
#location-options-form input[type="number"] { width: 84px; min-height: 44px; }
#location-options-form select { width: 100%; min-height: 44px; }
.facility-options { display: grid; gap: 4px; }
.facility-options input { width: 18px; min-height: 18px; }
.time-24h { font-variant-numeric: tabular-nums; }
.tracker-search { display: flex; align-items: center; gap: 6px; margin: 4px 0 8px; }
.tracker-search input { flex: 1; min-width: 0; }
.tracker-search input::placeholder { color: var(--cp-text-muted); opacity: 1; }
.tracker-search > button[type="submit"] { padding-inline: 10px; }
.icon-button { box-sizing: border-box; display: inline-grid; flex: 0 0 44px; place-items: center; width: 44px; height: 44px; min-height: 44px; padding: 8px; }
.icon-button svg { width: 22px; height: 22px; }
.tracker-search .icon-button { margin: 0; }
.time-entry { display: flex; align-items: center; gap: 6px; }
.time-entry label { flex: 0 0 auto; white-space: nowrap; }
.time-entry #observation-time { flex: 1; min-width: 0; }
.time-entry .icon-button { margin: 0; }
.tracking-basis { margin: -8px 0 12px; font-size: .9em; }
.observation-open { width: 100%; margin-bottom: 12px; }
.leaflet-container .wcc-position-label { box-sizing: border-box; max-width: min(125px, calc((100vw - 64px) / 2)); white-space: normal; overflow-wrap: anywhere; text-align: center; font-weight: 400; }
.supporter-prediction-icon { border: 0; background: transparent; }
.supporter-prediction-marker { box-sizing: border-box; display: grid; place-items: center; width: 32px; height: 32px; border: 3px solid #fff; border-radius: 50%; background: #7b1fa2; color: #fff; box-shadow: 0 1px 5px rgba(0,0,0,.45); font: 700 21px/1 Arial, sans-serif; }
.tracker-results, .tracker-observations { display: grid; gap: 8px; margin: 8px 0; padding: 0; list-style: none; }
.tracker-observations { counter-reset: observations; }
.tracker-results button { width: 100%; text-align: left; }
.tracker-observation { padding: 8px; border: 1px solid var(--cp-border); }
.tracker-observation p { margin: 4px 0; }
.tracker-observation .actions { display: flex; justify-content: flex-end; gap: 8px; }
.tracker-delete { display: inline-grid; flex: 0 0 36px; place-items: center; width: 36px; height: 36px; min-height: 36px; padding: 6px; }
.tracker-delete svg { width: 20px; height: 20px; }
.tracker-summary { display: grid; gap: 2px; padding: 5px 8px; border-left: 3px solid var(--cp-accent); background: var(--cp-surface-soft); }
.tracker-summary p { margin: 0; }
.tracker-overview { grid-template-columns: minmax(0, 1.5fr) minmax(150px, 1fr); gap: 8px; padding: 0; border: 0; background: transparent; }
.tracker-details, .tracker-finish { display: grid; align-content: center; gap: 3px; padding: 8px; border-radius: 6px; }
.tracker-details { border: 1px solid var(--cp-border); background: var(--cp-surface-soft); }
.tracker-finish { border: 2px solid var(--cp-accent); background: var(--cp-accent); color: var(--cp-accent-fg); }
.tracker-finish .muted { color: inherit; opacity: .85; }
.tracker-finish strong { font-size: clamp(1.05rem, 3vw, 1.35rem); }
.tracker-reset { margin-top: 8px; }
.tracker-search input, #observation-time { width: 100%; min-height: 44px; }
.supporter-action { display: inline-flex; align-items: center; gap: 8px; }
.supporter-action svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.supporter-check { display: flex; align-items: center; gap: 8px; min-height: 44px; }
.supporter-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.supporter-item { padding: 8px; border: 1px solid var(--cp-border); }
.supporter-item p { margin: 4px 0; }
.supporter-head { display: grid; grid-template-columns: auto 1fr; gap: 2px 8px; width: 100%; text-align: left; background: transparent; border: 0; padding: 0; color: inherit; }
.supporter-head .muted { grid-column: 2; }
.supporter-kind { grid-row: span 2; display: grid; place-items: center; width: 28px; height: 28px; background: var(--cp-accent); color: var(--cp-accent-fg); font-weight: 700; }
@media (max-width: 560px) { .tracker-overview { grid-template-columns: 1fr; } }
</style>
`;
const page = prefix.replace("</head>", style + "</head>") + body;
fs.writeFileSync(path.join(__dirname, "supporter.html"), page.replace(/[ \t]+(?=\r?$)/gm, ""));
console.log("Built supporter.html");
