import styles from "./VenueMap.module.scss";

const TILE = 256; // OpenStreetMap tiles are 256px squares
const ZOOM = 14; // about suburb level
const RADIUS = 2; // a 5 x 5 grid of tiles, enough to fill a tall panel

// Latitude/longitude -> pixel position on the whole world map at ZOOM (Web Mercator,
// the projection every web map uses)
function toPixels(lat: number, lon: number) {
  const worldSize = TILE * 2 ** ZOOM;
  const latRad = (lat * Math.PI) / 180;
  return {
    x: ((lon + 180) / 360) * worldSize,
    y: ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * worldSize,
  };
}

// A "frozen" map: plain <img> tiles laid out so the pin point is in the middle of the box.
// No map library and no API key, and nothing to drag or zoom.
export function VenueMap({ lat, lon, label }: { lat: number; lon: number; label: string }) {
  const point = toPixels(lat, lon);
  const centreTileX = Math.floor(point.x / TILE);
  const centreTileY = Math.floor(point.y / TILE);

  const tiles = [];
  for (let dy = -RADIUS; dy <= RADIUS; dy++) {
    for (let dx = -RADIUS; dx <= RADIUS; dx++) {
      const x = centreTileX + dx;
      const y = centreTileY + dy;
      tiles.push(
        <img
          key={`${x}-${y}`}
          className={styles.tile}
          src={`https://tile.openstreetmap.org/${ZOOM}/${x}/${y}.png`}
          alt=""
          // Offset from the box centre, so the pin point lands exactly at 50% / 50%
          style={{
            left: `calc(50% + ${Math.round(x * TILE - point.x)}px)`,
            top: `calc(50% + ${Math.round(y * TILE - point.y)}px)`,
          }}
        />,
      );
    }
  }

  return (
    <figure className={styles.map} role="img" aria-label={`Map of ${label}`}>
      {tiles}
      <span className={styles.pin} aria-hidden>
        <svg viewBox="0 0 24 32" width="32" height="42">
          <path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 20 12 20s12-11 12-20C24 5.4 18.6 0 12 0z" />
          <circle cx="12" cy="12" r="4.5" fill="#fff" />
        </svg>
      </span>
      <figcaption className={styles.label}>{label}</figcaption>
      <small className={styles.credit}>
        ©{" "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          OpenStreetMap
        </a>{" "}
        contributors
      </small>
    </figure>
  );
}
