import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";
import { SOURCE_URL } from "../config/site.js";

export default function AboutPage() {
  return (
    <>
      <PageHeader title="About" lead="Why Somali Opportunity Network exists and who builds it." />
      <PageBody className="flex max-w-prose flex-col gap-4">
        <p>
          Education opportunities are spread across many websites, and it is often unclear whether applicants
          from Somalia can apply. Somali Opportunity Network brings verified scholarships, free courses,
          technology programs and programming resources together, and says plainly what is confirmed and what
          is not.
        </p>
        <p>
          It is an entry in the Open Agentic Web Challenge: a website that publishes an agent network other
          websites and browsers can use, following an open specification.
        </p>
        <p>
          The project is open source under the Apache License 2.0.{" "}
          <a href={SOURCE_URL} rel="noopener noreferrer">
            Read the source code
          </a>
          .
        </p>
      </PageBody>
    </>
  );
}
