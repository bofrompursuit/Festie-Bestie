// MapLibre v6 loads its worker via import.meta.url, which bundlers don't emit. Serve it from /maplibre instead.
import { cpSync, mkdirSync } from "node:fs";
mkdirSync("public/maplibre", { recursive: true });
cpSync("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", "public/maplibre/maplibre-gl-worker.mjs");
