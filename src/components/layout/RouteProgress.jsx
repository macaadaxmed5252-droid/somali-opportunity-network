import { useNavigation } from "react-router";

// Route-level loading indicator: a thin bar under the header while the next page's code loads,
// and a polite status message for screen readers.
export function RouteProgress() {
  const navigation = useNavigation();
  const loading = navigation.state !== "idle";
  return (
    <>
      <div aria-hidden="true" className="h-0.5 bg-inverse">
        {loading && <div className="h-full w-full animate-pulse bg-highlight" />}
      </div>
      <p role="status" className="sr-only">
        {loading ? "Loading page" : ""}
      </p>
    </>
  );
}
