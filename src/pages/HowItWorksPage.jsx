import { Alert, Card } from "../components/ui";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";

const sections = [
  {
    title: "Verified records",
    text: "Each opportunity links to the provider's official page, lists its sources and shows the date it was last checked. When a fact such as a deadline or country eligibility is not published, we show it as not stated.",
  },
  {
    title: "Two cooperating agents",
    text: "An Opportunity Concierge understands your request and hands the research to an Opportunity Researcher, which searches the records through this website's own actions.",
  },
  {
    title: "Your key, your browser",
    text: "The agents run in your browser with an AI provider you choose. Your key is stored in your browser and sent only to that provider.",
  },
  {
    title: "Partner sites, with your consent",
    text: "The assistant can ask another open agentic website for help. Before it does, you see which site and what will be sent, and nothing is sent without your approval.",
  },
];

export default function HowItWorksPage() {
  return (
    <>
      <PageHeader
        title="How it works"
        lead="An open agentic website: verified data, a published agent network, and the browser you already use."
      />
      <PageBody className="flex flex-col gap-6">
        <Alert tone="warning" title="Being built">
          The assistant and partner connections described here are not live yet.
        </Alert>
        <ol className="grid gap-4 md:grid-cols-2">
          {sections.map(({ title, text }, i) => (
            <li key={title}>
              <Card as="section" className="h-full" aria-labelledby={`how-${i}`}>
                <p className="font-mono text-sm text-ink-accent">0{i + 1}</p>
                <h2 id={`how-${i}`} className="mt-1 text-xl">
                  {title}
                </h2>
                <p className="mt-2 text-sm">{text}</p>
              </Card>
            </li>
          ))}
        </ol>
      </PageBody>
    </>
  );
}
