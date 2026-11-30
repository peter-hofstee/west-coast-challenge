"use strict";
globalThis.WccShell = (() => {
  const apps = {
    strandadvies: { name: "Strandadvies", file: "strandknelpunten.html", role: "supporter" },
    wisselplanner: { name: "Wisselplanner", file: "index.html", role: "deelnemer" },
    supporter: { name: "Waar zijn ze?", file: "supporter.html", role: "supporter", view: "they" },
    "supporter-location": { name: "Waar ben ik?", file: "supporter.html", role: "supporter", view: "me" }
  };
  const roleKey = "wcc-role-v1", layerKey = "wcc-map-layer-v3", speedKey = "wcc-team-speed-v1";
  let currentApp, menu, timer, expandedMap;
  let speedInput, speedOutput, finishOutput, installPrompt;
  const mapLayers = [];
  const startTime = new Date("2026-12-12T04:30:00+01:00").getTime();

  function updateCountdown() {
    const countdown = document.getElementById("startup-countdown");
    if (!countdown) throw new Error("Afteller voor de WCC-start ontbreekt.");
    const remaining = startTime - Date.now();
    if (remaining <= 0) {
      countdown.textContent = "De start is geweest.";
      return;
    }
    const totalSeconds = Math.floor(remaining / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const twoDigits = value => String(value).padStart(2, "0");
    countdown.textContent = `${twoDigits(days)} d ${twoDigits(hours)} u ${twoDigits(minutes)} m ${twoDigits(seconds)} s`;
  }

  function initVideos() {
    const video = document.querySelector(".startup-video");
    if (!video) throw new Error("Video voor de WCC-home ontbreekt.");
    const sources = Array.from(video.querySelectorAll("source"), source => source.src);
    if (!sources.length) throw new Error("Videobestanden voor de WCC-home ontbreken.");
    let index = 0;
    video.loop = false;
    video.addEventListener("ended", () => {
      index = (index + 1) % sources.length;
      video.src = sources[index];
      video.play().catch(error => {
        if (error.name === "AbortError" || error.name === "NotAllowedError") return;
        report("Homevideo " + (index + 1) + " kon niet starten: " + error.message);
      });
    });
    video.addEventListener("error", () => report("Homevideo " + (index + 1) + " kon niet worden afgespeeld."));
  }

  function report(message) {
    for (const node of document.querySelectorAll("#status, #wcc-message, .wcc-menu-status")) {
      node.textContent = message; node.classList.add("error");
    }
  }
  function read(key, allowed) {
    try {
      const value = localStorage.getItem(key);
      if (value !== null && !allowed.includes(value)) throw new Error("Ongeldige bewaarde keuze.");
      return value;
    } catch (error) {
      report("Voorkeur niet geladen: " + error.message + " Kies opnieuw.");
      return null;
    }
  }
  function write(key, value) {
    try { localStorage.setItem(key, value); }
    catch (error) { report("Keuze niet bewaard: " + error.message + " Kies bij een volgend bezoek opnieuw."); }
  }
  function destination(id, layer, href, role = "deelnemer") {
    if (!apps[id] || !["kaart", "luchtfoto"].includes(layer) || !["deelnemer", "supporter"].includes(role)) throw new Error("Ongeldige onderdeel-, kaart- of rolkeuze.");
    const url = new URL(apps[id].file, href);
    url.searchParams.set("wcc-open", "1");
    url.searchParams.set("wcc-layer", layer);
    url.searchParams.set("wcc-role", role);
    if (apps[id].view) url.searchParams.set("wcc-view", apps[id].view);
    const theme = new URL(href).searchParams.get("scoutTheme");
    if (theme === "light" || theme === "dark") url.searchParams.set("scoutTheme", theme);
    return url.href;
  }
  function visible(open) {
    document.getElementById("startup-screen").hidden = !open;
    document.body.classList.toggle("wcc-home-open", open);
    for (const node of document.body.children) {
      if (!["SCRIPT", "STYLE"].includes(node.tagName) && node.id !== "startup-screen") node.inert = open;
    }
    if (!open) document.dispatchEvent(new Event("wcc-app-open"));
  }
  function choose(id) {
    clearTimeout(timer);
    if (!apps[id]) { report("Onbekend onderdeel."); return; }
    const role = read(roleKey, ["deelnemer", "supporter"]) || "deelnemer";
    write(roleKey, role);
    if (menu.open) menu.close();
    if (id === currentApp) {
      visible(false);
      document.querySelector("header h1").focus();
    } else {
      const url = new URL(destination(id, read(layerKey, ["kaart", "luchtfoto"]) || "luchtfoto", location.href, role));
      url.searchParams.set("wcc-speed", String(teamSpeed(10)));
      location.assign(url.href);
    }
  }
  function setCurrentApp(id) {
    if (!apps[id]) throw new Error("Onbekend onderdeel.");
    currentApp = id;
    document.documentElement.dataset.wccApp = id;
  }
  const appForRole = role => role === "supporter" ? "supporter" : "wisselplanner";
  function showRole(role) {
    for (const button of document.querySelectorAll("[data-wcc-role]")) {
      button.setAttribute("aria-pressed", String(button.dataset.wccRole === role));
    }
    for (const button of document.querySelectorAll("[data-wcc-only]")) button.hidden = button.dataset.wccOnly !== role;
    for (const button of document.querySelectorAll("[data-wcc-choice]")) {
      button.classList.toggle("recommended", button.dataset.wccChoice === appForRole(role));
    }
  }
  function selectRole(role) {
    write(roleKey, role); showRole(role);
  }
  function home() {
    clearTimeout(timer);
    for (const dialog of document.querySelectorAll("dialog[open]")) dialog.close();
    visible(true);
    const role = read(roleKey, ["deelnemer", "supporter"]) || "deelnemer";
    showRole(role);
    document.querySelector('[data-wcc-choice="' + appForRole(role) + '"]').focus();
  }
  function init(id, menuId, toggleId) {
    if (!apps[id]) throw new Error("Onbekend WCC-onderdeel.");
    initVideos();
    updateCountdown();
    setInterval(updateCountdown, 1000);
    currentApp = id;
    document.documentElement.dataset.wccApp = id;
    menu = document.getElementById(menuId);
    const toggle = document.getElementById(toggleId);
    toggle.hidden = false;
    const title = document.querySelector("header h1");
    title.textContent = "WCC - " + apps[id].name; title.tabIndex = -1;
    toggle.setAttribute("aria-label", "Menu"); toggle.title = "Menu";
    toggle.setAttribute("aria-haspopup", "dialog"); toggle.setAttribute("aria-expanded", "false");
    toggle.onclick = () => { menu.showModal(); toggle.setAttribute("aria-expanded", "true"); };
    menu.addEventListener("close", () => toggle.setAttribute("aria-expanded", "false"));
    menu.addEventListener("keydown", event => {
      if (event.key === "Escape") { event.preventDefault(); menu.close(); }
    });
    const nav = document.createElement("nav"); nav.className = "wcc-nav"; nav.setAttribute("aria-label", "Onderdelen");
    for (const [key, app] of Object.entries(apps)) {
      const button = document.createElement("button"); button.type = "button"; button.textContent = app.name;
      if (key === id) button.setAttribute("aria-current", "page");
      button.onclick = () => choose(key); nav.append(button);
    }
    const notice = document.createElement("p"); notice.className = "wcc-menu-status"; notice.setAttribute("role", "status");
    menu.querySelector(".dialog-header").after(nav, notice);
    initSpeedMenu(nav);
    initInstallation(notice);
    const homeButton = document.createElement("button"); homeButton.type = "button"; homeButton.className = "wcc-home-button";
    homeButton.setAttribute("aria-label", "Home"); homeButton.title = "Home";
    const homeIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    homeIcon.setAttribute("viewBox", "0 0 24 24"); homeIcon.setAttribute("aria-hidden", "true");
    const homePath = document.createElementNS("http://www.w3.org/2000/svg", "path");
    homePath.setAttribute("d", "M3 11 12 4l9 7M5 10v10h5v-6h4v6h5V10");
    for (const [key, value] of Object.entries({ fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" })) homePath.setAttribute(key, value);
    homeIcon.append(homePath); homeButton.append(homeIcon); homeButton.onclick = () => home();
    document.querySelector("header").prepend(homeButton);
    for (const button of document.querySelectorAll("[data-wcc-role]")) {
      button.onclick = () => selectRole(button.dataset.wccRole);
    }
    for (const button of document.querySelectorAll("[data-wcc-choice]")) {
      button.onclick = () => choose(button.dataset.wccChoice);
    }
    const url = new URL(location.href), opened = url.searchParams.get("wcc-open") === "1";
    const layer = url.searchParams.get("wcc-layer");
    if (layer !== null) {
      if (["kaart", "luchtfoto"].includes(layer)) write(layerKey, layer);
      else report("Onbekende kaartlaag; kies Kaart of Luchtfoto.");
    }
    const role = url.searchParams.get("wcc-role");
    if (role !== null) {
      if (["deelnemer", "supporter"].includes(role)) write(roleKey, role);
      else report("Onbekende rol; kies Deelnemer of Supporter.");
    }
    const speed = url.searchParams.get("wcc-speed");
    if (speed !== null) {
      if (validSpeed(Number(speed))) write(speedKey, String(Number(speed)));
      else report("Ongeldige teamsnelheid; kies 1 tot 30 km/u.");
    }
    url.searchParams.delete("wcc-speed");
    url.searchParams.delete("wcc-open"); url.searchParams.delete("wcc-layer"); url.searchParams.delete("wcc-role");
    if (url.href !== location.href) history.replaceState(history.state, "", url.href);
    history.scrollRestoration = "manual";
    if (opened) { write(roleKey, read(roleKey, ["deelnemer", "supporter"]) || "deelnemer"); visible(false); }
    else home();
  }
  function addMapExpander(map) {
    const control = L.control({ position: "topright" });
    control.onAdd = () => {
      const box = document.createElement("div");
      box.className = "leaflet-control wcc-map-expander";
      const button = document.createElement("button");
      button.type = "button";
      const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      icon.setAttribute("viewBox", "0 0 24 24"); icon.setAttribute("aria-hidden", "true");
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      for (const [key, value] of Object.entries({ fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" })) path.setAttribute(key, value);
      icon.append(path); button.append(icon); box.append(button);
      const label = expanded => {
        button.title = expanded ? "Verklein kaart" : "Vergroot kaart";
        button.setAttribute("aria-label", button.title);
        button.setAttribute("aria-pressed", String(expanded));
        path.setAttribute("d", expanded ?
          "M3 9h6V3m0 6L3 3M15 3v6h6m-6 0 6-6M3 15h6v6m0-6-6 6M15 21v-6h6m-6 0 6 6" :
          "M9 3H3v6m0-6 6 6M15 3h6v6m0-6-6 6M3 15v6h6m-6 0 6-6M21 15v6h-6m6 0-6-6");
      };
      const resize = expanded => {
        map.getContainer().classList.toggle("wcc-map-expanded", expanded);
        document.body.classList.toggle("wcc-map-expanded-page", expanded);
        label(expanded);
        map.invalidateSize();
        button.focus();
      };
      label(false);
      button.onclick = () => {
        const wasExpanded = expandedMap?.map === map;
        if (expandedMap) expandedMap.restore();
        if (!wasExpanded) {
          resize(true);
          expandedMap = { map, restore() { resize(false); expandedMap = null; } };
        }
      };
      L.DomEvent.disableClickPropagation(box);
      L.DomEvent.disableScrollPropagation(box);
      return box;
    };
    control.addTo(map);
    map.on("unload", () => { if (expandedMap?.map === map) expandedMap.restore(); });
  }
  function addMapLayers(map) {
    if (!mapLayers.length) addEventListener("keydown", event => {
      if (!expandedMap) return;
      if (event.key === "Escape") {
        expandedMap.restore(); event.preventDefault();
      } else if (event.key === "Tab") {
        const stops = [...expandedMap.map.getContainer().querySelectorAll("a[href], button, input, [tabindex]")]
          .filter(node => node.tabIndex >= 0 && !node.disabled && node.getClientRects().length);
        const index = stops.indexOf(document.activeElement);
        if (stops.length && (event.shiftKey ? index <= 0 : index < 0 || index === stops.length - 1)) {
          stops[event.shiftKey ? stops.length - 1 : 0].focus(); event.preventDefault();
        }
      }
    });
    const street = L.tileLayer("https://service.pdok.nl/brt/achtergrondkaart/wmts/v2_0/standaard/EPSG:3857/{z}/{x}/{y}.png", {
      maxZoom: 19, attribution: 'Kaart: <a href="https://www.pdok.nl/">PDOK BRT</a> (Kadaster, CC BY 4.0)'
    });
    const aerial = L.tileLayer("https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_ortho25/EPSG:3857/{matrix}/{x}/{y}.jpeg", {
      maxZoom: 19, matrix: tile => String(tile.z).padStart(2, "0"),
      attribution: 'Luchtfoto: <a href="https://www.pdok.nl/">PDOK</a>'
    });
    for (const [name, layer] of [["Kaart", street], ["Luchtfoto", aerial]]) {
      let warned = false;
      layer.on("tileerror", () => {
        if (!warned) {
          warned = true;
          report(name + " niet beschikbaar; route en punten blijven zichtbaar. Controleer internet of kies de andere kaartlaag.");
        }
      });
    }
    (read(layerKey, ["kaart", "luchtfoto"]) === "kaart" ? street : aerial).addTo(map);
    const control = L.control.layers({ Kaart: street, Luchtfoto: aerial }, null, { position: "topright", collapsed: true }).addTo(map);
    const toggle = control.getContainer().querySelector(".leaflet-control-layers-toggle");
    toggle.title = "Kaartlagen"; toggle.setAttribute("aria-label", "Kaartlagen");
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24"); icon.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M12 3 3 8l9 5 9-5-9-5M3 12l9 5 9-5M3 16l9 5 9-5");
    for (const [key, value] of Object.entries({ fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" })) path.setAttribute(key, value);
    icon.append(path); toggle.append(icon);
    map.on("baselayerchange", event => {
      const imagery = event.layer === aerial;
      write(layerKey, imagery ? "luchtfoto" : "kaart");
      for (const other of mapLayers) {
        if (other.map === map) continue;
        other.map.removeLayer(imagery ? other.street : other.aerial);
        const selected = imagery ? other.aerial : other.street;
        if (!other.map.hasLayer(selected)) selected.addTo(other.map);
        other.control.collapse();
      }
      control.collapse();
    });
    addMapExpander(map);
    mapLayers.push({ map, street, aerial, control });
  }
  function focusRoutePosition(map, route, meters, additionalPoints = []) {
    const size = map.getSize();
    const here = RoutePlanner.pointAt(route, meters);
    if (!size.x || !size.y) {
      map.setView(here, 14, { animate: false });
      return;
    }
    const to = Math.min(route.total, meters + 8000);
    const ahead = route.points.filter((_, index) => route.cumulative[index] > meters && route.cumulative[index] < to);
    const points = [...ahead, RoutePlanner.pointAt(route, to), ...additionalPoints];
    const anchor = L.point(size.x * 0.3, size.y * 0.8);
    let zoom = 16;
    const fits = level => {
      const origin = map.project(here, level);
      return points.every(point => {
        const offset = map.project(point, level).subtract(origin).add(anchor);
        return offset.x > 24 && offset.x < size.x - 24 && offset.y > 24 && offset.y < size.y - 24;
      });
    };
    while (zoom > 3 && !fits(zoom)) zoom -= 1;
    const shift = L.point(size.x / 2 - anchor.x, size.y / 2 - anchor.y);
    const center = map.unproject(map.project(here, zoom).add(shift), zoom);
    map.setView(center, zoom, { animate: false });
  }
  function validSpeed(speed) {
    return Number.isFinite(speed) && speed >= 1 && speed <= 30;
  }
  function teamSpeed(fallback) {
    try {
      const stored = localStorage.getItem(speedKey);
      if (stored === null) return fallback;
      const speed = Number(stored);
      if (!validSpeed(speed)) throw new Error("Ongeldige teamsnelheid.");
      return speed;
    } catch (error) {
      report("Teamsnelheid niet geladen: " + error.message);
      return fallback;
    }
  }
  function initSpeedMenu(nav) {
    const section = document.createElement("section");
    section.className = "wcc-speed-settings";
    const label = document.createElement("label");
    label.htmlFor = "wcc-team-speed";
    label.textContent = "Verwachte teamsnelheid";
    speedInput = document.createElement("input");
    speedInput.id = "wcc-team-speed";
    speedInput.type = "range";
    speedInput.min = "1"; speedInput.max = "30"; speedInput.step = "0.5";
    speedInput.value = String(teamSpeed(10));
    speedOutput = document.createElement("output");
    speedOutput.htmlFor = speedInput.id;
    finishOutput = document.createElement("p");
    finishOutput.id = "wcc-team-finish";
    finishOutput.setAttribute("aria-live", "polite");
    speedInput.addEventListener("input", () => {
      const speed = Number(speedInput.value);
      if (!validSpeed(speed)) { report("Kies een teamsnelheid tussen 1 en 30 km/u."); return; }
      write(speedKey, String(speed));
      document.dispatchEvent(new CustomEvent("wcc-speed-change", { detail: { speed } }));
    });
    section.append(label, speedOutput, speedInput, finishOutput);
    nav.after(section);
  }
  function updateTeamPlan(total, start, speed) {
    if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(start?.getTime?.()) || !validSpeed(speed)) {
      throw new Error("Ongeldige route, starttijd of teamsnelheid.");
    }
    speedInput.value = String(speed);
    speedOutput.textContent = speed.toLocaleString("nl-NL", { maximumFractionDigits: 1 }) + " km/u";
    speedInput.setAttribute("aria-valuetext", speedOutput.textContent);
    finishOutput.textContent = arrivalText(new Date(start.getTime() + total * 3600 / speed), start);
  }
  function installed() {
    return globalThis.matchMedia("(display-mode: standalone)").matches || globalThis.navigator.standalone === true;
  }
  function updateInstallation() {
    for (const node of document.querySelectorAll(".wcc-install-invitation, .wcc-install-menu")) node.hidden = installed();
  }
  function installMessage(text) {
    for (const node of document.querySelectorAll(".wcc-install-help")) {
      node.textContent = text;
      node.hidden = false;
    }
  }
  async function installApp() {
    if (installPrompt) {
      const prompt = installPrompt;
      installPrompt = null;
      try {
        await prompt.prompt();
        const choice = await prompt.userChoice;
        installMessage(choice.outcome === "accepted"
          ? "WCC wordt aan je startscherm toegevoegd."
          : "Je kunt WCC later toevoegen via het menu.");
      } catch (error) { report("App installeren mislukt: " + error.message); }
      return;
    }
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    installMessage(ios
      ? "Open WCC in Safari. Tik op Deel, kies ‘Zet op beginscherm’ en daarna ‘Voeg toe’."
      : "Open het browsermenu (⋮) en kies ‘App installeren’ of ‘Toevoegen aan startscherm’. Op je computer kan dit ook via het installatie-icoon in de adresbalk.");
  }
  function initInstallation(notice) {
    const section = document.createElement("section");
    section.className = "wcc-install-menu";
    const button = document.createElement("button");
    button.type = "button"; button.textContent = "Zet WCC op je startscherm";
    const help = document.createElement("p");
    help.className = "wcc-install-help"; help.hidden = true;
    help.setAttribute("role", "status");
    section.append(button, help); notice.after(section);
    button.addEventListener("click", installApp);
    for (const homeButton of document.querySelectorAll("[data-wcc-install]")) homeButton.addEventListener("click", installApp);
    globalThis.addEventListener("beforeinstallprompt", event => {
      event.preventDefault();
      installPrompt = event;
      updateInstallation();
    });
    globalThis.addEventListener("appinstalled", () => {
      installPrompt = null;
      for (const node of document.querySelectorAll(".wcc-install-invitation, .wcc-install-menu")) node.hidden = true;
    });
    updateInstallation();
  }
  function positionMarker(point, description) {
    const pin = document.createElement("div");
    pin.className = "wcc-position-pin";
    pin.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="7"></circle><circle cx="12" cy="12" r="2" fill="currentColor"></circle><path d="M12 2v3m0 14v3M2 12h3m14 0h3"></path></svg>';
    const popup = document.createElement("span");
    popup.textContent = description;
    return L.marker(point, {
      icon: L.divIcon({ html: pin, className: "wcc-position-marker", iconSize: [42, 42], iconAnchor: [21, 21], popupAnchor: [0, -24] }),
      title: description, zIndexOffset: 1000
    }).bindTooltip("Onze positie", { permanent: true, direction: "right", offset: [21, 0], className: "wcc-position-label" }).bindPopup(popup);
  }
  function arrivalText(instant, start) {
    const day = new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", day: "numeric", month: "short", year: "numeric" });
    const clock = new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    return "Finish ~" + (day.format(instant) === day.format(start) ? "" : day.format(instant) + " ") + clock.format(instant);
  }
  function darkIcon(title = "Donker") {
    const icon = document.createElement("span");
    icon.className = "wcc-dark-icon"; icon.title = title;
    icon.setAttribute("role", "img"); icon.setAttribute("aria-label", title);
    icon.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"></path></svg>';
    return icon;
  }
  return { init, home, setCurrentApp, addMapLayers, focusRoutePosition, teamSpeed, updateTeamPlan, destination, positionMarker, arrivalText, darkIcon };
})();
