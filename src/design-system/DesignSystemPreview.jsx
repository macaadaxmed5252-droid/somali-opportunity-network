import { useState } from "react";
import { BadgeCheck, Bookmark, CircleHelp, Inbox, Search, ShieldCheck, Trash2 } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  SelectField,
  Skeleton,
  Spinner,
  TextField,
} from "../components/ui";
import { Logo, LogoMark } from "../components/brand/Logo.jsx";

// Reference sheet for the design system (T2). Not an application page: it shows every token
// and primitive in one place for review, screenshots and accessibility checks.

const brand = [
  ["charcoal", "#111C1F", "Charcoal: page background"],
  ["lime", "#B3F81E", "Neon Lime: primary action, logo, links"],
  ["cream", "#F4F5F0", "Cream: headings and body text"],
  ["panel", "#171E23", "Dark Panel: cards and panels"],
  ["pill", "#141F22", "Pill Dark: category pills"],
  ["slate", "#232E32", "Slate Grey: search bar, card borders"],
  ["lime-soft", "#C5F467", "Soft Lime: tags, badges, sparkles"],
  ["glow-green", "#275922", "Glow Green: hero glow centre (decorative)"],
  ["deep-green", "#12311F", "Deep Green: hero glow edge (decorative)"],
  ["circuit", "#2B5E1C", "Circuit Green: circuit lines (decorative)"],
  ["grey", "#BCBFC0", "Light Grey: small text"],
  ["gold", "#EAD50C", "Gold: trophy icon only"],
  ["gold-dark", "#D9B90F", "Dark Gold: trophy handles and base"],
];

const support = [
  ["steel", "#6B7578", "Control borders"],
  ["lime-tint", "#1E2F1E", "Success background"],
  ["gold-tint", "#2A2A16", "Warning background"],
  ["coral", "#FF8A80", "Error"],
  ["coral-tint", "#3A1F22", "Error background"],
];

const swatchClass = {
  charcoal: "bg-charcoal",
  lime: "bg-lime",
  cream: "bg-cream",
  panel: "bg-panel",
  pill: "bg-pill",
  slate: "bg-slate",
  "lime-soft": "bg-lime-soft",
  "glow-green": "bg-glow-green",
  "deep-green": "bg-deep-green",
  circuit: "bg-circuit",
  grey: "bg-grey",
  gold: "bg-gold",
  "gold-dark": "bg-gold-dark",
  steel: "bg-steel",
  "lime-tint": "bg-lime-tint",
  "gold-tint": "bg-gold-tint",
  coral: "bg-coral",
  "coral-tint": "bg-coral-tint",
};

