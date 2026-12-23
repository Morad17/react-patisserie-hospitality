import { useState } from "react";
import styles from "./Staff.module.scss";

type Props = {
  name: string;
  link: string;
  emailSent: boolean;
};

export function InviteLinkPanel({ name, link, emailSent }: Props) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(link);
    setCopied(true);
  }

  return (
    <div className={styles.invite}>
      <p>
        {emailSent
          ? `We've emailed ${name} a link to set their password.`
          : `Email isn't set up yet, so copy this link and send it to ${name} yourself.`}{" "}
        It works once and expires in 7 days.
      </p>

      <div className={styles.copyRow}>
        <label htmlFor="invite-link" className={styles.srOnly}>
          Invite link
        </label>
        <input
          id="invite-link"
          type="text"
          value={link}
          readOnly
          onFocus={(event) => event.target.select()}
        />
        <button type="button" onClick={() => void copy()}>
          Copy link
        </button>
      </div>

      <p role="status" className={styles.saved}>
        {copied ? "Copied to clipboard." : ""}
      </p>
    </div>
  );
}
