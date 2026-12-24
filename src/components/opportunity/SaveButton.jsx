import { Bookmark, BookmarkCheck } from "lucide-react";
import { Button } from "../ui";
import { useOpportunityStore } from "../../hooks/useOpportunityStore.js";
import { useT } from "../../lib/i18n.js";
import { cx } from "../../lib/cx.js";

/**
 * Toggle button (aria-pressed) bound to the shared store, so a save made by the assistant
 * shows here at once. The visible text starts the accessible name, and the title is added
 * for screen readers so a list of "Save" buttons is still distinguishable.
 */
export function SaveButton({ id, title, size = "sm", className }) {
  const { t } = useT();
  const { store, snapshot } = useOpportunityStore();
  const isSaved = Boolean(snapshot?.saved.ids.includes(id));
  return (
    <Button
      variant={isSaved ? "primary" : "secondary"}
      size={size}
      icon={isSaved ? BookmarkCheck : Bookmark}
      aria-pressed={isSaved}
      disabled={!store}
      onClick={() => store.toggle(id)}
      className={cx("save-button", className)}
    >
      {isSaved ? t("Saved") : t("Save")}
      <span className="sr-only"> {title}</span>
    </Button>
  );
}
