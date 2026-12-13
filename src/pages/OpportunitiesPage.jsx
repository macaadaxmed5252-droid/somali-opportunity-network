import { Link } from "react-router";
import { SearchCheck } from "lucide-react";
import { buttonClasses, EmptyState } from "../components/ui";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";

export default function OpportunitiesPage() {
  return (
    <>
      <PageHeader
        title="Opportunities"
        lead="Scholarships, free courses, technology programs and programming resources, checked against their official sources."
      />
      <PageBody>
        <EmptyState
          icon={SearchCheck}
          title="Verified opportunities are on their way"
          action={
            <Link to="/how-it-works" className={buttonClasses({ variant: "secondary" })}>
              How we verify
            </Link>
          }
        >
          We publish an opportunity only after checking it on the provider's official website, so the list
          starts small and grows.
        </EmptyState>
      </PageBody>
    </>
  );
}
