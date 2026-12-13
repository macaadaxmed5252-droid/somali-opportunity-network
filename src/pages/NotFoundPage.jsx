import { Link } from "react-router";
import { buttonClasses } from "../components/ui";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";
import { useNoIndex } from "../hooks/useNoIndex.js";

export default function NotFoundPage() {
  useNoIndex();
  return (
    <>
      <PageHeader title="Page not found" lead="The address may be mistyped, or the page may have moved." />
      <PageBody className="flex flex-wrap gap-3">
        <Link to="/" className={buttonClasses()}>
          Go to the home page
        </Link>
        <Link to="/opportunities" className={buttonClasses({ variant: "secondary" })}>
          Browse opportunities
        </Link>
      </PageBody>
    </>
  );
}
