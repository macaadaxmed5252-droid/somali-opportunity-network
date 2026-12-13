import { isRouteErrorResponse, Link, useRouteError } from "react-router";
import { RotateCw } from "lucide-react";
import { Alert, Button, buttonClasses } from "../components/ui";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";
import NotFoundPage from "./NotFoundPage.jsx";

// A page's code failed to download: usually a lost connection, or a new version was deployed.
function isLoadFailure(error) {
  return /dynamically imported module|Importing a module script failed|Failed to fetch|error loading/i.test(
    String(error?.message || error),
  );
}

// Route error boundary: shown inside the site layout when a page fails to load or render.
// Details stay in the console; the visitor gets a plain explanation and a way forward.
export default function RouteErrorPage() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;
  const loadFailure = isLoadFailure(error);
  return (
    <>
      <PageHeader title={loadFailure ? "This page could not load" : "Something went wrong"} />
      <PageBody className="flex max-w-prose flex-col gap-4">
        <Alert tone="error" title={loadFailure ? "The page did not download" : "The page stopped working"}>
          {loadFailure
            ? "Check your internet connection, then reload. If the site was just updated, reloading fetches the new version."
            : "Reload the page to try again. If it keeps happening, go back to the home page."}
        </Alert>
        <div className="flex flex-wrap gap-3">
          <Button icon={RotateCw} onClick={() => window.location.reload()}>
            Reload the page
          </Button>
          <Link to="/" className={buttonClasses({ variant: "secondary" })}>
            Go to the home page
          </Link>
        </div>
      </PageBody>
    </>
  );
}
