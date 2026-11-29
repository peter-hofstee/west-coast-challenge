"use strict";
globalThis.WccShell = (() => {
  const apps = {
    strandadvies: { name: "Strandadvies", file: "strandknelpunten.html", role: "supporter" },
    wisselplanner: { name: "Wisselplanner", file: "index.html", role: "deelnemer" },
    supporter: { name: "Waar zijn ze?", file: "supporter.html", role: "supporter", view: "they" },
    "supporter-location": { name: "Waar ben ik?", file: "supporter.html", role: "supporter", view: "me" }
  };
  const roleKey = "wcc-role-v1", layerKey = "wcc-map-layer-v2";
  let currentApp, menu, timer;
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
      location.assign(destination(id, read(layerKey, ["kaart", "luchtfoto"]) || "kaart", location.href, role));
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
    toggle.hidden = true;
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
    url.searchParams.delete("wcc-open"); url.searchParams.delete("wcc-layer"); url.searchParams.delete("wcc-role");
    if (url.href !== location.href) history.replaceState(history.state, "", url.href);
    history.scrollRestoration = "manual";
    if (opened) { write(roleKey, read(roleKey, ["deelnemer", "supporter"]) || "deelnemer"); visible(false); }
    else home();
  }
  function addMapLayers(map) {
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
      write(layerKey, event.layer === aerial ? "luchtfoto" : "kaart");
      control.collapse();
    });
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
  return { init, home, setCurrentApp, addMapLayers, destination, positionMarker, arrivalText, darkIcon };
})();
