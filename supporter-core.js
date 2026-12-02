"use strict";
globalThis.SupporterCore = (() => {
  const kindNames = { P: "Parkeren", H: "Eten en drinken", T: "Toilet", A: "Strandopgang" };
  const amenityNames = { parking: "Parkeerplaats", toilets: "Toilet", restaurant: "Restaurant", cafe: "Café", bar: "Bar", pub: "Café", fast_food: "Snackbar", ice_cream: "IJs" };

  function distanceMeters(a, b) {
    const radians = Math.PI / 180, lat1 = a[0] * radians, lat2 = b[0] * radians;
    const dLat = (b[0] - a[0]) * radians, dLon = (b[1] - a[1]) * radians;
    const haversine = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    const boundedHaversine = Math.min(1, Math.max(0, haversine));
    return 6371000 * 2 * Math.atan2(Math.sqrt(boundedHaversine), Math.sqrt(1 - boundedHaversine));
  }

  function isCarParking(item) {
    const access = item.motorcar ?? item.motorVehicle ?? item.vehicle ?? item.access;
    return item.k === "P" && item.a === "parking" &&
      (access == null || ["yes", "permissive", "designated", "destination", "public"].includes(access)) &&
      !["bicycle", "motorcycle", "underground"].includes(item.parking) && item.capacityCars !== 0;
  }
  function prepare(route, project, data, maxGap = 600) {
    if (!Array.isArray(data?.items)) throw new Error("Supporterdata ontbreekt of is ongeldig.");
    const items = data.items.map(item => ({ ...item, projection: project(route, item.p) }))
      .filter(item => item.projection.gap <= maxGap && (item.k !== "P" || isCarParking(item)));
    const accesses = items.filter(item => item.k === "A")
      .sort((a, b) => a.projection.gap - b.projection.gap || a.projection.meters - b.projection.meters);
    const uniqueAccesses = [];
    for (const access of accesses) {
      if (!uniqueAccesses.some(existing => distanceMeters(access.p, existing.p) <= 100)) uniqueAccesses.push(access);
    }
    return [...items.filter(item => item.k !== "A"), ...uniqueAccesses]
      .sort((a, b) => a.projection.meters - b.projection.meters);
  }
  function segments(total, size) {
    if (!(total > 0) || !(size > 0)) throw new Error("Ongeldige routelengte of segmentgrootte.");
    const list = [];
    for (let from = 0; from < total; from += size) list.push({ from, to: Math.min(total, from + size) });
    return list;
  }
  function segmentIndexAt(list, meters) {
    if (!Number.isFinite(meters)) throw new Error("Ongeldige routepositie.");
    const index = list.findIndex(part => meters >= part.from && meters < part.to);
    return index < 0 ? (meters < 0 ? 0 : list.length - 1) : index;
  }
  function expectedMeters(start, now, speed, total) {
    if (!Number.isFinite(start?.getTime?.()) || !Number.isFinite(now?.getTime?.()) ||
      !Number.isFinite(speed) || speed <= 0 || !Number.isFinite(total) || total <= 0) {
      throw new Error("Ongeldige tijd, snelheid of routelengte.");
    }
    return Math.max(0, Math.min(total, (now.getTime() - start.getTime()) * speed / 3600));
  }
  function predictLocation(metrics, now, total) {
    if (!Array.isArray(metrics) || !Number.isFinite(now?.getTime?.()) || !Number.isFinite(total) || total <= 0) {
      throw new Error("Ongeldige waarnemingen, tijd of routelengte.");
    }
    const latest = metrics.at(-1);
    if (!latest || !Number.isFinite(latest.observedAt) || !Number.isFinite(latest.meters)) return null;
    const elapsed = now.getTime() - latest.observedAt;
    if (elapsed < 0) return null;
    const useLastSegment = metrics.length > 1 && latest.segmentSpeed > 0;
    const speed = useLastSegment ? latest.segmentSpeed : latest.averageSpeed;
    if (!Number.isFinite(speed) || speed <= 0) return null;
    return {
      meters: Math.min(total, latest.meters + elapsed * speed / 3600),
      speed,
      observedAt: latest.observedAt,
      estimatedAt: now.getTime(),
      basis: useLastSegment ? "het laatste traject" : "het gemiddelde sinds de start"
    };
  }
  function futurePositions(metrics, start, now, speed, total) {
    const planned = expectedMeters(start, now, speed, total);
    const prediction = predictLocation(metrics, now, total);
    const meters = prediction ? prediction.meters : planned;
    const pace = prediction ? prediction.speed : speed;
    const from = Math.max(start.getTime(), now.getTime());
    const finishAt = from + (total - meters) * 3600 / pace;
    const positions = [];
    for (let at = from + 30 * 60000; at < finishAt; at += 30 * 60000) {
      positions.push({ meters: meters + (at - from) * pace / 3600, at, finish: false });
    }
    if (meters < total) positions.push({ meters: total, at: finishAt, finish: true });
    return positions;
  }
  function select(items, segment, kinds, onlyKnownHours, minimumMeters = 0) {
    if (!Number.isFinite(minimumMeters) || minimumMeters < 0) throw new Error("Ongeldige loperspositie.");
    const candidates = items.filter(item => item.projection.meters >= segment.from && item.projection.meters < segment.to &&
      kinds.has(item.k) && (!onlyKnownHours || item.k === "A" || Boolean(item.oh)));
    const selected = [];
    for (let from = Math.floor(segment.from / 5000) * 5000; from < segment.to; from += 5000) {
      const section = candidates.filter(item => item.projection.meters >= from && item.projection.meters < from + 5000);
      // Pick the start, end and middle before hiding passed stops, so nearby alternatives do not keep replacing them.
      for (const target of [from, from + 5000, from + 2500]) {
        const next = section.filter(item => selected.every(previous => Math.abs(item.projection.meters - previous.projection.meters) >= 1000))
          .sort((a, b) => Number(isCarParking(b)) - Number(isCarParking(a)) ||
            Math.abs(a.projection.meters - target) - Math.abs(b.projection.meters - target) ||
            a.projection.meters - b.projection.meters)[0];
        if (next) selected.push(next);
      }
    }
    return selected.filter(item => item.projection.meters >= minimumMeters)
      .sort((a, b) => a.projection.meters - b.projection.meters);
  }
  function title(item) {
    return item.n || amenityNames[item.a] || kindNames[item.k];
  }
  function hoursNote(item) {
    if (item.k === "A") return "Toegang tot het strand te voet.";
    if (item.k === "P" || item.k === "T") return item.oh ? "Open: " + item.oh : "";
    if (item.sea && /summer|zomer/i.test(item.sea)) return "Seizoensgebonden, vermoedelijk gesloten in december.";
    return item.oh ? "Openingstijden volgens OSM: " + item.oh + ". Controleer zelf." : "Openingstijden onbekend; controleer zelf of het in december open is.";
  }
  function feeNote(item) {
    if (item.k !== "P") return "";
    const capacity = item.cap ? ", " + item.cap + " plekken" : "";
    if (item.fee === "yes") return "Betaald" + capacity;
    if (item.fee === "no") return "Gratis" + capacity;
    return "Tarief onbekend" + capacity;
  }
  function navigationUrl(item) {
    const mode = item.k === "A" ? "walking" : "driving";
    return "https://www.google.com/maps/dir/?api=1&destination=" + item.p[0] + "," + item.p[1] + "&travelmode=" + mode;
  }
  function searchPlaces(route, places, query, project, maxGap = 10000, limit = 8) {
    if (!Array.isArray(places) || typeof query !== "string" || typeof project !== "function" ||
      !Number.isFinite(maxGap) || maxGap < 0 || !Number.isInteger(limit) || limit < 1) {
      throw new Error("Ongeldige plaatszoekopdracht.");
    }
    const needle = query.trim().toLocaleLowerCase("nl-NL");
    if (needle.length < 2) return [];
    return places.filter(place => typeof place.name === "string" &&
      place.name.toLocaleLowerCase("nl-NL").includes(needle))
      .map(place => ({ name: place.name, point: place.point, projection: project(route, place.point) }))
      .filter(place => Number.isFinite(place.projection.gap) && place.projection.gap <= maxGap)
      .sort((a, b) => a.projection.gap - b.projection.gap || a.name.localeCompare(b.name, "nl-NL"))
      .slice(0, limit);
  }
  function trackMetrics(observations, start, total) {
    if (!Array.isArray(observations) || !Number.isFinite(start?.getTime?.()) ||
      !Number.isFinite(total) || total <= 0) throw new Error("Ongeldige waarnemingen of wedstrijdstart.");
    const ids = new Set();
    const sorted = observations.map(observation => {
      const observedAt = Date.parse(observation.observedAt);
      if (typeof observation.id !== "string" || !observation.id || ids.has(observation.id) ||
        typeof observation.name !== "string" || !observation.name.trim() ||
        typeof observation.observedAt !== "string" ||
        !Number.isFinite(observation.meters) || observation.meters < 0 || observation.meters > total ||
        !Number.isFinite(observedAt)) throw new Error("Een waarneming mist een geldige plek, afstand of tijd.");
      ids.add(observation.id);
      return { ...observation, observedAt };
    }).sort((a, b) => a.observedAt - b.observedAt);
    let previousAt = start.getTime(), previousMeters = 0;
    for (const observation of sorted) {
      if (observation.observedAt <= previousAt) throw new Error("Waarnemingstijden moeten na elkaar liggen en na de start vallen.");
      if (observation.meters < previousMeters) throw new Error("De routepositie kan niet teruglopen; controleer de waarnemingen.");
      const elapsedHours = (observation.observedAt - previousAt) / 3600000;
      const totalHours = (observation.observedAt - start.getTime()) / 3600000;
      const segmentSpeed = (observation.meters - previousMeters) / 1000 / elapsedHours;
      const averageSpeed = observation.meters / 1000 / totalHours;
      const priorAverageSpeed = previousMeters > 0
        ? previousMeters / 1000 / ((previousAt - start.getTime()) / 3600000)
        : null;
      const finishAt = averageSpeed > 0
        ? new Date(observation.observedAt + (total - observation.meters) / (averageSpeed * 1000) * 3600000)
        : null;
      Object.assign(observation, { segmentSpeed, averageSpeed, priorAverageSpeed, finishAt });
      previousAt = observation.observedAt;
      previousMeters = observation.meters;
    }
    return sorted;
  }
  return { kindNames, prepare, isCarParking, segments, segmentIndexAt, expectedMeters, predictLocation, futurePositions, select, title, hoursNote, feeNote, navigationUrl, searchPlaces, trackMetrics };
})();
