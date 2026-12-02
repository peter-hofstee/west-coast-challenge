"use strict";
globalThis.WccShell = (() => {
  const apps = {
    strandadvies: { name: "Voorbereiden", file: "strandknelpunten.html", role: "supporter" },
    wisselplanner: { name: "Onderweg", file: "index.html", role: "deelnemer" },
    supporter: { name: "Supporters", file: "supporter.html", role: "supporter" }
  };
  const roleKey = "wcc-role-v1", layerKey = "wcc-map-layer-v4", speedKey = "wcc-team-speed-v1", aboutKey = "wcc-about-seen-v1", courseKey = "wcc-course-v1", keptObservationsKey = "wcc-observations-kept";
  // Official parcours: the half challenge starts 11:00 at Sea You (Noordpier, Velsen-Noord), projected on route-km 68,97.
  const courses = {
    hele: { id: "hele", name: "Hele challenge", start: "04:30", meters: 0, place: "KNRM Hoek van Holland", speedMin: 8 },
    halve: { id: "halve", name: "Halve challenge", start: "11:00", meters: 68970, place: "Sea You, Wijk aan Zee", speedMin: 6 }
  };
  let currentApp, menu, timer, expandedMap, requestedSection = null, aboutTimer, aboutAnimation = null;
  let teamPlan, sharePosition;
  const speedControls = [];
  const mapLayers = [];
  const raceDayStart = new Date("2026-12-12T00:00:00+01:00").getTime();
  // Official latest finish in Den Helder is 20:00 (wedstrijdgids); the slider spans the course start to that limit.
  // Not stored: every fresh visit starts at the current clock; only app switches carry a chosen time via ?wcc-time.
  const simLast = 20 * 60;
  let simMinutes = null;
  function course() {
    const param = new URL(location.href).searchParams.get("wcc-course");
    return courses[courses[param] ? param : read(courseKey, Object.keys(courses)) || "hele"];
  }
  function startTime() {
    return new Date("2026-12-12T" + course().start + ":00+01:00").getTime();
  }
  function simFirst() {
    const [hours, minutes] = course().start.split(":").map(Number);
    return hours * 60 + minutes;
  }
  // Keeps a custom start time, but swaps the other course's official start for this course's.
  function courseStart(value) {
    return Object.values(courses).some(item => item.start === value) ? course().start : value;
  }
  // Data names such as "Strandtrap km 124,7" use full-route km; show them as km of the chosen course.
  function courseName(name) {
    const offset = course().meters / 1000;
    return !offset ? name : String(name).replace(/\bkm (\d+(?:,\d+)?)/, (match, km) => {
      const value = Number(km.replace(",", ".")) - offset;
      return value < 0 ? match : "km " + value.toLocaleString("nl-NL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    });
  }
  // The half challenge uses the same GPX from Sea You onwards, so every app can keep counting from km 0.
  function courseRoute(route) {
    const offset = course().meters;
    if (!offset || route.total <= offset) return route;
    const planner = globalThis.RoutePlanner;
    const after = route.cumulative.flatMap((meters, index) => meters > offset ? [index] : []);
    return {
      name: route.name + " · halve vanaf Sea You",
      points: [planner.pointAt(route, offset), ...after.map(index => route.points[index])],
      waypoints: (route.waypoints || []).filter(waypoint => planner.project(route, waypoint.point).meters >= offset),
      cumulative: [0, ...after.map(index => route.cumulative[index] - offset)],
      total: route.total - offset, offset, full: route
    };
  }
  function selectCourse(id) {
    if (!courses[id]) { report("Onbekende afstand."); return; }
    if (id === course().id) return;
    write(courseKey, id);
    const url = new URL(location.href);
    url.searchParams.delete("wcc-open");
    url.searchParams.delete("wcc-time");
    if (simMinutes !== null && simMinutes >= simFirst()) url.searchParams.set("wcc-time", clockText(simMinutes));
    location.assign(url.href);
  }
  function renderCourse() {
    const current = course();
    for (const button of document.querySelectorAll("[data-wcc-course]")) {
      button.setAttribute("aria-pressed", String(button.dataset.wccCourse === current.id));
    }
    const date = document.querySelector(".startup-date");
    if (date) date.textContent = "12 december 2026 · " + current.start + (current.meters ? " · " + current.place : "");
    const time = document.getElementById("wcc-home-time");
    if (time) time.setAttribute("aria-label", "Simuleer tijdstip op wedstrijddag (" + current.start + " tot 20:00)");
  }

  function updateCountdown() {
    const countdown = document.getElementById("startup-countdown");
    if (!countdown) throw new Error("Afteller voor de WCC-start ontbreekt.");
    const remaining = startTime() - Date.now();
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
  function notify(message) {
    const nodes = [...document.querySelectorAll("#status, #wcc-message, .wcc-menu-status")];
    for (const node of nodes) { node.textContent = message; node.classList.remove?.("error"); }
    setTimeout(() => { for (const node of nodes) if (node.textContent === message) node.textContent = ""; }, 4000);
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
  function choose(id, section = null) {
    clearTimeout(timer);
    if (!apps[id]) { report("Onbekend onderdeel."); return; }
    const role = read(roleKey, ["deelnemer", "supporter"]) || "deelnemer";
    write(roleKey, role);
    if (menu.open) menu.close();
    if (id === currentApp) {
      visible(false);
      document.querySelector("header h1").focus();
    } else {
      const url = new URL(destination(id, read(layerKey, ["kaart", "luchtfoto"]) || "kaart", location.href, role));
      url.searchParams.set("wcc-speed", String(teamSpeed(10)));
      url.searchParams.set("wcc-course", course().id);
      if (simMinutes !== null) url.searchParams.set("wcc-time", clockText(simMinutes));
      if (section) url.searchParams.set("wcc-section", section);
      location.assign(url.href);
    }
  }
  const publishedBase = "https://peter-hofstee.github.io/west-coast-challenge/";
  const shortSupporterUrl = "https://is.gd/wcc26";
  // The short GPS link implies the supporter view; older wcc-gps links remain supported.
  function sharedLocationUrl(position, at, courseId, base = location.href) {
    const { latitude, longitude, accuracy } = position;
    if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180 ||
      !Number.isFinite(accuracy) || accuracy < 0 || !Number.isFinite(at)) throw new Error("Ongeldige GPS-positie.");
    const root = /^https?:$/.test(new URL(base).protocol) ? base : publishedBase;
    const url = new URL("supporter.html", root);
    const params = "g=" + [Number(latitude.toFixed(5)), Number(longitude.toFixed(5)), Math.round(accuracy), Math.floor(at / 1000)].join(",") +
      (courseId === "halve" ? "&wcc-course=halve" : "");
    // Fragments survive the redirect without sending coordinates to the shortener.
    if (url.href === publishedBase + "supporter.html") return shortSupporterUrl + "#" + params;
    url.search = "?" + params;
    return url.href;
  }
  function parseSharedLocation(value) {
    const parts = String(value).split(",");
    const [latitude, longitude, accuracy, seconds] = parts.map(part => part.trim() === "" ? NaN : Number(part));
    if (parts.length !== 4 || !Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180 ||
      !Number.isFinite(accuracy) || accuracy < 0 || !Number.isInteger(seconds) || seconds <= 0) throw new Error("De gedeelde locatie in de link is ongeldig.");
    return { point: [latitude, longitude], accuracy, at: new Date(seconds * 1000) };
  }
  function shareLocation() {
    if (Date.now() < raceDayStart) {
      try {
        const planner = globalThis.RoutePlanner;
        const shown = currentApp === "wisselplanner" && document.getElementById("startup-screen").hidden ? sharePosition : null;
        const route = shown?.route ?? courseRoute(planner.prepare(JSON.parse(document.getElementById("embedded-route").textContent)));
        const start = teamPlan?.start ?? new Date(startTime());
        const instant = shown?.instant ?? planner.initialPositionTime(start, now()).instant;
        const point = shown?.point ?? planner.pointAt(route, planner.metersAtTime(route, start, instant, teamSpeed(10)));
        const coords = { latitude: point[0], longitude: point[1], accuracy: 0 };
        location.assign("https://api.whatsapp.com/send?text=" + encodeURIComponent(sharedLocationMessage(coords, instant.getTime(), route)));
      } catch (error) { report("Locatie delen mislukt: " + error.message); }
      return;
    }
    if (!navigator.geolocation) { report("GPS-locatie is niet beschikbaar in deze browser."); return; }
    notify("Locatie bepalen…");
    try {
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        try {
          location.assign("https://api.whatsapp.com/send?text=" + encodeURIComponent(sharedLocationMessage(coords, Date.now())));
        } catch (error) { report("Locatie delen mislukt: " + error.message); }
      }, error => {
        const reasons = { 1: "Toestemming voor locatie is geweigerd.", 2: "De GPS-positie is niet beschikbaar.", 3: "De GPS-aanvraag duurde te lang." };
        report("Locatie ophalen mislukt: " + (reasons[error.code] || error.message || "onbekende fout."));
      }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
    } catch (error) { report("GPS-aanvraag mislukt: " + error.message); }
  }
  function setSharePosition(route, point, instant) {
    sharePosition = { route, point, instant };
  }
  function sharedLocationMood(meters, total, speed) {
    const progress = meters / total, remaining = total - meters, minimum = course().speedMin;
    let lines;
    if (remaining <= 5000) {
      lines = [
        "De finish ruikt dichtbij. Wij ruiken inmiddels naar een waarschuwing.",
        "Den Helder, zet de stoelen klaar. Opstaan is een probleem voor morgen.",
        "Nog even doorbijten. Daarna laten we zelfs de afstandsbediening bezorgen.",
        "Bijna klaar met deze vrijwillige demonstratie van slechte beslissingen.",
        "De finish lonkt. Voor het eerst vandaag iemand die ons graag ziet aankomen.",
        "Bijna binnen. Een staande ovatie waarderen we, maar wij blijven zitten."
      ];
    } else if (progress >= .75) {
      lines = [
        "Het schiet al op! Alleen onze benen hebben dat bericht nog niet gelezen.",
        "Het laatste kwart. We hebben om korting gevraagd. Geen reactie.",
        "De finish lonkt. Onze benen hebben inmiddels een eigen vakbond opgericht.",
        "Al een heel eind! Dit leek in de groepsapp echt een gezellig uitje.",
        "Nog even en we mogen weer normaal doen. Voor zover dat ooit lukte.",
        "Het einde komt in zicht. Ons verstand waren we bij de inschrijving al kwijt."
      ];
    } else if (progress < .2) {
      lines = [
        "We zijn onderweg! Het leek op de kaart korter. Had iemand kunnen inzoomen?",
        "De benen zijn nog fris. Die weten blijkbaar nog niet waar we heen gaan.",
        "Een hele kust afleggen. Vrijwillig. En we hebben er nog voor betaald ook.",
        "Vroeg op, zand in de schoenen. De brochure had een andere sfeer.",
        "Op naar Den Helder! Een rondje om de kerk was blijkbaar te verstandig.",
        "We zijn begonnen. De optie om ons ziek te melden is helaas verlopen."
      ];
    } else if (speed < minimum + 1) {
      lines = [
        "Geen recordtempo. We geven de finish gewoon tijd om zich voor te bereiden.",
        "We sparen energie. Voor welke gelegenheid precies, is nog niet duidelijk.",
        "De slakken zwaaien vriendelijk als ze ons inhalen. Sportief volkje.",
        "Ons tempo heet tegenwoordig mindful voortbewegen. Klinkt duurder.",
        "We lopen niet langzaam. We rekken het plezier. Zeiden we met droge ogen.",
        "De bezemwagen vroeg net of we een beetje wilden opschieten. Ongeduldig ding."
      ];
    } else if (speed >= minimum + 3) {
      lines = [
        "De vaart zit erin! Kennelijk hebben we ergens koffie geroken.",
        "We gaan als een speer. Dit gaan we straks ongetwijfeld ontkennen.",
        "Lekker op tempo! Onze benen hebben de kleine lettertjes nog niet gelezen.",
        "Het gaat verdacht soepel. We vertrouwen het voor geen meter.",
        "We vliegen over het strand. Goedkoper dan Schiphol, minder beenruimte.",
        "Tempo zat! Verstand wat minder, maar dat stond ook niet op de paklijst."
      ];
    } else if (progress >= .5) {
      lines = [
        "De helft zit erop! Helaas is de andere helft precies even lang. Slecht geregeld.",
        "Over de helft. We hadden toch echt een pauze en een wissel van benen besteld.",
        "De tweede helft is begonnen. Waar is de kleedkamer met de sinaasappels?",
        "Meer achter ons dan voor ons. Eindelijk statistiek waar we iets aan hebben.",
        "Halverwege vonden we het nog steeds een goed idee. Sarcasme werkt prima tegen de wind.",
        "Over de helft! Vanaf nu tellen we af. Rekenen leidt af van het zelfmedelijden."
      ];
    } else {
      lines = [
        "De kust is lang. Wie dit traject heeft ontworpen, had duidelijk een auto.",
        "Zand genoeg. Nu nog iemand met koffie en een geloofwaardig excuus om te stoppen.",
        "Lekker uitwaaien, zeiden ze. De definitie van lekker is hier nogal rekbaar.",
        "We betalen hiervoor, trouwens. Gewoon met echt geld. Laat dat even bezinken.",
        "Kilometer voor kilometer. De taxi telt niet mee, hebben we extra nagevraagd.",
        "Onze schoenen bevatten inmiddels genoeg strand om zelf entree te heffen."
      ];
    }
    const key = "wcc-share-variant-v1", previous = read(key, lines.map((_, index) => String(index)));
    const choices = lines.map((_, index) => index).filter(index => String(index) !== previous);
    const index = choices[Math.floor(Math.random() * choices.length)];
    write(key, String(index));
    return lines[index];
  }
  function sharedLocationMessage(coords, at, sharedRoute = null) {
    const link = sharedLocationUrl(coords, at, course().id);
    const planner = globalThis.RoutePlanner;
    const route = sharedRoute ?? courseRoute(planner.prepare(JSON.parse(document.getElementById("embedded-route").textContent)));
    const places = JSON.parse(document.getElementById("embedded-places").textContent);
    const point = [coords.latitude, coords.longitude];
    const place = planner.nearestPlace(point, places);
    const projected = planner.project(route, point);
    const clock = instant => new Intl.DateTimeFormat("nl-NL", {
      timeZone: "Europe/Amsterdam", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).format(new Date(instant));
    const km = meters => (meters / 1000).toLocaleString("nl-NL", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " km";
    let update = "🏃 De West Coast Challenge: om " + clock(at) + " zijn we " +
      (place.meters <= 2000 ? "bij " : "in de buurt van ") + place.name + ".";
    let details;
    if (projected.gap <= Math.max(150, Math.min(500, coords.accuracy * 2))) {
      const remaining = route.total - projected.meters;
      const speed = teamSpeed(10);
      const finish = at + remaining / (speed * 1000) * 3600000;
      update += " " + sharedLocationMood(projected.meters, route.total, speed);
      details = "We hebben " + km(projected.meters) + " afgelegd, nog " + km(remaining) +
        " te gaan. Verwachte finishtijd: ~" + clock(finish) + ".";
    } else {
      const fromStart = planner.distance(route.points[0], point);
      const toFinish = planner.distance(point, route.points.at(-1));
      const finish = at + toFinish / (teamSpeed(10) * 1000) * 3600000;
      details = "Vanaf de start: " + km(fromStart) + " hemelsbreed. Nog tot de finish: " +
        km(toFinish) + " hemelsbreed. Verwachte finishtijd: ~" + clock(finish) + " (op basis van hemelsbrede afstand).";
    }
    return [update, details,
      "📣 Kom je ons aanmoedigen? Zoek een ontmoetingsplek in de app:\n" + link].join("\n\n");
  }
  function openSection(section) {
    if (typeof section !== "string" || !/^[a-z-]+$/.test(section)) throw new Error("Onbekend knelpunt.");
    choose("strandadvies", section);
  }
  function takeRequestedSection() {
    const section = requestedSection;
    requestedSection = null;
    return section;
  }
  function setCurrentApp(id) {
    if (!apps[id]) throw new Error("Onbekend onderdeel.");
    currentApp = id;
    document.documentElement.dataset.wccApp = id;
  }
  function showRole(role) {
    for (const button of document.querySelectorAll("[data-wcc-role]")) {
      button.setAttribute("aria-pressed", String(button.dataset.wccRole === role));
    }
    for (const button of document.querySelectorAll("[data-wcc-only]")) button.hidden = button.dataset.wccOnly !== role;
  }
  function selectRole(role) {
    write(roleKey, role); showRole(role);
  }
  function home() {
    clearTimeout(timer);
    for (const dialog of document.querySelectorAll("dialog[open]")) dialog.close();
    visible(true);
    renderSimTime();
    const role = read(roleKey, ["deelnemer", "supporter"]) || "deelnemer";
    showRole(role);
  }
  function initBackdropClose() {
    // Clicks on a modal's ::backdrop target the dialog itself; only close when press and release are both outside its box.
    const outside = event => {
      const dialog = event.target;
      if (!(dialog instanceof HTMLDialogElement) || !dialog.open || !dialog.matches(":modal")) return null;
      const box = dialog.getBoundingClientRect();
      const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
      return inside ? null : dialog;
    };
    let pressed = null;
    document.addEventListener("pointerdown", event => { pressed = outside(event); });
    document.addEventListener("click", event => {
      const dialog = outside(event);
      if (dialog && dialog === pressed) dialog.close();
      pressed = null;
    });
  }
  function checkForUpdate() {
    const current = document.querySelector('meta[name="wcc-version"]')?.content;
    if (!current || !/^https?:$/.test(new URL(location.href).protocol) || typeof fetch !== "function") return Promise.resolve();
    return fetch("version.json?t=" + Date.now(), { cache: "no-store" })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        const latest = data?.version;
        if (!latest || latest === current || sessionStorage.getItem("wcc-reloaded") === latest) return;
        // Do not interrupt typing or an open dialog; the next check retries.
        if (document.querySelector("dialog[open]") || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "") && document.activeElement.type !== "range") return;
        sessionStorage.setItem("wcc-reloaded", latest);
        const url = new URL(location.href); url.searchParams.set("v", latest);
        location.replace(url.href);
      })
      .catch(() => {});
  }
  function init(id, menuId, toggleId) {
    if (!apps[id]) throw new Error("Onbekend WCC-onderdeel.");
    const sharedUrl = new URL(location.href), fragment = new URLSearchParams(sharedUrl.hash.slice(1));
    if (fragment.has("g")) {
      sharedUrl.searchParams.set("g", fragment.get("g"));
      sharedUrl.searchParams.delete("wcc-course");
      if (fragment.has("wcc-course")) sharedUrl.searchParams.set("wcc-course", fragment.get("wcc-course"));
      sharedUrl.hash = "";
      history.replaceState(history.state, "", sharedUrl.href);
    }
    const incoming = new URL(location.href).searchParams;
    const courseParam = incoming.get("wcc-course") ?? (incoming.has("g") ? "hele" : null);
    if (courseParam !== null) {
      if (courses[courseParam]) write(courseKey, courseParam);
      else report("Onbekende afstand; kies Hele of Halve.");
    }
    initVideos();
    updateCountdown();
    setInterval(updateCountdown, 1000);
    addEventListener("resize", layoutTrackIcons);
    checkForUpdate();
    setInterval(checkForUpdate, 5 * 60 * 1000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkForUpdate(); });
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
    const emergency = document.createElement("div"); emergency.className = "wcc-emergency";
    emergency.innerHTML = '<strong>Nood op zee of strand</strong><span><a href="tel:112">Bel 112</a><a href="tel:09000111">Kustwacht 0900-0111</a></span><small>Vraag bij 112 naar de Kustwacht; die alarmeert de KNRM.</small>';
    const donate = document.createElement("a"); donate.className = "action-link wcc-donate";
    donate.href = "https://www.samenvoorknrm.nl/fundraisers/onverantwoord-fanatiek"; donate.target = "_blank"; donate.rel = "noopener noreferrer";
    donate.textContent = "Doneer aan de KNRM →";
    menu.querySelector(".dialog-header").after(emergency, nav, donate, notice);
    initSpeedHome();
    initSpeedMenu(nav);
    initAbout();
    initBackdropClose();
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
    for (const button of document.querySelectorAll("[data-wcc-course]")) {
      button.onclick = () => selectCourse(button.dataset.wccCourse);
    }
    for (const button of document.querySelectorAll("[data-wcc-share-location]")) button.onclick = shareLocation;
    renderCourse();
    const url = new URL(location.href), opened = url.searchParams.has("g") || url.searchParams.get("wcc-open") === "1";
    const layer = url.searchParams.get("wcc-layer");
    if (layer !== null) {
      if (["kaart", "luchtfoto"].includes(layer)) write(layerKey, layer);
      else report("Onbekende kaartlaag; kies Kaart of Luchtfoto.");
    }
    const role = url.searchParams.has("g") ? "supporter" : url.searchParams.get("wcc-role");
    if (role !== null) {
      if (["deelnemer", "supporter"].includes(role)) write(roleKey, role);
      else report("Onbekende rol; kies Strijders of Supporters.");
    }
    const speed = url.searchParams.get("wcc-speed");
    if (speed !== null) {
      if (validSpeed(Number(speed))) write(speedKey, String(Number(speed)));
      else report("Ongeldige teamsnelheid; kies 1 tot 30 km/u.");
    }
    url.searchParams.delete("wcc-speed");
    const time = url.searchParams.get("wcc-time");
    if (time !== null) {
      const minutes = parseClock(time);
      if (minutes === null) report("Ongeldig simulatietijdstip; kies " + course().start + " tot 20:00.");
      else simMinutes = minutes;
      url.searchParams.delete("wcc-time");
    }
    initSimTime();
    const section = url.searchParams.get("wcc-section");
    if (section !== null) {
      if (/^[a-z-]+$/.test(section)) requestedSection = section;
      else report("Onbekend knelpunt in de link.");
      url.searchParams.delete("wcc-section");
    }
    url.searchParams.delete("wcc-open"); url.searchParams.delete("wcc-layer"); url.searchParams.delete("wcc-role"); url.searchParams.delete("wcc-course");
    if (url.href !== location.href) history.replaceState(history.state, "", url.href);
    history.scrollRestoration = "manual";
    if (opened) { write(roleKey, read(roleKey, ["deelnemer", "supporter"]) || "deelnemer"); visible(false); }
    else { home(); introduceAbout(); }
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
    (read(layerKey, ["kaart", "luchtfoto"]) === "luchtfoto" ? aerial : street).addTo(map);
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
  // Official time limits (wedstrijdgids); route-km of the end of the KNRM crossing and the start of Petten on the embedded route.
  // The half challenge starts after the crossing, so only Petten and the finish apply there.
  const speedMax = 15;
  const cutoffs = [
    { name: "IJmuiden", km: 69.6, at: new Date("2026-12-12T12:30:00+01:00"), courses: ["hele"] },
    { name: "Petten", km: 103.2, at: new Date("2026-12-12T16:30:00+01:00") },
    { name: "finish", km: null, at: new Date("2026-12-12T20:00:00+01:00") }
  ];
  function missedCutoff(speed, start, total) {
    const current = course();
    for (const cutoff of cutoffs) {
      if (cutoff.courses && !cutoff.courses.includes(current.id)) continue;
      const km = cutoff.km === null ? total / 1000 : cutoff.km - current.meters / 1000, hours = (cutoff.at - start) / 3600000;
      if (hours > 0 && km / hours > speed) return { ...cutoff, needed: Math.ceil(km / hours * 10) / 10 };
    }
    return null;
  }
  function paceText(speed) {
    const seconds = Math.round(3600 / speed);
    return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0") + " /km";
  }
  function speedText(speed) {
    return paceText(speed) + " (" + speed.toLocaleString("nl-NL", { maximumFractionDigits: 1 }) + " km/u)";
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
  function addSpeedControl(input, output, finish) {
    input.min = String(course().speedMin); input.max = String(speedMax); input.step = "0.1";
    input.value = String(teamSpeed(10));
    input.addEventListener("input", () => {
      const speed = Number(input.value);
      if (!validSpeed(speed)) { report("Kies een teamsnelheid tussen 1 en 30 km/u."); return; }
      setTeamSpeed(speed);
    });
    input.addEventListener("change", askAboutObservations);
    speedControls.push({ input, output, finish });
    renderSpeed(Number(input.value));
  }
  function initAbout() {
    const dialog = document.getElementById("wcc-about"), button = document.getElementById("wcc-about-open");
    if (!dialog || !button) throw new Error("Uitleg over de app ontbreekt op de WCC-home.");
    button.onclick = () => { clearTimeout(aboutTimer); aboutAnimation?.cancel(); dialog.showModal(); };
    dialog.addEventListener("close", () => clearTimeout(aboutTimer));
    dialog.addEventListener("keydown", event => {
      if (event.key === "Escape") { event.preventDefault(); dialog.close(); }
    });
  }
  // First visit: show the explanation briefly, then shrink it into the info button so people know where to find it.
  function introduceAbout() {
    if (read(aboutKey, ["1"])) return;
    write(aboutKey, "1");
    const dialog = document.getElementById("wcc-about"), button = document.getElementById("wcc-about-open");
    dialog.showModal();
    let intro = true;
    dialog.addEventListener("close", () => { intro = false; }, { once: true });
    const start = () => aboutTimer = setTimeout(() => {
      if (!intro || !dialog.open) return;
      if (!dialog.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) { dialog.close(); return; }
      const from = dialog.getBoundingClientRect(), to = button.getBoundingClientRect();
      const x = to.left + to.width / 2 - (from.left + from.width / 2), y = to.top + to.height / 2 - (from.top + from.height / 2);
      aboutAnimation = dialog.animate([
        { transform: "none", opacity: 1 },
        { transform: `translate(${x}px, ${y}px) scale(.05)`, opacity: 0 }
      ], { duration: 600, easing: "cubic-bezier(.5, 0, .75, 0)" });
      aboutAnimation.onfinish = () => {
        aboutAnimation = null;
        dialog.close();
        button.animate?.([{ transform: "scale(1)" }, { transform: "scale(1.35)" }, { transform: "scale(1)" }], { duration: 400 });
      };
    }, 1000);
    if (document.readyState === "complete") start();
    else addEventListener("load", start, { once: true });
  }
  function clockText(minutes) {
    return String(Math.floor(minutes / 60)).padStart(2, "0") + ":" + String(minutes % 60).padStart(2, "0");
  }
  function parseClock(text) {
    const match = /^(\d{2}):(\d{2})$/.exec(text);
    if (!match) return null;
    const minutes = Number(match[1]) * 60 + Number(match[2]);
    return Number(match[2]) < 60 && minutes >= simFirst() && minutes <= simLast ? minutes : null;
  }
  function amsterdamMinutes(instant) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Amsterdam", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(instant).filter(part => part.type !== "literal").map(part => [part.type, Number(part.value)]));
    return parts.hour * 60 + parts.minute;
  }
  function now() {
    const current = new Date();
    if (simMinutes === null || current.getTime() >= raceDayStart) return current;
    return new Date(current.getTime() + (simMinutes - amsterdamMinutes(current)) * 60000 - current.getSeconds() * 1000 - current.getMilliseconds());
  }
  function routeStops() {
    if (routeStops.data === undefined) {
      const source = document.getElementById("wcc-route-stops");
      try { routeStops.data = source ? JSON.parse(source.textContent) : null; }
      catch (error) { routeStops.data = null; report("Routeplaatsen niet geladen: " + error.message); }
    }
    return routeStops.data;
  }
  function stopAt(data, meters) {
    return data.stops[Math.min(data.stops.length - 1, Math.max(0, Math.round(meters / data.step)))];
  }
  function minutesAfterStart(minutes, start) {
    return minutes - amsterdamMinutes(start);
  }
  // Sun times from the shared route core at the team's position around that moment; one refinement step suffices for a coastal route.
  function sunMinutes(data, start, speed) {
    const planner = globalThis.RoutePlanner;
    if (!planner?.solarTimes) return null;
    const offset = course().meters;
    const at = (point, key) => amsterdamMinutes(planner.solarTimes(point.slice(0, 2), "2026-12-12")[key]);
    const result = {};
    for (const key of ["sunrise", "sunset"]) {
      const minutes = at(stopAt(data, offset), key);
      const meters = Math.min(data.total, offset + Math.max(0, minutesAfterStart(minutes, start) / 60 * speed * 1000));
      result[key] = at(stopAt(data, meters), key);
    }
    return result;
  }
  function renderSimPlace(value, speed = teamSpeed(10)) {
    const place = document.getElementById("wcc-home-time-place"), data = routeStops();
    if (!place || !data) return;
    const offset = course().meters;
    const start = teamPlan?.start ?? new Date(startTime()), total = teamPlan?.total ?? data.total - offset;
    const elapsed = minutesAfterStart(value, start), meters = elapsed / 60 * speed * 1000;
    const kmText = meters => (meters / 1000).toLocaleString("nl-NL", { maximumFractionDigits: 1 });
    place.textContent = elapsed < 0 ? "Voor de start · " + stopAt(data, offset)[2]
      : meters >= total ? "Finish · " + stopAt(data, data.total)[2]
      : "km " + kmText(meters) + " · " + stopAt(data, offset + meters / total * (data.total - offset))[2];
    const sun = sunMinutes(data, start, speed);
    for (const [key, id, label] of [["sunrise", "wcc-home-sunrise", "Zonsopgang"], ["sunset", "wcc-home-sunset", "Zonsondergang"]]) {
      const icon = document.getElementById(id);
      if (!icon) continue;
      const fraction = sun ? (sun[key] - simFirst()) / (simLast - simFirst()) : -1;
      // Sunrise lies before the 11:00 half-challenge start, so it has no place on that bar.
      icon.hidden = !sun || fraction < 0;
      if (icon.hidden) continue;
      icon.style.setProperty("--wcc-sun-at", String(Math.min(1, fraction)));
      const text = label + " ~" + clockText(sun[key]);
      icon.title = text; icon.setAttribute("aria-label", text);
    }
    renderCutoffs(start, total, speed);
  }
  function renderCutoffs(start, total, speed) {
    const current = course();
    for (const icon of document.querySelectorAll("[data-wcc-cutoff]")) {
      const cutoff = cutoffs[Number(icon.dataset.wccCutoff)];
      icon.hidden = !cutoff || Boolean(cutoff.courses && !cutoff.courses.includes(current.id));
      if (icon.hidden) continue;
      const limit = amsterdamMinutes(cutoff.at), km = cutoff.km === null ? total / 1000 : cutoff.km - current.meters / 1000;
      const arrival = amsterdamMinutes(start) + km / speed * 60, missed = arrival > limit;
      icon.style.setProperty("--wcc-cutoff-at", String((limit - simFirst()) / (simLast - simFirst())));
      icon.classList.toggle("wcc-cutoff-missed", missed);
      const text = "Tijdslimiet " + cutoff.name + " " + clockText(limit) + " · km " +
        km.toLocaleString("nl-NL", { maximumFractionDigits: 1 }) + " · wij ~" + clockText(Math.round(arrival)) + (missed ? " · te laat" : "");
      icon.title = text; icon.setAttribute("aria-label", text);
    }
    const startIcon = document.getElementById("wcc-home-start");
    if (startIcon) {
      const text = "Start " + clockText(amsterdamMinutes(start)) + " · " + current.place;
      startIcon.title = text; startIcon.setAttribute("aria-label", text);
    }
    layoutTrackIcons();
  }
  // Keep the shared icon row readable: icons closer than their width are pushed apart, then pulled back inside the bar.
  function layoutTrackIcons() {
    const track = document.querySelector?.(".wcc-time-track"), width = track?.clientWidth;
    if (!width) return;
    const size = 20, at = icon => Number(icon.style.getPropertyValue("--wcc-sun-at") || icon.style.getPropertyValue("--wcc-cutoff-at") || 0);
    const items = [...track.querySelectorAll(".wcc-sun, .wcc-cutoff")].filter(icon => !icon.hidden)
      .map(icon => ({ icon, x: size / 2 + (width - size) * Math.min(1, Math.max(0, at(icon))) })).sort((a, b) => a.x - b.x);
    for (let i = 1; i < items.length; i++) items[i].x = Math.max(items[i].x, items[i - 1].x + size);
    for (let i = items.length - 1; i >= 0; i--) items[i].x = Math.min(items[i].x, i === items.length - 1 ? width - size / 2 : items[i + 1].x - size);
    for (const { icon, x } of items) icon.style.left = x + "px";
  }
  function renderSimTime(speed) {
    const input = document.getElementById("wcc-home-time");
    if (!input) return;
    const section = input.closest(".wcc-home-time");
    section.hidden = Date.now() >= raceDayStart;
    const current = amsterdamMinutes(new Date()), value = simMinutes ?? current;
    input.value = String(Math.min(simLast, Math.max(simFirst(), value)));
    const text = "Simuleer " + clockText(value) + (simMinutes === null ? " · nu" : "");
    input.setAttribute("aria-valuetext", text);
    document.getElementById("wcc-home-time-value").textContent = text;
    document.getElementById("wcc-home-time-now").hidden = simMinutes === null;
    renderSimPlace(value, speed);
  }
  function setSimMinutes(minutes) {
    simMinutes = minutes;
    renderSimTime();
    document.dispatchEvent(new CustomEvent("wcc-time-change", { detail: { time: minutes === null ? null : clockText(minutes) } }));
  }
  function observationsKey() {
    return "wcc-route-observations-v1" + (course().id === "halve" ? "-halve" : "");
  }
  function storedObservations() {
    try {
      const list = JSON.parse(localStorage.getItem(observationsKey()) ?? "[]");
      return Array.isArray(list) ? list : [];
    } catch { return []; }
  }
  // Supporter observations outweigh the speed slider in the estimate; ask once per set of observations whether to keep them.
  function askAboutObservations() {
    const list = storedObservations();
    if (!list.length) return;
    const signature = observationsKey() + ":" + list.map(item => item.id).join(",");
    const kept = value => { try { if (value === undefined) return sessionStorage.getItem(keptObservationsKey); if (value === null) sessionStorage.removeItem(keptObservationsKey); else sessionStorage.setItem(keptObservationsKey, value); } catch { return null; } };
    if (kept() === signature) return;
    let dialog = document.getElementById("wcc-observations");
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.id = "wcc-observations";
      dialog.setAttribute("aria-labelledby", "wcc-observations-title");
      dialog.innerHTML = '<div class="dialog-header"><h2 id="wcc-observations-title">Waarnemingen opgeslagen</h2></div><p></p>' +
        '<form method="dialog" class="wcc-observations-actions"><button value="keep">Behouden</button><button value="remove" class="primary">Waarnemingen verwijderen</button></form>';
      document.body.append(dialog);
    }
    dialog.querySelector("p").textContent = (list.length === 1 ? "Er is 1 waarneming" : "Er zijn " + list.length + " waarnemingen") +
      " opgeslagen voor de " + course().name.toLowerCase() + ". Die gaan voor op de schuifbalk bij het schatten van positie en tempo. Wil je ze verwijderen, zodat de schuifbalk weer bepaalt?";
    dialog.returnValue = "";
    dialog.onclose = () => {
      if (dialog.returnValue === "remove") {
        try {
          localStorage.removeItem(observationsKey());
          kept(null);
          notify("Waarnemingen verwijderd; de schuifbalk bepaalt nu de schatting.");
          document.dispatchEvent(new CustomEvent("wcc-observations-change", { detail: { observations: [] } }));
        } catch (error) { report("Waarnemingen verwijderen mislukt: " + error.message); }
      } else kept(signature);
    };
    dialog.showModal();
  }
  function initSimTime() {
    const input = document.getElementById("wcc-home-time"), reset = document.getElementById("wcc-home-time-now");
    if (!input || !reset) throw new Error("Simulatietijd op de WCC-home ontbreekt.");
    input.min = String(simFirst()); input.max = String(simLast); input.step = "5";
    input.addEventListener("input", () => {
      simMinutes = Number(input.value);
      document.getElementById("wcc-home-time-value").textContent = "Simuleer " + clockText(simMinutes);
      reset.hidden = false;
      renderSimPlace(simMinutes);
    });
    input.addEventListener("change", () => setSimMinutes(Number(input.value)));
    reset.onclick = () => setSimMinutes(null);
    renderSimTime();
  }
  function initSpeedHome() {
    const input = document.getElementById("wcc-home-speed");
    const output = document.getElementById("wcc-home-speed-value");
    const finish = document.getElementById("wcc-home-finish");
    if (!input || !output || !finish) throw new Error("Teamsnelheid op de WCC-home ontbreekt.");
    addSpeedControl(input, output, finish);
  }
  function initSpeedMenu(nav) {
    const section = document.createElement("section");
    section.className = "wcc-speed-settings";
    const label = document.createElement("label");
    label.htmlFor = "wcc-team-speed";
    label.textContent = "Verwachte teamsnelheid";
    const input = document.createElement("input");
    input.id = "wcc-team-speed";
    input.type = "range";
    const output = document.createElement("output");
    output.htmlFor = input.id;
    const finish = document.createElement("p");
    finish.id = "wcc-team-finish";
    finish.setAttribute("aria-live", "polite");
    section.append(label, output, input, finish);
    nav.after(section);
    addSpeedControl(input, output, finish);
  }
  function renderSpeed(speed) {
    const text = speedText(speed);
    const missed = teamPlan ? missedCutoff(speed, teamPlan.start, teamPlan.total) : null;
    const finishText = !teamPlan ? "" : missed
      ? "Te traag voor " + missed.name + " " + arrivalText(missed.at, teamPlan.start).replace(/^Finish ~/, "") + " · min. " + speedText(missed.needed)
      : arrivalText(new Date(teamPlan.start.getTime() + teamPlan.total * 3600 / speed), teamPlan.start);
    for (const { input, output, finish } of speedControls) {
      finish.classList.toggle("wcc-speed-too-slow", Boolean(missed));
      input.value = String(speed);
      input.setAttribute("aria-valuetext", text);
      output.textContent = text;
      finish.textContent = finishText;
    }
    renderSimTime(speed);
  }
  function setTeamSpeed(speed) {
    if (!validSpeed(speed)) throw new Error("Kies een teamsnelheid tussen 1 en 30 km/u.");
    write(speedKey, String(speed));
    renderSpeed(speed);
    document.dispatchEvent(new CustomEvent("wcc-speed-change", { detail: { speed } }));
  }
  function updateTeamPlan(total, start, speed) {
    if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(start?.getTime?.()) || !validSpeed(speed)) {
      throw new Error("Ongeldige route, starttijd of teamsnelheid.");
    }
    teamPlan = { total, start };
    renderSpeed(speed);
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
  // Before race day the route starts at the estimated team position; from race day Google Maps uses the phone's live GPS.
  function routeUrl(destination, mode = "bicycling", estimatedOrigin = null) {
    if (!["bicycling", "walking", "driving"].includes(mode)) throw new Error("Ongeldige navigatiemodus.");
    const point = value => value.map(coordinate => Number(coordinate).toFixed(6)).join(",");
    const url = new URL("https://www.google.com/maps/dir/");
    url.searchParams.set("api", "1");
    if (estimatedOrigin && Date.now() < raceDayStart) url.searchParams.set("origin", point(estimatedOrigin));
    url.searchParams.set("destination", point(destination));
    url.searchParams.set("travelmode", mode);
    return url.href;
  }
  function arrivalText(instant, start) {
    const day = new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", day: "numeric", month: "short", year: "numeric" });
    const clock = new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    return "Finish ~" + (day.format(instant) === day.format(start) ? "" : day.format(instant) + " ") + clock.format(instant);
  }
  // The six KNRM locations the clinic names for race day; the official site lists twelve coastal stations, but only these have a role in the race.
  // Points: OSM station buildings, Sea You for Wijk aan Zee and the crossing at Seaport Marina for IJmuiden.
  const knrm = [
    { id: "knrm-hoek", name: "KNRM Hoek van Holland", role: "Start · botenhuis", point: [51.97742, 4.12626], note: "Start van de hele challenge om 04:30 bij het botenhuis, Stationsweg 25." },
    { id: "knrm-noordwijk", name: "KNRM Noordwijk", role: "Verzorgingspost", point: [52.24943, 4.43574], note: "Vaste KNRM-verzorgingspost." },
    { id: "knrm-ijmuiden", name: "KNRM IJmuiden", role: "Bootovertocht", point: [52.4625, 4.5635], section: "ijmuiden", note: "De KNRM zet lopers, fietsers en fietsen over bij Seaport Marina. Limiet na de overtocht: 12:30." },
    { id: "knrm-wijk", name: "Wijk aan Zee · Sea You", role: "Verzorgingspost · start halve", point: [52.46899, 4.57221], note: "Vaste verzorgingspost; de halve challenge start hier om 11:00." },
    { id: "knrm-petten", name: "KNRM Petten", role: "Verzorgingspost", point: [52.77172, 4.65991], note: "Verzorgingspost. Officiële uiterste doorkomst 16:30." },
    { id: "knrm-helder", name: "KNRM Den Helder", role: "Finish · botenhuis", point: [52.96312, 4.78025], section: "finish", note: "Finish bij het botenhuis achter de Texelboot; uiterlijk 20:00." }
  ];
  function knrmPosts(route) {
    const planner = globalThis.RoutePlanner, full = route.full || route, offset = route.offset || 0;
    return knrm.map(post => ({ ...post, meters: planner.project(full, post.point).meters - offset }))
      .filter(post => post.meters >= -100 && post.meters <= route.total + 100)
      .map(post => ({ ...post, meters: Math.min(route.total, Math.max(0, post.meters)) }))
      .sort((a, b) => a.meters - b.meters);
  }
  const knrmLogo = '<img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAABACAMAAADlCI9NAAAAYFBMVEVYVVabmZn30LXwo27Z2NjpcB3rgjrUuKZDP0CBfn+Cf4D+/v4iHiDqdCUlISMXExTobBe3tranpqaKiIghHR4RDQ7ulFfs6eY6Njf0t4343Mh2dHX75NbtikjGxcb2yasjQGaIAAAAIHRSTlP//////////////////////////////////////////3Fe9GAAAAQMSURBVHja7ZfbjqMwDIY5DZ1ZIAGahkI5vP9bbo7ghIR2RNVopfXFSDCO89V2foeoOGFdmldVOp4JUUQn1o55XVVVXQ2hAMT+nKALA9DL/RlBHwaArgA0DMCkAb6mMABp6AwsoXtA16DOQx3Dbqq55WMogKJI6ET7oggH8Ab7RwHGZOmZLUMXAGDsKet8ZdWULt2HAWitz79QQfaUJh8GqCyr62kJCiAQkqAAHCENC8DvJUlYANaP/adOATAzCfQTAOmU9smSDAMTo5RWBkOdDx+X4iWtatgI/ednwdgbCHR8H8Aw9e6UDr1x7sfUSAL8VFmm/gwA7zJ6gTOnG5YLL3xtnrnFrAPtk2Eclp57ngKQElN/Vfk0UUqnKefiL76HEtdX0iZLbI30PAfwBWZOLaKuWyQv6sObAPZxE/81PRSA2QjvAah+BVCMtK7fC1D7Adw3gGWyEU4BdOLAOaYOu4r55GaB6sxP8XBOCRN4A1TzJ0+X8ZVLY8X0YHyHFI9s6qRcBShN2SB6RWrHIWFS9P/D5CWAVpl6Vk/xZXOZY/6m0Y2pPMyvgSxugTX7TwW1rNneKN8IC7sh+fZxU8/z5qneqbUX+XRrjPhXtU4ZijILoLWX6Z0iJIzcpRuWjziGwcVLgmTMWbpgEyBWC5URTFoToJEOBKnkXPSCqOSGsADImIN4MjqDAYCXs3qyM4BKYByhtQFKGPqO1QIDIFLB790eoES3x8sAzEFnzARgCwXYz+oPAVSUXXBj7TGAyGoJeHcAoggzXnkBgM7S7Vq4AQiZnwEQ1lYEgaTaALIIkQugQ9jRAABA1uYIgK2d57jUBLMLgP3AJgYF2wBUA1i1gwAC7hBAJC/GjkoCAMJatNwBRLrVrO41ANgOcXaYAV73Tp8ldwZ4KZENwLJG1A57bQYAzO+P8DwCyEgpf0vmBigRPDGRjqwy8d0dAmj6oxJErl6CAIZF5um9xcUhgKb3NuH1GunDFP8OwBQqL8Dajs5jiDBTeNcp3HTALkNkpdYWgQ2AwNIdCZH8P5mdAKum7KT47juFCoC1KXkOsP4bzYUDgCDdIEhr0XoMW+wrggBgiEYz+pQQlY5psgKwZWJjdGv1CluIdqE1AEFshKNnPYCIJ4gGmLlK8F/5wDZA5u6eDaADEu7VgbseqL4M8DsHBrHAMHocDSMBMKBtLLh1oFUyvwuyAbB95N8dgJJQZpkHAM40N0BceJoZABR3rpcOgELTW30IALSLtwRx4WlmCJB1HgB9T7IGEgTwteoG4PFo7BnmBGidfWgAFN+H0zDms4h4Z8EzAEVPEP7xAmRIyoIXgPsTHsQYBn4AdQ+XADPRF+tsfy1X2iKv7vt743qd7+4ySom63bXcABD2FzhIhzOPNWsLAAAAAElFTkSuQmCC" alt="" aria-hidden="true">';
  function knrmIcon(title = "KNRM") {
    const icon = document.createElement("span");
    icon.className = "wcc-knrm-icon"; icon.title = title;
    icon.setAttribute("role", "img"); icon.setAttribute("aria-label", title);
    icon.innerHTML = knrmLogo;
    return icon;
  }
  function knrmMarker(post, description = post.name + " · " + post.role) {
    const pin = document.createElement("div");
    pin.className = "wcc-knrm-pin"; pin.innerHTML = knrmLogo;
    return L.marker(post.point, {
      icon: L.divIcon({ html: pin, className: "wcc-knrm-marker", iconSize: [48, 28], iconAnchor: [24, 14], popupAnchor: [0, -15] }),
      title: description, zIndexOffset: 500
    }).bindTooltip(post.name.replace(/^KNRM /, ""), { direction: "left", offset: [-25, 0], className: "wcc-knrm-label" });
  }
  function addZoneBoundary(layer, point) {
    L.marker(point, {
      icon: L.divIcon({ className: "wcc-zone-boundary", iconSize: null }),
      interactive: false, keyboard: false, zIndexOffset: -1000
    }).addTo(layer);
  }
  function darkIcon(title = "Donker") {
    const icon = document.createElement("span");
    icon.className = "wcc-dark-icon"; icon.title = title;
    icon.setAttribute("role", "img"); icon.setAttribute("aria-label", title);
    icon.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"></path></svg>';
    return icon;
  }
  return { init, home, now, course, courseStart, courseRoute, courseName, setCurrentApp, openSection, takeRequestedSection, sharedLocationUrl, parseSharedLocation, setSharePosition, addMapLayers, addZoneBoundary, focusRoutePosition, teamSpeed, setTeamSpeed, speedText, updateTeamPlan, destination, positionMarker, arrivalText, routeUrl, darkIcon, knrmPosts, knrmIcon, knrmMarker };
})();
