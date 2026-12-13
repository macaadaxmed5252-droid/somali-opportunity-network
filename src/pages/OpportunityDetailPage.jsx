import { Link, useParams } from "react-router";
import { FileQuestion } from "lucide-react";
import { buttonClasses, EmptyState } from "../components/ui";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";

// Opportunity ids are lowercase slugs (validated again by the data layer when it exists).
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export default function OpportunityDetailPage() {
  const { id = "" } = useParams();
  const valid = id.length <= 80 && ID_PATTERN.test(id);
  // No records are published yet, so every id is unknown for now.
  return (
    <>
      <PageHeader title="Opportunity not found" documentTitle="Opportunity not found" />
      <PageBody>
        <EmptyState
          icon={FileQuestion}
          title={
            valid ? "We could not find this opportunity" : "This link is not a valid opportunity address"
          }
          action={
            <Link to="/opportunities" className={buttonClasses({ variant: "secondary" })}>
              Back to opportunities
            </Link>
          }
        >
          It may have been removed after a check, or the link may be incomplete.
        </EmptyState>
      </PageBody>
    </>
  );
}
