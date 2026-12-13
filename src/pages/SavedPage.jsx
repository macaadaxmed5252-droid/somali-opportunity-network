import { Link } from "react-router";
import { Bookmark } from "lucide-react";
import { buttonClasses, EmptyState } from "../components/ui";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";

export default function SavedPage() {
  return (
    <>
      <PageHeader title="Saved opportunities" lead="Opportunities you save stay in this browser only." />
      <PageBody>
        <EmptyState
          icon={Bookmark}
          title="No saved opportunities yet"
          action={
            <Link to="/opportunities" className={buttonClasses({ variant: "secondary" })}>
              Browse opportunities
            </Link>
          }
        >
          Save an opportunity to compare it later.
        </EmptyState>
      </PageBody>
    </>
  );
}