function Section({ id, title, children, lead }) {
  return (
    <section aria-labelledby={id} className="border-t border-line py-10">
      <h2 id={id} className="text-2xl">
        {title}
      </h2>
      {lead && <p className="mt-2 max-w-prose text-ink-muted">{lead}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

function Swatches({ items }) {
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
      {items.map(([name, hex, role]) => (
        <li key={name} className="overflow-hidden rounded-md border border-line bg-surface">
          <span aria-hidden="true" className={`block h-16 border-b border-line ${swatchClass[name]}`} />
          <span className="block p-3">
            <span className="block text-sm font-medium text-ink-strong">{name}</span>
            <code className="block text-xs text-ink-muted">{hex}</code>
            <span className="block text-xs text-ink-muted">{role}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function DesignSystemPreview() {
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  return (
    <>
      <div className="on-inverse">
        <div className="mx-auto max-w-content px-4 py-14 md:px-6 md:py-20">
          <p className="text-sm font-medium tracking-wide text-ink-inverse-accent uppercase">
            Design system · T2
          </p>
          <h1 className="mt-3 max-w-3xl text-4xl md:text-5xl">
            Discover Opportunities. Connect Agents. Unlock Potential.
          </h1>
          <p className="mt-4 max-w-prose text-lg text-ink-inverse-muted">
            Verified scholarships, free courses and technology programs for Somali students and developers.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button variant="accent" size="lg" icon={Search}>
              Find opportunities
            </Button>
            <a href="#components" className="inline-flex min-h-12 items-center px-2 text-lg">
              See the components
            </a>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-content px-4 md:px-6">
        <Section
          id="logo"
          title="Logo: Waypoint"
          lead="A path rising through connected nodes to a lime destination: discovery, connection and growth."
        >
          <div className="flex flex-wrap items-center gap-6">
            <Card className="flex items-center gap-6">
              <Logo />
              <LogoMark className="size-12" title="Somali Opportunity Network mark" />
              <LogoMark className="size-4" title="Mark at 16 pixels" />
            </Card>
            <div className="on-inverse flex items-center gap-6 rounded-md p-5">
              <Logo inverse />
              <img src="/favicon.svg" alt="Favicon" width="32" height="32" />
            </div>
          </div>
        </Section>

        <Section
          id="colour"
          title="Colour"
          lead="Six approved brand colours, plus supporting tones that make text and controls meet WCAG AA."
        >
          <Swatches items={brand} />
          <h3 className="mt-8 text-xl">Supporting tones</h3>
          <div className="mt-4">
            <Swatches items={support} />
          </div>
        </Section>

        <Section
          id="type"
          title="Typography"
          lead="Source Serif 4 for headings, IBM Plex Sans for reading and controls, IBM Plex Mono for dates and identifiers."
        >
          <div className="flex flex-col gap-4">
            <p className="font-serif text-5xl font-semibold tracking-tight text-ink-strong">Display 52</p>
            <p className="font-serif text-4xl font-semibold tracking-tight text-ink-strong">Heading 40</p>
            <p className="font-serif text-3xl font-semibold tracking-tight text-ink-strong">Page title 32</p>
            <p className="font-serif text-2xl font-semibold text-ink-strong">Section 24</p>
            <p className="font-serif text-xl font-semibold text-ink-strong">Card title 20</p>
            <p className="max-w-prose text-lg">Lead 18: helping students find trustworthy opportunities.</p>
            <p className="max-w-prose">
              Body 16: every record shows where its information came from and when it was last checked. When
              something is unknown, we say so.
            </p>
            <p className="text-sm text-ink-muted">Metadata 14: Provider · Online · English</p>
            <p className="text-sm">
              <span className="font-medium text-ink-strong">Last verified</span>{" "}
              <time dateTime="2026-12-13">2026-12-13</time>
            </p>
          </div>
        </Section>

        <Section id="components" title="Buttons">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Primary</Button>
            <Button variant="accent">Accent</Button>
            <Button variant="secondary" icon={Bookmark}>
              Save
            </Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger" icon={Trash2}>
              Clear saved list
            </Button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button size="sm">Small</Button>
            <Button size="lg">Large</Button>
            <Button disabled>Disabled</Button>
            <Button
              loading={saving}
              onClick={() => {
                setSaving(true);
                setTimeout(() => setSaving(false), 1500);
              }}
            >
              {saving ? "Saving" : "Loading state"}
            </Button>
          </div>
        </Section>

        <Section id="forms" title="Form controls">
          <div className="grid max-w-3xl gap-6 md:grid-cols-2">
            <TextField
              label="Search"
              placeholder="e.g. Python for beginners"
              hint="Search titles, providers and topics."
            />
            <SelectField
              label="Category"
              options={[
                { value: "", label: "All categories" },
                { value: "scholarship", label: "Scholarships" },
                { value: "course", label: "Free courses" },
              ]}
            />
            <TextField
              label="Email"
              type="email"
              required
              defaultValue="not-an-email"
              error="Enter an email address like name@example.com."
            />
            <TextField label="Disabled field" disabled defaultValue="Not editable" />
          </div>
        </Section>

        <Section
          id="cards"
          title="Cards and badges"
          lead="Badges carry their meaning in words and an icon, never colour alone."
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Card as="article" raised>
              <div className="flex flex-wrap gap-2">
                <Badge tone="neutral">Scholarship</Badge>
                <Badge tone="success" icon={BadgeCheck}>
                  Somalia named
                </Badge>
                <Badge tone="warning" icon={CircleHelp}>
                  Eligibility not stated
                </Badge>
              </div>
              <h3 className="mt-3 text-xl">Example card title</h3>
              <p className="mt-1 text-sm text-ink-muted">Provider name · Fully funded · Master's</p>
              <p className="mt-3 text-sm">
                Layout sample with placeholder text. Real records carry their sources and verification dates.
              </p>
              <p className="mt-4 flex items-center gap-1.5 text-xs text-ink-muted">
                <ShieldCheck aria-hidden="true" className="size-4" />
                Verified <time dateTime="2026-12-13">2026-12-13</time>
              </p>
            </Card>
            <Card as="article">
              <div className="flex flex-wrap gap-2">
                <Badge tone="info">Free course</Badge>
                <Badge tone="danger">Country excluded</Badge>
                <Badge tone="accent">Deadline soon</Badge>
              </div>
              <h3 className="mt-3 text-xl">Flat card</h3>
              <p className="mt-3 text-sm">
                Cards are flat with a hairline edge; one raised shadow level exists for emphasis.
              </p>
            </Card>
          </div>
        </Section>

        <Section id="states" title="States">
          <div className="grid gap-4 md:grid-cols-2">
            <Alert tone="success" title="Saved">
              The opportunity is in your saved list.
            </Alert>
            <Alert
              tone="error"
              title="Could not load opportunities"
              action={
                <Button size="sm" variant="secondary">
                  Try again
                </Button>
              }
            >
              Check your connection and try again.
            </Alert>
            <Alert tone="warning" title="Check the official site">
              This deadline was last verified 40 days ago.
            </Alert>
            <Alert tone="info" title="How we verify">
              Every record links to its official source.
            </Alert>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <Card>
              <Spinner label="Loading opportunities" />
              <div className="mt-4 flex flex-col gap-2">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
              </div>
            </Card>
            <EmptyState
              icon={Inbox}
              title="No saved opportunities yet"
              action={<Button variant="secondary">Browse opportunities</Button>}
            >
              Save an opportunity to compare it later. Your list stays in this browser.
            </EmptyState>
          </div>
        </Section>

        <Section id="dialog" title="Dialog">
          <Button variant="secondary" onClick={() => setModalOpen(true)}>
            Open confirmation dialog
          </Button>
          <Modal
            open={modalOpen}
            onClose={() => setModalOpen(false)}
            title="Clear your saved list?"
            description="This removes all saved opportunities from this browser."
            footer={
              <>
                <Button variant="secondary" onClick={() => setModalOpen(false)}>
                  Keep my list
                </Button>
                <Button variant="danger" icon={Trash2} onClick={() => setModalOpen(false)}>
                  Clear my saved list
                </Button>
              </>
            }
          >
            <p>You cannot undo this.</p>
          </Modal>
        </Section>
      </div>
    </>
  );
}
