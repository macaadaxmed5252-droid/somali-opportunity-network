// DEMONSTRATION RECORDS: fictional, for layout and interaction only.
//
// Every record is clearly fictional: "Example ..." providers, links on example.org (a domain
// reserved for examples, RFC 2606), and status "demo", which the UI labels everywhere.
// They are NOT real opportunities, and they make no claim about any real programme.
// Verified records replace this file when the curated dataset is added.

export const DEMO_NOTICE =
  "Demonstration records: fictional examples that show how the site works. They are not real opportunities.";

export const demoOpportunities = [
  {
    id: "demo-undergraduate-scholarship",
    status: "demo",
    category: "scholarship",
    title: "Example Undergraduate Scholarship",
    provider: "Example Education Trust",
    summary:
      "A fictional full scholarship for a bachelor's degree, used to show how scholarship records appear.",
    description:
      "This demonstration record shows the information a verified scholarship would include: who funds it, what it covers, who may apply and when applications close. In a real record, every statement comes from the provider's official page.",
    level: ["Undergraduate"],
    mode: "On campus",
    language: ["English"],
    duration: "4 years",
    cost: { type: "funded", note: "Tuition, accommodation and a monthly allowance (example)." },
    deadline: { type: "fixed", date: "2027-03-15" },
    eligibility:
      "Applicants who have finished secondary school and have not started a bachelor's degree (example).",
    somaliaEligibility: {
      grade: "explicit",
      quote: "Applicants from Somalia, Kenya and Ethiopia are eligible. (example text)",
      sourceUrl: "https://example.org/scholarships/undergraduate/eligibility",
    },
    officialUrl: "https://example.org/scholarships/undergraduate",
    sources: [{ url: "https://example.org/scholarships/undergraduate", label: "Provider page (example)" }],
    verifiedOn: "2026-12-10",
  },
  {
    id: "demo-masters-scholarship",
    status: "demo",
    category: "scholarship",
    title: "Example Master's Scholarship",
    provider: "Example University Foundation",
    summary:
      "A fictional partial scholarship for a master's degree, showing an 'open to all countries' record.",
    description:
      "This demonstration record shows a scholarship that covers part of the cost. It illustrates how the site separates what a provider publishes from what it does not say.",
    level: ["Master's"],
    mode: "On campus",
    language: ["English"],
    duration: "2 years",
    cost: { type: "partial", note: "Covers 50% of tuition (example)." },
    deadline: { type: "fixed", date: "2027-01-31" },
    eligibility: "Applicants with a bachelor's degree in any subject (example).",
    somaliaEligibility: {
      grade: "all_countries",
      quote: "Applications are welcome from all nationalities. (example text)",
      sourceUrl: "https://example.org/foundation/masters",
    },
    officialUrl: "https://example.org/foundation/masters",
    sources: [{ url: "https://example.org/foundation/masters", label: "Provider page (example)" }],
    verifiedOn: "2026-12-08",
  },
  {
    id: "demo-web-development-course",
    status: "demo",
    category: "course",
    title: "Example Full-Stack Web Development Course",
    provider: "Example Open Academy",
    summary: "A fictional free online course covering HTML, CSS, JavaScript and back-end basics.",
    description:
      "This demonstration record shows a free, self-paced course. Real course records list the syllabus, expected hours and whether a certificate costs money.",
    level: ["Beginner", "Intermediate"],
    mode: "Online, self-paced",
    language: ["English"],
    duration: "About 300 hours",
    cost: { type: "free", note: "No fee (example)." },
    deadline: { type: "rolling" },
    eligibility: "Anyone with an internet connection (example).",
    somaliaEligibility: {
      grade: "all_countries",
      quote: "Free for learners everywhere. (example text)",
      sourceUrl: "https://example.org/academy/full-stack",
    },
    officialUrl: "https://example.org/academy/full-stack",
    sources: [{ url: "https://example.org/academy/full-stack", label: "Course page (example)" }],
    verifiedOn: "2026-12-12",
  },
  {
    id: "demo-python-beginners",
    status: "demo",
    category: "course",
    title: "Example Python for Beginners",
    provider: "Example Learning Lab",
    summary: "A fictional introductory Python course with an optional paid certificate.",
    description:
      "This demonstration record shows a free course where only the certificate costs money, a common pattern the site makes visible.",
    level: ["Beginner"],
    mode: "Online, self-paced",
    language: ["English"],
    duration: "About 6 weeks",
    cost: {
      type: "free_with_paid_certificate",
      note: "Learning is free; the certificate is paid (example).",
    },
    deadline: { type: "rolling" },
    eligibility: "No prior programming experience needed (example).",
    somaliaEligibility: { grade: "not_stated" },
    officialUrl: "https://example.org/lab/python",
    sources: [{ url: "https://example.org/lab/python", label: "Course page (example)" }],
    verifiedOn: "2026-11-30",
  },
  {
    id: "demo-cloud-bootcamp",
    status: "demo",
    category: "tech_program",
    title: "Example Cloud Skills Bootcamp",
    provider: "Example Tech Institute",
    summary:
      "A fictional 12-week online bootcamp, showing a programme whose eligibility excludes some countries.",
    description:
      "This demonstration record shows how the site presents a programme with country restrictions: the exact restriction is quoted, with its source.",
    level: ["Intermediate"],
    mode: "Online, live classes",
    language: ["English"],
    duration: "12 weeks",
    cost: { type: "free", note: "Free for accepted participants (example)." },
    deadline: { type: "fixed", date: "2027-02-20" },
    eligibility: "Applicants aged 18–30 with basic programming knowledge (example).",
    somaliaEligibility: {
      grade: "excluded",
      quote: "Open to residents of the listed countries only; Somalia is not included. (example text)",
      sourceUrl: "https://example.org/institute/cloud-bootcamp/faq",
    },
    officialUrl: "https://example.org/institute/cloud-bootcamp",
    sources: [{ url: "https://example.org/institute/cloud-bootcamp/faq", label: "Programme FAQ (example)" }],
    verifiedOn: "2026-12-01",
  },
  {
    id: "demo-javascript-practice",
    status: "demo",
    category: "resource",
    title: "Example JavaScript Practice Platform",
    provider: "Example Code Commons",
    summary: "A fictional free practice site with exercises and solutions for JavaScript learners.",
    description:
      "This demonstration record shows a programming resource: no application or deadline, just a link to start learning.",
    level: ["Beginner", "Intermediate", "Advanced"],
    mode: "Online",
    language: ["English"],
    cost: { type: "free", note: "Free to use (example)." },
    deadline: { type: "not_stated" },
    eligibility: "Anyone (example).",
    somaliaEligibility: {
      grade: "all_countries",
      quote: "Available worldwide. (example text)",
      sourceUrl: "https://example.org/commons/javascript",
    },
    officialUrl: "https://example.org/commons/javascript",
    sources: [{ url: "https://example.org/commons/javascript", label: "Resource page (example)" }],
    verifiedOn: "2026-12-05",
  },
];
