import { Alert } from "../ui";
import { useT } from "../../lib/i18n.js";

/** Shown above any list or record that contains demonstration content. */
export function DemoNotice({ notice, className }) {
  const { t } = useT();
  if (!notice) return null;
  return (
    <Alert tone="warning" title={t("Demonstration content")} className={className}>
      {notice} {t("Verified records will replace them.")}
    </Alert>
  );
}
