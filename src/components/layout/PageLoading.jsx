import { Spinner } from "../ui";
import { useT } from "../../lib/i18n.js";

// Shown while the first page's code loads (the router's HydrateFallback).
export function PageLoading() {
  const { t } = useT();
  return (
    <div className="flex min-h-[50vh] items-center justify-center px-4">
      <Spinner label={t("Loading page")} />
    </div>
  );
}
