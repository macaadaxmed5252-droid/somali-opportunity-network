import { Bookmark, BookmarkCheck } from "lucide-react";
import { Button } from "../ui";
import { saved, useIsSaved } from "../../hooks/useSaved.js";

/**
 * Toggle button (aria-pressed). The visible text starts the accessible name, and the title is
 * added for screen readers so a list of "Save" buttons is still distinguishable.
 */
export function SaveButton({ id, title, size = "sm", className }) {
  const isSaved = useIsSaved(id);
  return (
    <Button
      variant={isSaved ? "primary" : "secondary"}
      size={size}
      icon={isSaved ? BookmarkCheck : Bookmark}
      aria-pressed={isSaved}
      onClick={() => saved.toggle(id)}
      className={className}
    >
      {isSaved ? "Saved" : "Save"}
      <span className="sr-only"> {title}</span>
    </Button>
  );
}
