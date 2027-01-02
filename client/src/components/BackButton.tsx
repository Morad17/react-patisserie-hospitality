import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import styles from "./BackButton.module.scss";

type Props = {
  // Where to go if there's no previous page, e.g. the page was opened from a link
  fallback?: string;
};

export function BackButton({ fallback = "/" }: Props) {
  const navigate = useNavigate();
  const location = useLocation();

  // "default" means this is the first page loaded in this tab
  const hasHistory = location.key !== "default";

  function goBack() {
    if (hasHistory) {
      navigate(-1);
    } else {
      navigate(fallback);
    }
  }

  return (
    // Icon only, so aria-label gives it a name for screen readers
    <button type="button" className={styles.back} onClick={goBack} aria-label="Back">
      <ArrowLeft size={22} aria-hidden />
    </button>
  );
}

// Puts the back button and the page title on one row: <TitleRow><BackButton /><h1>...</h1></TitleRow>
export function TitleRow({ children }: { children: ReactNode }) {
  return <div className={styles.titleRow}>{children}</div>;
}
