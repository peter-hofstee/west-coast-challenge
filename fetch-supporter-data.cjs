// Haalt parkeerplaatsen, horeca en toiletten langs de route op uit OpenStreetMap (Overpass)
// en schrijft ze naar supporter-data.json. Gebruik: node fetch-supporter-data.cjs
const fs = require("node:fs");
const path = require("node:path");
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
for (let i = 0; i < samples.length; i += 12) chunks.push(samples.slice(i, i + 13));
const radius = 800;
async function query(points) {
  const line = points.map(p => p[0].toFixed(5) + "," + p[1].toFixed(5)).join(",");
  const q = `[out:json][timeout:90];nwr["amenity"~"^(parking|toilets|restaurant|cafe|bar|pub|fast_food|ice_cream)$"](around:${radius},${line});out center tags;`;
  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "wcc-supporter-data/1.0", Accept: "application/json" },
      body: "data=" + encodeURIComponent(q)
    });
    if (response.ok) return (await response.json()).elements;
    await new Promise(resolve => setTimeout(resolve, 5000 * (attempt + 1)));
  }
  throw new Error("Overpass gaf geen antwoord voor een routedeel.");
}
(async () => {
  const found = new Map();
  for (const [index, chunk] of chunks.entries()) {
    for (const element of await query(chunk)) {
      const tags = element.tags || {};
      const kind = kinds[tags.amenity];
      const lat = element.lat ?? element.center?.lat, lon = element.lon ?? element.center?.lon;
      if (!kind || lat === undefined) continue;
      if (kind === "P" && (tags.access === "private" || tags.access === "customers" || tags.parking === "underground")) continue;
      found.set(element.type + element.id, {
        k: kind, a: tags.amenity, n: tags.name || null, p: [Number(lat.toFixed(5)), Number(lon.toFixed(5))],
        oh: tags.opening_hours || null, fee: tags.fee || null, cap: tags.capacity ? Number(tags.capacity) || null : null,
        w: tags.website || tags["contact:website"] || null, sea: tags.seasonal || null
      });
    }
    console.log("deel " + (index + 1) + "/" + chunks.length + ": " + found.size + " totaal");
    await new Promise(resolve => setTimeout(resolve, 1500));
  }
  const items = [...found.values()];
  fs.writeFileSync(path.join(__dirname, "supporter-data.json"), JSON.stringify({ fetched: new Date().toISOString().slice(0, 10), items }));
  console.log("Klaar: " + items.length + " punten");
})().catch(error => { console.error(error.message); process.exit(1); });
