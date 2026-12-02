"use strict";
(() => {
  const $ = id => document.getElementById(id), core = RoutePlanner, sup = SupporterCore;
  const route = WccShell.courseRoute(core.prepare(JSON.parse($("embedded-route").textContent)));
  const data = JSON.parse($("supporter-data").textContent);
  const places = JSON.parse($("embedded-places").textContent);
  const items = sup.prepare(route, core.project, data, 400);
  const segments = sup.segments(route.total, 5000);
  // Observation meters belong to one course route, so the half challenge keeps its own list.
  const storageKey = "wcc-supporter-v1", observationsKey = "wcc-route-observations-v1" + (route.offset ? "-halve" : "");
  const beachKey = "wcc-beach-plan-v1";
  const colors = { P: "#1565c0", H: "#f2620d", T: "#2e7d32", A: "#7b1fa2" };
  const active = new Set(["P"]);
  let map, markerLayer, predictionLayer, trackerPredictionLayer, hereMarker, herePosition, herePlaceName = null;
  let segmentIndex = 0, trackerMap, trackerLayer, selectedLayer;
  let latestMetrics = [], forecastMinutes = 30, focusTarget = "team", selectedFacilityPlace = null;
  let observations = [], selectedPlace = null, storageError = null;
  let currentView = "they", latestPrediction = null, locationRequested = false;
  const km = meters => (meters / 1000).toLocaleString("nl-NL", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " km";
  const clock = date => new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
  const fullTime = date => new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", dateStyle: "medium", timeStyle: "short" }).format(date);
  function element(tag, text, className) {
    const node = document.createElement(tag); if (text !== undefined) node.textContent = text; if (className) node.className = className; return node;
  }
  function status(message, error = false) {
    $("status").textContent = message; $("status").classList.toggle("error", error);
    if ($("observation-dialog").open) {
      $("observation-status").textContent = message;
      $("observation-status").classList.toggle("error", error);
    }
  }
  function setTrackingTitle(placeName) {
    const title = placeName ? "Waar zijn ze? ~Bij " + placeName + "?" : "Waar zijn ze?";
    document.title = title + " - West Coast Challenge";
    document.querySelector("header h1").textContent = "WCC - " + title;
    $("tracking-title").textContent = title;
  }
  function trackingBasisText(prediction, speed) {
    return prediction
      ? "Voorspelling op basis van " + prediction.basis + " · " + formatSpeed(prediction.speed)
      : "Schatting vanaf start " + clock(startTime()) + " · gemiddeld " + formatSpeed(speed);
  }
  function setTrackingBasis(prediction, speed) {
    $("tracking-basis").textContent = trackingBasisText(prediction, speed);
  }
  function setLocationTitle() {
    $("location-title").textContent = "Waar ben ik?" + (herePlaceName ? " · " + herePlaceName : "");
  }
  function setSupporterView(view, updateUrl = true) {
    currentView = view === "me" ? "me" : "they";
    $("tracking-view").hidden = currentView !== "they";
    $("location-view").hidden = currentView !== "me";
    $("show-tracking").setAttribute("aria-pressed", String(currentView === "they"));
    $("show-location").setAttribute("aria-pressed", String(currentView === "me"));
    const title = currentView === "me" ? "Waar ben ik?" : "Waar zijn ze?";
    document.title = title + " - West Coast Challenge";
    document.querySelector("header h1").textContent = "WCC - " + title;
    $("tracking-title").textContent = "Waar zijn ze?";
    $("tracking-basis").textContent = "";
    $("location-basis").textContent = "";
    setLocationTitle();
    WccShell.setCurrentApp(currentView === "me" ? "supporter-location" : "supporter");
    if (updateUrl) {
      const url = new URL(location.href);
      url.searchParams.set("wcc-view", currentView);
      history.replaceState(history.state, "", url.href);
    }
    if (currentView === "me" && map) {
      useTime();
      requestLocationOnOpen();
    }
    if (currentView === "they" && trackerMap) renderTracking();
    if (map && trackerMap) requestAnimationFrame(() => {
      if (currentView === "me") { map.invalidateSize(); useTime(false); }
      else { trackerMap.invalidateSize(); focusTrackerPosition(); }
    });
  }
  function loadSettings() {
    for (const key of [storageKey, beachKey]) {
      try {
        const stored = JSON.parse(localStorage.getItem(key) || "null");
        if (stored?.settings) for (const id of ["date", "time", "speed"]) if (stored.settings[id]) $(id).value = stored.settings[id];
        if (stored?.settings) return;
      } catch (error) { status("Instellingen niet geladen: " + error.message, true); }
    }
  }
  function startTime() {
    return core.eventStart($("date").value, $("time").value);
  }
  function currentEventTime() {
    return core.initialPositionTime(startTime(), WccShell.now());
  }
  function saveSettings() {
    try { localStorage.setItem(storageKey, JSON.stringify({ settings: Object.fromEntries(["date", "time", "speed"].map(id => [id, $(id).value])) })); }
    catch (error) { status("Instellingen niet bewaard: " + error.message, true); }
    renderTracking();
  }
  function loadObservations() {
    const value = localStorage.getItem(observationsKey);
    if (value === null) return;
    const stored = JSON.parse(value);
    if (!Array.isArray(stored)) throw new Error("De opgeslagen puntenlijst is ongeldig.");
    sup.trackMetrics(stored, startTime(), route.total);
    observations = stored.map(item => ({ ...item, point: core.pointAt(route, item.meters) }));
  }
  function saveObservations(next) {
    if (storageError) throw new Error("Opgeslagen waarnemingen zijn ongeldig; nieuwe wijzigingen zijn uitgeschakeld.");
    sup.trackMetrics(next, startTime(), route.total);
    localStorage.setItem(observationsKey, JSON.stringify(next));
    observations = next;
  }
  function arrival(item) {
    return core.arrivalTime(item.projection.meters, startTime(), Number($("speed").value));
  }
  function popup(item) {
    const box = element("div");
    box.append(element("strong", sup.title(item)), element("br"));
    box.append(document.createTextNode(sup.kindNames[item.k] + " · " + km(item.projection.meters) + " · team ± " + clock(arrival(item))));
    box.append(element("br"));
    const link = element("a", item.k === "A" ? "Navigeer te voet in Maps" : "Navigeer met auto in Maps", "action-link");
    link.href = sup.navigationUrl(item);
    box.append(link);
    return box;
  }
  function render(focusMap = true) {
    const segment = segments[segmentIndex];
    let visible;
    try {
      const now = currentEventTime().instant;
      const minimumMeters = focusTarget === "team" ? expectedTeamMeters(now) : predictedMetersAt(now);
      visible = sup.select(items, segment, active, false, minimumMeters);
    }
    catch (error) { status(error.message, true); return; }
    status("");
    markerLayer.clearLayers();
    const list = $("list"); list.replaceChildren();
    $("list-title").textContent = "Km " + Math.round(segment.from / 1000) + " - " + Math.round(segment.to / 1000) + " · " + visible.length + " plekken";
    for (const item of visible) {
      let time;
      try { time = "± " + clock(arrival(item)); }
      catch (error) { status("Aankomsttijd voor supporterplek berekenen mislukt: " + error.message, true); return; }
      const marker = L.circleMarker(item.p, { radius: 7, color: "#fff", weight: 2, fillColor: colors[item.k], fillOpacity: .95 }).bindPopup(popup(item)).addTo(markerLayer);
      const li = element("li", undefined, "supporter-item");
      const head = element("button", undefined, "supporter-head"); head.type = "button";
      head.append(element("span", sup.kindNames[item.k].charAt(0), "supporter-kind"), element("strong", sup.title(item)),
        element("span", km(item.projection.meters) + " · team " + time, "muted"));
      head.onclick = () => { map.setView(item.p, Math.max(map.getZoom(), 15)); marker.openPopup(); };
      li.append(head);
      for (const text of [sup.feeNote(item), sup.hoursNote(item)]) if (text) li.append(element("p", text, "muted"));
      const link = element("a", item.k === "A" ? "Route naar strandopgang te voet" : "Route met auto", "action-link"); link.href = sup.navigationUrl(item);
      li.append(link); list.append(li);
    }
    if (!visible.length) list.append(element("li", "Geen faciliteiten vooruit in dit routedeel met deze filters.", "muted"));
    const points = route.points.filter((_, index) => route.cumulative[index] >= segment.from && route.cumulative[index] <= segment.to);
    if (focusMap && points.length && currentView === "me" && map.getSize().x && map.getSize().y) {
      map.fitBounds(L.latLngBounds(points), { padding: [24, 24], animate: false });
    }
  }
  function eventInputValue(instant) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(instant).filter(part => part.type !== "literal").map(part => [part.type, part.value]));
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
  }
  function defaultObservationTime() {
    return eventInputValue(WccShell.now()).split("T")[1];
  }
  function routePlace(place) {
    const meters = place.projection.meters;
    return {
      name: place.name,
      meters,
      point: core.pointAt(route, meters),
      gap: place.projection.gap
    };
  }
  function predictedMetersAt(instant) {
    const prediction = latestMetrics.length ? sup.predictLocation(latestMetrics, instant, route.total) : null;
    return prediction
      ? prediction.meters
      : sup.expectedMeters(startTime(), instant, Number($("speed").value), route.total);
  }
  function populateExpectedPlaces() {
    const select = $("expected-place");
    select.replaceChildren();
    for (const minutes of [0, 15, 30, 45, 60, 90]) {
      const instant = new Date(currentEventTime().instant.getTime() + minutes * 60000);
      const meters = predictedMetersAt(instant);
      const nearest = core.nearestPlace(core.pointAt(route, meters), places);
      const label = minutes === 0 ? "Nu" : "Over " + minutes + " min";
      const option = element("option", label + " · ~Bij " + nearest.name);
      option.value = String(minutes);
      select.append(option);
    }
    const customTime = element("option", "Andere tijd…");
    customTime.value = "time";
    const customPlace = element("option", "Anders… kies zelf een plaats");
    customPlace.value = "place";
    select.append(customTime, customPlace);
    select.value = focusTarget === "place" ? "place"
      : [0, 15, 30, 45, 60, 90].includes(forecastMinutes) ? String(forecastMinutes) : "time";
  }
  function updateLocationOptionsFields() {
    const choice = $("expected-place").value;
    $("forecast-time-field").hidden = choice !== "time";
    $("forecast-minutes").disabled = choice !== "time";
    $("facility-place-fields").hidden = choice !== "place";
    $("facility-place-query").disabled = choice !== "place";
  }
  function searchFacilityPlaces(query) {
    const results = sup.searchPlaces(route, places, query, core.project, 15000, 8);
    const list = $("facility-place-results");
    list.replaceChildren();
    if (!results.length) {
      list.append(element("li", "Geen plaats met die naam dicht genoeg bij de route gevonden.", "muted"));
      return;
    }
    for (const result of results) {
      const place = routePlace(result);
      const button = element("button", place.name + " · route " + km(place.meters));
      button.type = "button";
      button.onclick = () => {
        selectedFacilityPlace = place;
        $("facility-place-query").value = place.name;
        $("facility-place-selected").textContent = place.name + " · route " + km(place.meters);
        list.replaceChildren();
      };
      const item = element("li");
      item.append(button);
      list.append(item);
    }
  }
  function openLocationOptions() {
    populateExpectedPlaces();
    $("forecast-minutes").value = String(forecastMinutes);
    updateLocationOptionsFields();
    $("facility-place-query").value = selectedFacilityPlace ? selectedFacilityPlace.name : "";
    $("facility-place-results").replaceChildren();
    $("facility-place-selected").textContent = selectedFacilityPlace
      ? selectedFacilityPlace.name + " · route " + km(selectedFacilityPlace.meters)
      : "";
    $("location-options-error").hidden = true;
    for (const checkbox of document.querySelectorAll("[data-facility-kind]")) {
      checkbox.checked = active.has(checkbox.dataset.facilityKind);
    }
    $("location-options-dialog").showModal();
  }
  function applyLocationOptions(event) {
    event.preventDefault();
    const error = $("location-options-error");
    error.hidden = true;
    const choice = $("expected-place").value;
    const target = choice === "place" ? "place" : "team";
    const selectedKinds = Array.from(document.querySelectorAll("[data-facility-kind]:checked"),
      checkbox => checkbox.dataset.facilityKind);
    if (!selectedKinds.length) {
      error.textContent = "Kies minstens één soort faciliteit.";
      error.hidden = false;
      return;
    }
    if (target === "place" && !selectedFacilityPlace) {
      error.textContent = "Zoek en selecteer eerst een plaats.";
      error.hidden = false;
      return;
    }
    active.clear();
    for (const kind of selectedKinds) active.add(kind);
    if (target === "team") forecastMinutes = Number(choice === "time" ? $("forecast-minutes").value : choice);
    focusTarget = target;
    $("location-options-dialog").close();
    renderTracking();
    if (target === "place") {
      chooseSegment(selectedFacilityPlace.meters, "Voorzieningen rond " + selectedFacilityPlace.name + ".");
      map.setView(selectedFacilityPlace.point, Math.max(map.getZoom(), 14));
    } else {
      useTime(false);
    }
    status("Kaart bijgewerkt.");
  }
  function selectPlace(place) {
    selectedPlace = place;
    selectedLayer.clearLayers();
    const details = place.name + " · " + km(place.meters) + " · " + Math.round(place.gap) + " m van de route";
    const marker = L.circleMarker(place.point, {
      radius: 10, color: "#fff", weight: 3, fillColor: "#f2620d", fillOpacity: 1
    }).bindPopup(element("span", details)).addTo(selectedLayer);
    trackerMap.setView(place.point, Math.max(trackerMap.getZoom(), 15));
    marker.openPopup();
    $("place-query").value = place.name;
    $("place-results").replaceChildren();
    $("selected-place").textContent = details;
    $("save-observation").disabled = Boolean(storageError);
  }
  function searchPlaces(query) {
    const results = sup.searchPlaces(route, places, query, core.project, 15000, 8);
    const list = $("place-results"); list.replaceChildren();
    if (!results.length) {
      list.append(element("li", "Geen plaats met die naam dicht genoeg bij de route gevonden.", "muted"));
      return;
    }
    for (const result of results) {
      const place = routePlace(result);
      const item = element("li");
      const button = element("button", place.name + " · route " + km(place.meters) +
        " · " + (place.gap < 1000 ? Math.round(place.gap) + " m" : km(place.gap)) + " van de route");
      button.type = "button"; button.onclick = () => selectPlace(place);
      item.append(button); list.append(item);
    }
  }
  function clearEditor() {
    selectedPlace = null;
    if (selectedLayer) selectedLayer.clearLayers();
    $("place-query").value = "";
    $("place-results").replaceChildren();
    $("selected-place").textContent = "";
    $("observation-time").value = defaultObservationTime();
    $("save-observation").disabled = Boolean(storageError);
    $("observation-status").textContent = "";
  }
  function openObservation() {
    $("location-options-dialog").close();
    clearEditor();
    $("observation-dialog").showModal();
    $("observation-time").focus();
  }
  function formatSpeed(speed) {
    if (!(speed > 0) || !Number.isFinite(speed)) return speed.toLocaleString("nl-NL", { maximumFractionDigits: 1 }) + " km/u";
    return WccShell.speedText(speed);
  }
  function positionTooltip(label, placeName) {
    const tooltip = document.createElement("span");
    tooltip.append(document.createTextNode(label), document.createElement("br"), document.createTextNode(placeName));
    return tooltip;
  }
  function tooltipDirection(targetMap, point, vertical) {
    const marker = targetMap.latLngToContainerPoint(point), size = targetMap.getSize();
    if (marker.x < 72) return "right";
    if (marker.x > size.x - 72) return "left";
    if (marker.y < 48) return "bottom";
    if (marker.y > size.y - 48) return "top";
    return vertical;
  }
  function predictionText(prediction) {
    return "Verwachte teampositie rond km " + (prediction.meters / 1000).toFixed(1).replace(".", ",") +
      " om " + clock(new Date(prediction.estimatedAt)) + ", op basis van " + prediction.basis +
      " · " + formatSpeed(prediction.speed) + ".";
  }
  function renderPrediction(prediction) {
    latestPrediction = prediction;
    const text = prediction ? predictionText(prediction) : "";
    $("team-prediction").textContent = text;
    $("team-prediction").hidden = !prediction && currentView !== "me";
    if (predictionLayer) predictionLayer.clearLayers();
    if (trackerPredictionLayer) trackerPredictionLayer.clearLayers();
    if (!predictionLayer && !trackerPredictionLayer) return;
    try {
      const current = currentEventTime();
      const now = current.instant;
      const start = startTime();
      const speed = Number($("speed").value);
      WccShell.updateTeamPlan(route.total, start, speed);
      const targetTime = new Date(now.getTime() + (currentView === "me" ? forecastMinutes : 0) * 60000);
      const elapsed = (targetTime.getTime() - start.getTime()) / 3600000;
      const meters = prediction
        ? prediction.meters
        : expectedTeamMeters(now);
      const point = core.pointAt(route, meters);
      const nearest = core.nearestPlace(point, places);
      if (currentView === "they") {
        setTrackingTitle(nearest.name);
        setTrackingBasis(prediction, speed);
      } else {
        setLocationTitle();
        const leadText = forecastMinutes ? " over " + forecastMinutes + " min" : " nu";
        $("location-basis").textContent = "Lopers" + leadText + " ~Bij " + nearest.name +
          " · " + trackingBasisText(prediction, speed);
      }
      const markerText = prediction
        ? text
        : elapsed < 0
          ? "De start is nog niet geweest; de lopers worden bij de start getoond."
          : current.simulated
            ? "Op wedstrijddag om " + clock(targetTime) + ": lopers vermoedelijk rond km " +
              (meters / 1000).toFixed(1).replace(".", ",") + " · " + formatSpeed(speed) + " sinds de start."
            : "Lopers vermoedelijk rond km " + (meters / 1000).toFixed(1).replace(".", ",") +
              " om " + clock(targetTime) + " · " + formatSpeed(speed) + " sinds de start.";
      if (currentView === "me") {
        const distanceText = herePosition ? " · " + km(core.distance(point, herePosition)) + " hemelsbreed van jou" : "";
        const predictedAt = prediction ? new Date(prediction.estimatedAt) : targetTime;
        const leadText = forecastMinutes ? "over " + forecastMinutes + " min " : "";
        $("team-prediction").textContent = "Lopers verwacht " + leadText + "~Bij " + nearest.name +
          " · km " + (meters / 1000).toFixed(1).replace(".", ",") + " · " + clock(predictedAt) + distanceText;
        $("team-prediction").hidden = false;
        if (focusTarget === "team" && herePosition && map?.getSize().x && map.getSize().y) {
          const bounds = map.getBounds();
          if (!bounds.contains(point) || !bounds.contains(herePosition)) focusMapOnTeam(meters);
        }
      }
      const icon = L.divIcon({
        className: "supporter-prediction-icon",
        html: '<span class="supporter-prediction-marker" aria-hidden="true">?</span>',
        iconSize: [32, 32], iconAnchor: [16, 16], popupAnchor: [0, -16]
      });
      for (const layer of [predictionLayer, trackerPredictionLayer].filter(Boolean)) {
        const targetMap = layer === predictionLayer ? map : trackerMap;
        L.marker(point, { icon, title: "Vermoedelijke positie lopers", zIndexOffset: 1000 })
          .bindTooltip(positionTooltip("Lopers verwacht", "~Bij " + nearest.name), {
            permanent: true, direction: tooltipDirection(targetMap, point, "top"), className: "wcc-position-label"
          })
          .bindPopup(markerText).addTo(layer);
      }
    } catch (error) {
      status("Verwachte teampositie niet bepaald: " + error.message, true);
    }
  }
  function renderTracking() {
    if (!trackerMap || !trackerLayer) return;
    $("reset-observations").hidden = observations.length === 0;
    $("reset-observations").disabled = Boolean(storageError);
    const list = $("observations"); list.replaceChildren();
    trackerLayer.clearLayers();
    renderPrediction(null);
    if (storageError) {
      latestMetrics = [];
      $("tracking-summary").textContent = "Waarnemingen konden niet worden gelezen: " + storageError.message;
      $("save-observation").disabled = true;
      return;
    }
    let metrics;
    try { metrics = sup.trackMetrics(observations, startTime(), route.total); }
    catch (error) { latestMetrics = []; $("tracking-summary").textContent = "Tempo of finish niet berekend: " + error.message; return; }
    latestMetrics = metrics;
    if (!metrics.length) {
      $("tracking-summary").textContent = "";
    } else {
      const latest = metrics.at(-1);
      const forecastAt = new Date(currentEventTime().instant.getTime() +
        (currentView === "me" ? forecastMinutes : 0) * 60000);
      const prediction = sup.predictLocation(metrics, forecastAt, route.total);
      renderPrediction(prediction);
      const summary = element("div", undefined, "tracker-summary tracker-overview");
      const details = element("div", undefined, "tracker-details");
      details.append(element("p", latest.name + " · " + km(latest.meters) + " · " + clock(new Date(latest.observedAt))));
      details.append(element("p", formatSpeed(latest.segmentSpeed) + " laatste · " + formatSpeed(latest.averageSpeed) + " gemiddeld"));
      const finish = element("div", undefined, "tracker-finish");
      finish.append(element("span", "Geschatte finish", "muted"));
      finish.append(element("strong", latest.finishAt
        ? WccShell.arrivalText(latest.finishAt, startTime()).replace(/^Finish /, "")
        : "Nog niet geschat"));
      summary.append(details, finish);
      $("tracking-summary").replaceChildren(summary);
    }
    for (const [index, item] of metrics.entries()) {
      const point = item.point || core.pointAt(route, item.meters);
      const marker = L.circleMarker(point, {
        radius: 8, color: "#fff", weight: 2, fillColor: "#1565c0", fillOpacity: .95
      }).bindPopup(element("span", (index + 1) + ". " + item.name + " · " + km(item.meters) + " · " + fullTime(new Date(item.observedAt))))
        .addTo(trackerLayer);
      const row = element("li", undefined, "tracker-observation");
      row.append(element("strong", (index + 1) + ". " + item.name));
      row.append(element("p", km(item.meters) + " · " + fullTime(new Date(item.observedAt))));
      row.append(element("p", "Traject " + formatSpeed(item.segmentSpeed) + " · gemiddeld " + formatSpeed(item.averageSpeed) +
        (item.finishAt ? " · finish " + clock(item.finishAt) : "")));
      const actions = element("div", undefined, "actions");
      const remove = element("button", undefined, "tracker-delete"); remove.type = "button";
      remove.setAttribute("aria-label", "Verwijder waarneming " + item.name);
      remove.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
      remove.onclick = () => {
        if (!window.confirm("Deze waarneming verwijderen?")) return;
        try {
          saveObservations(observations.filter(observation => observation.id !== item.id));
          renderTracking();
          syncTeamSpeedToObservations();
          status("Waarneming verwijderd.");
        } catch (error) { status("Waarneming verwijderen mislukt: " + error.message, true); }
      };
      actions.append(remove); row.append(actions); list.append(row);
      marker.on("click", () => { if (!trackerMap.getBounds().contains(point)) trackerMap.panTo(point); });
    }
    if (latestPrediction) {
      const point = core.pointAt(route, latestPrediction.meters);
      L.circleMarker(point, {
        radius: 10, color: "#fff", weight: 3, fillColor: "#7b1fa2", fillOpacity: 1
      }).bindPopup(predictionText(latestPrediction)).addTo(trackerLayer);
    }
    if (currentView === "me") render(false);
  }
  function syncTeamSpeedToObservations() {
    if (!latestMetrics.length) return;
    const observed = Math.round(latestMetrics.at(-1).averageSpeed * 10) / 10;
    if (!Number.isFinite(observed) || observed < 1 || observed > 30) {
      status("Waargenomen tempo " + formatSpeed(observed) + " valt buiten 1-30 km/u; teamsnelheid niet aangepast.", true);
      return;
    }
    if (observed !== Number($("speed").value)) WccShell.setTeamSpeed(observed);
  }
  function resetObservations() {
    if (!observations.length && !storageError) return;
    if (!window.confirm("Alle opgeslagen waarnemingen verwijderen? Dit kan niet ongedaan worden gemaakt.")) return;
    try {
      localStorage.removeItem(observationsKey);
      observations = [];
      storageError = null;
      clearEditor();
      $("observation-dialog").close();
      renderTracking();
      status("Waarnemingen gewist.");
    } catch (error) { status("Waarnemingen wissen mislukt: " + error.message, true); }
  }
  function saveObservation(event) {
    event.preventDefault();
    if (!selectedPlace) { status("Zoek en selecteer eerst een plaats.", true); return; }
    try {
      const observedAt = core.eventStart($("date").value, $("observation-time").value).toISOString();
      const observation = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2),
        name: selectedPlace.name, meters: selectedPlace.meters, point: selectedPlace.point, observedAt
      };
      saveObservations([...observations, observation]);
      clearEditor();
      renderTracking();
      syncTeamSpeedToObservations();
      if (currentView === "me") {
        if (focusTarget === "team") useTime(false);
        $("observation-dialog").close();
      } else focusTrackerPosition();
      status("Waarneming toegevoegd.");
    } catch (error) { status("Waarneming niet opgeslagen: " + error.message, true); }
  }
  function importSharedLocation() {
    const url = new URL(location.href), value = url.searchParams.get("g") ?? url.searchParams.get("wcc-gps");
    if (value === null) return null;
    url.searchParams.delete("wcc-gps");
    url.searchParams.delete("g");
    history.replaceState(history.state, "", url.href);
    try {
      if (storageError) throw new Error("Opgeslagen waarnemingen zijn ongeldig.");
      const shared = WccShell.parseSharedLocation(value);
      const id = "gps-" + shared.at.getTime();
      if (observations.some(item => item.id === id)) return ["Deze gedeelde locatie van " + clock(shared.at) + " staat al in de lijst.", false];
      const projected = core.projectGps(route, shared.point, shared.accuracy);
      saveObservations([...observations, {
        id, name: "Gedeelde GPS-locatie", meters: projected.meters, point: projected.point, observedAt: shared.at.toISOString()
      }]);
      return ["Gedeelde locatie van " + clock(shared.at) + " toegevoegd als waarneming.", false];
    } catch (error) { return ["Gedeelde locatie niet toegevoegd: " + error.message, true]; }
  }
  function useGps() {
    const button = $("use-gps");
    if (!navigator.geolocation) { status("GPS-locatie is niet beschikbaar in deze browser.", true); return; }
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    const resetButton = () => {
      button.disabled = false;
      button.removeAttribute("aria-busy");
    };
    try {
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        resetButton();
        try {
          const projected = core.projectGps(route, [coords.latitude, coords.longitude], coords.accuracy);
          selectPlace({
            name: "Eigen GPS-locatie",
            meters: projected.meters,
            point: projected.point,
            gap: projected.gap
          });
          $("selected-place").textContent = "Eigen GPS-locatie · route " + km(projected.meters) +
            " · GPS circa " + Math.round(projected.gap) + " m van de route (nauwkeurigheid ±" +
            Math.round(coords.accuracy) + " m).";
          status("GPS-punt staat op de route. Stel de waarnemingstijd in en sla op.");
        } catch (error) { status("GPS-waarneming niet bruikbaar: " + error.message, true); }
      }, error => {
        resetButton();
        const reasons = {
          1: "Toestemming voor locatie is geweigerd.",
          2: "De GPS-positie is niet beschikbaar.",
          3: "De GPS-aanvraag duurde te lang."
        };
        status("GPS-locatie ophalen mislukt: " + (reasons[error.code] || error.message || "onbekende fout."), true);
      }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
    } catch (error) {
      resetButton();
      status("GPS-aanvraag mislukt: " + error.message, true);
    }
  }
  function chooseSegment(meters, note) {
    segmentIndex = sup.segmentIndexAt(segments, meters);
    $("focus-note").textContent = note;
    render();
  }
  function expectedTeamMeters(now = currentEventTime().instant) {
    const targetTime = new Date(now.getTime() + (currentView === "me" ? forecastMinutes : 0) * 60000);
    const prediction = latestMetrics.length
      ? sup.predictLocation(latestMetrics, targetTime, route.total)
      : null;
    return prediction
      ? prediction.meters
      : sup.expectedMeters(startTime(), targetTime, Number($("speed").value), route.total);
  }
  function focusMapOnTeam(meters) {
    WccShell.focusRoutePosition(map, route, meters, herePosition ? [herePosition] : []);
  }
  function focusTrackerPosition() {
    WccShell.focusRoutePosition(trackerMap, route, latestPrediction ? latestPrediction.meters : expectedTeamMeters());
  }
  function useTime(refreshPrediction = true) {
    try {
      focusTarget = "team";
      if (refreshPrediction) renderTracking();
      const current = currentEventTime();
      const start = startTime(), speed = Number($("speed").value);
      const targetTime = new Date(current.instant.getTime() + (currentView === "me" ? forecastMinutes : 0) * 60000);
      const elapsed = (targetTime.getTime() - start.getTime()) / 3600000;
      const meters = expectedTeamMeters(current.instant);
      const leadText = currentView === "me" && forecastMinutes ? "over " + forecastMinutes + " minuten " : "";
      const note = latestPrediction
        ? "Team vermoedelijk " + leadText + "rond km " + (meters / 1000).toFixed(1).replace(".", ",") +
          " · " + formatSpeed(latestPrediction.speed) + " op basis van " + latestPrediction.basis + "."
        : elapsed < 0 ? "De start is nog niet geweest; toont het begin van de route." :
          current.simulated
            ? "Op wedstrijddag om " + clock(targetTime) + " verwachten we het team rond km " +
              (meters / 1000).toFixed(1).replace(".", ",") + " · " + formatSpeed(speed) + " sinds de start."
            : "Team " + leadText + "rond km " + (meters / 1000).toFixed(1).replace(".", ",") +
              " · " + formatSpeed(speed) + " sinds de start.";
      chooseSegment(meters, note);
      focusMapOnTeam(meters);
    } catch (error) { status(error.message, true); }
  }
  function requestLocationOnOpen() {
    if (locationRequested) return;
    locationRequested = true;
    useLocation(false);
  }
  function useLocation(centerOnHere = true) {
    if (centerOnHere) focusTarget = "team";
    if (!navigator.geolocation) { status("Locatie wordt niet ondersteund door deze browser.", true); return; }
    if (centerOnHere) $("focus-note").textContent = "Locatie bepalen...";
    try {
      navigator.geolocation.getCurrentPosition(position => {
        try {
          const here = [position.coords.latitude, position.coords.longitude];
          herePosition = here;
          herePlaceName = core.nearestPlace(here, places).name;
          setLocationTitle();
          const projection = core.project(route, here);
          if (hereMarker) hereMarker.remove();
          hereMarker = L.circleMarker(here, { radius: 8, color: "#fff", weight: 3, fillColor: "#7b1fa2", fillOpacity: 1 })
            .bindTooltip(positionTooltip("Jij bent hier", herePlaceName), {
              permanent: true, direction: tooltipDirection(map, here, "bottom"), className: "wcc-position-label"
            }).addTo(map);
          if (centerOnHere) {
            chooseSegment(projection.meters, projection.gap > 2000
              ? "Je bent " + (projection.gap / 1000).toFixed(1).replace(".", ",") + " km van de route; toont het dichtstbijzijnde routedeel."
              : "Je bent bij km " + (projection.meters / 1000).toFixed(1).replace(".", ",") + " van de route.");
          }
          focusMapOnTeam(expectedTeamMeters());
          renderTracking();
        } catch (error) {
          if (centerOnHere) $("focus-note").textContent = "";
          status("GPS-locatie op de kaart zetten mislukt: " + error.message, true);
        }
      }, error => {
        if (centerOnHere) $("focus-note").textContent = "";
        status("Locatie niet beschikbaar: " + error.message + ". Kies een routedeel of gebruik het verwachte tijdstip.", true);
      }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    } catch (error) {
      if (centerOnHere) $("focus-note").textContent = "";
      status("GPS-aanvraag mislukt: " + error.message, true);
    }
  }
  function init() {
    setSupporterView(new URL(location.href).searchParams.get("wcc-view"), false);
    loadSettings();
    $("time").value = WccShell.courseStart($("time").value);
    $("speed").value = String(WccShell.teamSpeed(Number($("speed").value)));
    try { loadObservations(); }
    catch (error) { storageError = error; observations = []; status("Waarnemingen niet geladen: " + error.message, true); }
    const sharedNotice = importSharedLocation();
    $("observation-time").value = defaultObservationTime();
    $("save-observation").disabled = Boolean(storageError);
    $("use-location").onclick = useLocation; $("use-time").onclick = () => useTime();
    $("open-location-options").onclick = openLocationOptions;
    $("location-options-form").onsubmit = applyLocationOptions;
    $("expected-place").onchange = updateLocationOptionsFields;
    $("facility-place-query").oninput = () => {
      selectedFacilityPlace = null;
      $("facility-place-selected").textContent = "";
      $("facility-place-results").replaceChildren();
    };
    $("facility-place-search").onclick = () => {
      try { searchFacilityPlaces($("facility-place-query").value); }
      catch (error) {
        $("location-options-error").textContent = "Plaatsen zoeken mislukt: " + error.message;
        $("location-options-error").hidden = false;
      }
    };
    $("facility-place-query").onkeydown = event => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      $("facility-place-search").click();
    };
    for (const id of ["date", "time", "speed"]) $(id).onchange = () => {
      saveSettings();
      render();
      renderTracking();
      if (currentView === "me") useTime(false);
    };
    document.addEventListener("wcc-speed-change", event => {
      $("speed").value = String(event.detail.speed);
      $("speed").onchange();
      if (currentView === "they") focusTrackerPosition();
    });
    $("place-search-form").onsubmit = event => {
      event.preventDefault();
      selectedPlace = null;
      selectedLayer.clearLayers();
      $("save-observation").disabled = true;
      $("selected-place").textContent = "";
      searchPlaces($("place-query").value);
    };
    $("place-query").oninput = () => {
      selectedPlace = null;
      selectedLayer.clearLayers();
      $("save-observation").disabled = true;
      $("selected-place").textContent = "";
    };
    $("use-gps").onclick = useGps;
    $("observation-form").onsubmit = saveObservation;
    $("correct-location-observation").onclick = openObservation;
    $("reset-observations").onclick = resetObservations;
    $("show-tracking").onclick = () => setSupporterView("they");
    $("show-location").onclick = () => setSupporterView("me");
    trackerMap = L.map("tracker-map");
    WccShell.addMapLayers(trackerMap);
    L.polyline(route.points, { color: "#d62828", weight: 4 }).addTo(trackerMap);
    for (const post of WccShell.knrmPosts(route)) WccShell.knrmMarker(post).addTo(trackerMap);
    trackerLayer = L.layerGroup().addTo(trackerMap);
    trackerPredictionLayer = L.layerGroup().addTo(trackerMap);
    selectedLayer = L.layerGroup().addTo(trackerMap);
    try {
      const meters = expectedTeamMeters();
      WccShell.focusRoutePosition(trackerMap, route, meters);
    } catch (error) {
      WccShell.focusRoutePosition(trackerMap, route, 0);
      status("Verwachte kaartpositie niet bepaald: " + error.message, true);
    }
    map = L.map("map");
    WccShell.addMapLayers(map);
    map.attributionControl.addAttribution('Voorzieningen: <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap, ODbL</a>');
    L.polyline(route.points, { color: "#d62828", weight: 4 }).addTo(map);
    for (const post of WccShell.knrmPosts(route)) WccShell.knrmMarker(post).addTo(map);
    markerLayer = L.layerGroup().addTo(map);
    predictionLayer = L.layerGroup().addTo(map);
    renderTracking();
    useTime(false);
    if (currentView === "me") requestLocationOnOpen();
    if (currentView === "me") requestAnimationFrame(() => { map.invalidateSize(); useTime(false); });
    if (sharedNotice) status(...sharedNotice);
    window.setInterval(renderTracking, 60000);
    document.addEventListener("wcc-app-open", () => {
      trackerMap.invalidateSize(); renderTracking();
      if (currentView === "me") { map.invalidateSize(); useTime(false); }
      else focusTrackerPosition();
    });
    document.addEventListener("wcc-observations-change", () => {
      observations = [];
      storageError = null;
      clearEditor();
      renderTracking();
      if (currentView === "me") useTime(false);
      else focusTrackerPosition();
    });
    document.addEventListener("wcc-time-change", () => {
      render(); renderTracking();
      if (currentView === "me") useTime(false);
      else focusTrackerPosition();
    });
  }
  try { init(); } catch (error) { status("Supporterpagina niet geladen: " + error.message, true); throw error; }
})();
