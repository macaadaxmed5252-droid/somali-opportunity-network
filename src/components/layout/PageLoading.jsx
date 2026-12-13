import { Spinner } from "../ui";

// Shown while the first page's code loads (the router's HydrateFallback).
export function PageLoading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center px-4">
      <Spinner label="Loading page" />
    </div>
  );
}
