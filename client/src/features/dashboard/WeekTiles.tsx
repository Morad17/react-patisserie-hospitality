import { money, type WeekFigures } from "./dashboardApi";
import styles from "./WeekTiles.module.scss";

// The four headline numbers for one venue's week
export function WeekTiles({ figures }: { figures: WeekFigures }) {
  return (
    <div className={styles.tiles}>
      <Tile label="Rostered hours" value={figures.hours.toFixed(1)} />
      <Tile label="Estimated wage cost" value={money.format(figures.wageCost)} />
      <Tile label="Mock sales (demo data)" value={money.format(figures.sales)} />
      <Tile label="Labour % of sales" value={figures.sales ? `${figures.labourPercent.toFixed(1)}%` : "-"} />
    </div>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.tile}>
      <span className={styles.label}>{label}</span>
      <span className={styles.value}>{value}</span>
    </div>
  );
}
