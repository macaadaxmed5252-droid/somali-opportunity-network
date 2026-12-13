import { Alert } from "../components/ui";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";

export default function AssistantPage() {
  return (
    <>
      <PageHeader
        title="Opportunity assistant"
        lead="Ask for opportunities in your own words. The assistant searches and compares the same verified records you can browse."
      />
      <PageBody className="flex max-w-prose flex-col gap-4">
        <Alert tone="info" title="The assistant is not connected yet">
          It will run in your browser using the open agentic web runtime and an AI provider you choose. Your
          key will stay in your browser.
        </Alert>
      </PageBody>
    </>
  );
}
