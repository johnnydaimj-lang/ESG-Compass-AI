import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import world from "@svg-maps/world";

// Geometry stays in a separately cacheable asset, not the hydration payload.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${world.viewBox}"><!-- @svg-maps/world 2.0.0, Victor Cazanave, CC BY 4.0. Adapted as an SVG sprite. See LICENSE.txt. --><defs>${world.locations.map(({ id, path }) => `<path id="country-${id}" d="${path}"/>`).join("")}</defs></svg>`;
const hash = createHash("sha256").update(svg).digest("hex").slice(0, 12);
mkdirSync("public/maps", { recursive: true });
writeFileSync(`public/maps/world-${hash}.svg`, svg);
writeFileSync("data/world-map-asset.json", JSON.stringify({ src: `/maps/world-${hash}.svg`, viewBox: world.viewBox, countryIds: world.locations.map(({ id }) => id) }, null, 2) + "\n");
