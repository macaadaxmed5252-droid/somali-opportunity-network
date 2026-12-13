import { Alert } from "../ui";

/** Shown above any list or record that contains demonstration content. */
export function DemoNotice({ notice, className }) {
  if (!notice) return null;
  return (
    <Alert tone="warning" title="Demonstration content" className={className}>
      {notice} Verified records will replace them.
    </Alert>
  );
}
