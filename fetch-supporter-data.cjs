// Haalt parkeerplaatsen, horeca en toiletten langs de route op uit OpenStreetMap (Overpass)
// en schrijft ze naar supporter-data.json. Gebruik: node fetch-supporter-data.cjs
const fs = require("node:fs");
const path = require("node:path");
require("./supporter-core.js");
const sup = globalThis.SupporterCore;
const parkingOnly = process.argv.includes("--parking-only");
const dataPath = path.join(__dirname, "supporter-data.json");
const previous = parkingOnly ? JSON.parse(fs.readFileSync(dataPath, "utf8")) : null;
const html = fs.readFileSync(path.join(__dirname, "strandknelpunten.html"), "utf8");
const route = JSON.parse(html.match(/id="embedded-route"[^>]*>([\s\S]*?)<\/script>/)[1]);
const rad = x => x * Math.PI / 180;
const distance = (a, b) => {
  const dLat = rad(b[0] - a[0]), dLon = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
};
const samples = [route.points[0]];
let sinceSample = 0;
for (let i = 1; i < route.points.length; i++) {
  sinceSample += distance(route.points[i - 1], route.points[i]);
  if (sinceSample >= 1500) { samples.push(route.points[i]); sinceSample = 0; }
}
samples.push(route.points.at(-1));
const kinds = { parking: "P", toilets: "T", restaurant: "H", cafe: "H", bar: "H", pub: "H", fast_food: "H", ice_cream: "H" };
const chunks = [];
const chunkSize = parkingOnly ? 6 : 12;
for (let i = 0; i < samples.length; i += chunkSize) chunks.push(samples.slice(i, i + chunkSize + 1));
const radius = 800;
async function query(points) {
  const line = points.map(p => p[0].toFixed(5) + "," + p[1].toFixed(5)).join(",");
  const filter = parkingOnly ? '["amenity"="parking"]' : '["amenity"~"^(parking|toilets|restaurant|cafe|bar|pub|fast_food|ice_cream)$"]';
  const timeout = parkingOnly ? 30 : 90;
  const q = `[out:json][timeout:${timeout}];nwr${filter}(around:${radius},${line});out center tags;`;
  const endpoints = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
  for (let attempt = 0; attempt < 4; attempt++) {
    const endpoint = endpoints[attempt % endpoints.length];
    let response;
    try {
      response = await fetch(endpoint, {
        method: "POST", signal: AbortSignal.timeout((timeout + 15) * 1000),
        headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "wcc-supporter-data/1.0", Accept: "application/json" },
        body: "data=" + encodeURIComponent(q)
      });
    } catch (error) {
      if (error.name !== "TimeoutError") throw error;
      console.warn("Overpass " + endpoint + ": verzoek na " + (timeout + 15) + " s afgebroken; opnieuw proberen.");
    }
    if (response) {
      if (response.ok) {
        const data = await response.json();
        if (!Array.isArray(data.elements)) throw new Error("Overpass gaf ongeldige gegevens terug.");
        if (!data.remark) return data.elements;
        console.warn("Overpass " + endpoint + ": " + data.remark + "; opnieuw proberen.");
      } else console.warn("Overpass " + endpoint + ": HTTP " + response.status + "; opnieuw proberen.");
    }
    await new Promise(resolve => setTimeout(resolve, 5000 * (attempt + 1)));
  }
  throw new Error("Overpass gaf geen antwoord voor een routedeel.");
}
(async () => {
  const found = new Map();
  if (parkingOnly) previous.items.forEach((item, index) => { if (item.k !== "P") found.set("existing:" + index, item); });
  for (const [index, chunk] of chunks.entries()) {
    for (const element of await query(chunk)) {
      const tags = element.tags || {};
      const kind = kinds[tags.amenity];
      const lat = element.lat ?? element.center?.lat, lon = element.lon ?? element.center?.lon;
      if (!kind || lat === undefined) continue;
      const item = {
        k: kind, a: tags.amenity, n: tags.name || null, p: [Number(lat.toFixed(5)), Number(lon.toFixed(5))],
        oh: tags.opening_hours || null, fee: tags.fee || null, cap: tags.capacity ? Number(tags.capacity) || null : null,
        w: tags.website || tags["contact:website"] || null, sea: tags.seasonal || null
      };
      if (kind === "P") {
        const capacity = tags["capacity:motorcar"] ?? tags["capacity:car"];
        Object.assign(item, {
          motorcar: tags.motorcar ?? null, motorVehicle: tags.motor_vehicle ?? null,
          vehicle: tags.vehicle ?? null, access: tags.access ?? null, parking: tags.parking ?? null,
          capacityCars: capacity !== undefined && /^\d+$/.test(capacity) ? Number(capacity) : null
        });
        if (!sup.isCarParking(item)) continue;
      }
      found.set(element.type + element.id, item);
    }
    console.log("deel " + (index + 1) + "/" + chunks.length + ": " + found.size + " totaal");
    await new Promise(resolve => setTimeout(resolve, 1500));
  }
  const items = [...found.values()];
  const date = new Date().toISOString().slice(0, 10);
  const result = parkingOnly ? { ...previous, parkingFetched: date, items } : { fetched: date, items };
  fs.writeFileSync(dataPath, JSON.stringify(result));
  console.log("Klaar: " + items.length + " punten");
})().catch(error => { console.error(error.message); process.exit(1); });
