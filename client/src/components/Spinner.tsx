import styles from "./Spinner.module.scss";

// A spinning ring with a visible label. role="status" makes screen readers announce the
// label when it appears, and the ring itself is hidden from them because it's decorative.
export function Spinner({ label = "Loading..." }: { label?: string }) {
  return (
    <div className={styles.spinner} role="status">
      <span className={styles.ring} aria-hidden />
      <span>{label}</span>
    </div>
  );
}
