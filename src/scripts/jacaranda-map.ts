import {
  AttributionControl,
  type GeoJSONFeature,
  Map as MapLibreMap,
  NavigationControl,
  Popup,
  setWorkerUrl,
} from "maplibre-gl";
import styleUrl from "maplibre-gl/dist/maplibre-gl.css?url";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import {
  BLOOM_ICON,
  mapStyle,
  PALETTE_TOKENS,
  type Palette,
} from "../lib/map-style";
import { BASEMAP_BOUNDS } from "../lib/tiles";

// Served from this site, so the worker passes the Content-Security-Policy.
setWorkerUrl(workerUrl);

const DARK = window.matchMedia("(prefers-color-scheme: dark)");

/**
Loads MapLibre's stylesheet as a file when the map opens, so the page itself
carries none of it.
*/
function loadStyles(): Promise<void> {
  if (document.querySelector(`link[href="${styleUrl}"]`)) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = styleUrl;
    link.addEventListener("load", () => resolve());
    link.addEventListener("error", () => reject(new Error("No map styles")));
    document.head.append(link);
  });
}

/** Reads the map's colours from the page's tokens, in the current scheme. */
function readPalette(): Palette {
  const styles = getComputedStyle(document.documentElement);
  const entries = Object.entries(PALETTE_TOKENS).map(([role, token]) => [
    role,
    styles.getPropertyValue(token).trim(),
  ]);
  return Object.fromEntries(entries) as Palette;
}

/** Draws one bloom: five petals round a dark heart, at twice the pixel size. */
function bloomImage(palette: Palette): ImageData {
  const size = 48;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return new ImageData(size, size);
  const centre = size / 2;
  context.fillStyle = palette.bloom;
  for (let petal = 0; petal < 5; petal += 1) {
    const angle = (petal / 5) * Math.PI * 2 - Math.PI / 2;
    context.beginPath();
    context.ellipse(
      centre + Math.cos(angle) * 9,
      centre + Math.sin(angle) * 9,
      8,
      6,
      angle,
      0,
      Math.PI * 2
    );
    context.fill();
  }
  context.beginPath();
  context.arc(centre, centre, 5, 0, Math.PI * 2);
  context.fillStyle = palette.pin;
  context.fill();
  return context.getImageData(0, 0, size, size);
}

/** What a record's popup says, built as nodes so no record text is HTML. */
function recordDetails(feature: GeoJSONFeature): HTMLElement {
  const { source, year, by, licence, link } = feature.properties as Record<
    string,
    string | number | undefined
  >;
  const box = document.createElement("div");
  box.className = "map-record";
  const title = document.createElement("p");
  title.className = "map-record-title";
  title.textContent = year ? `Recorded in ${year}` : "Recorded, year unknown";
  box.append(title);
  const lines = [source, by ? `© ${by}` : undefined, licence].filter(Boolean);
  for (const line of lines) {
    const item = document.createElement("p");
    item.textContent = String(line);
    box.append(item);
  }
  if (typeof link === "string") {
    const anchor = document.createElement("a");
    anchor.href = link;
    anchor.rel = "noopener noreferrer";
    anchor.target = "_blank";
    anchor.textContent = "View the record";
    box.append(anchor);
  }
  return box;
}

/**
Opens the live jacaranda map in `container`, in the site's colours, and
resolves once its first frame has drawn.
*/
export async function openMap(container: HTMLElement): Promise<MapLibreMap> {
  await loadStyles();
  let palette = readPalette();
  const origin = window.location.origin;
  const map = new MapLibreMap({
    container,
    style: mapStyle(palette, origin),
    bounds: [...BASEMAP_BOUNDS],
    maxBounds: [27.8, -26.05, 28.6, -25.45],
    minZoom: 9,
    maxZoom: 17,
    attributionControl: false,
    cooperativeGestures: true,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    renderWorldCopies: false,
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  map.addControl(new NavigationControl({ showCompass: false }), "top-right");
  map.addControl(new AttributionControl({ compact: true }), "bottom-right");

  map.on("styleimagemissing", ({ id }) => {
    if (id === BLOOM_ICON && !map.hasImage(BLOOM_ICON)) {
      map.addImage(BLOOM_ICON, bloomImage(palette), { pixelRatio: 2 });
    }
  });

  map.on("click", "sightings", (event) => {
    const feature = event.features?.[0];
    if (feature?.geometry.type !== "Point") return;
    const [lon, lat] = feature.geometry.coordinates;
    new Popup({ closeButton: true, maxWidth: "16rem" })
      .setLngLat([lon ?? 0, lat ?? 0])
      .setDOMContent(recordDetails(feature))
      .addTo(map);
  });
  map.on("mouseenter", "sightings", () => {
    map.getCanvas().style.cursor = "pointer";
  });
  map.on("mouseleave", "sightings", () => {
    map.getCanvas().style.cursor = "";
  });

  DARK.addEventListener("change", () => {
    palette = readPalette();
    map.setStyle(mapStyle(palette, origin));
  });

  return new Promise((resolve) => {
    map.once("load", () => resolve(map));
  });
}
