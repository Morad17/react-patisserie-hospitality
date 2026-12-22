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
    <button type="button" className={styles.back} onClick={goBack}>
      <span aria-hidden="true">←</span> Back
    </button>
  );
}
