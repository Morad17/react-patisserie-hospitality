import { Link } from "react-router";
import styles from "./Recruitment.module.scss";

// The careers pages are public, so they use this simple header instead of the app's nav
export function PublicHeader() {
  return (
    <header className={styles.publicHeader}>
      <Link to="/careers" className={styles.brand}>
        Velvet &amp; Cakes
      </Link>
      <Link to="/login">Staff login</Link>
    </header>
  );
}
