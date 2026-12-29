// Interface components on their own: what they show, what they announce, what they call.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { ActionApprovalDialog } from "../../src/components/layout/ActionApprovalDialog.jsx";
import {
  DeadlineText,
  EligibilityBadge,
  OpportunityCard,
  SaveButton,
  SearchForm,
} from "../../src/components/opportunity/index.js";
import { Modal } from "../../src/components/ui/index.js";
import { TextField } from "../../src/components/ui/Field.jsx";
import * as approval from "../../public/core/action-approval.js";
import { toRecord } from "../../public/core/opportunity-schema.js";
import { DEMO, LIVE, makeStore } from "./support.jsx";

let current;
vi.mock("../../src/services/storeClient.js", () => ({
  peekStore: () => current.store,
  loadStore: async () => current.store,
}));
vi.mock("../../src/services/approvalClient.js", () => ({
  loadApproval: async () => import("../../public/core/action-approval.js"),
}));
beforeEach(() => {
  current = makeStore();
});

describe("SaveButton", () => {
  it("saves and unsaves through the shared store, and announces the state", async () => {
    render(<SaveButton id="demo-python-beginners" title="Example Python for Beginners" />);
    const button = screen.getByRole("button", { name: /^Save\s*Example Python for Beginners/ });
    await waitFor(() => expect(current.store.getSnapshot().records.status).toBe("ready"));
    expect(button.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(button.textContent).toMatch(/^Saved/);
    expect(current.store.isSaved("demo-python-beginners")).toBe(true);
    fireEvent.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(JSON.parse(current.map.get("son:saved:v1"))).toEqual([]);
  });

  it("follows a save made elsewhere, such as by the assistant", async () => {
    render(<SaveButton id="demo-cloud-bootcamp" title="Example Cloud Skills Bootcamp" />);
    await waitFor(() => expect(current.store.getSnapshot().records.status).toBe("ready"));
    act(() => void current.store.save("demo-cloud-bootcamp"));
    expect(screen.getByRole("button").getAttribute("aria-pressed")).toBe("true");
  });
});

describe("SearchForm", () => {
  it("has a label, trims the query and limits its length", () => {
    const onSearch = vi.fn();
    render(<SearchForm onSearch={onSearch} />);
    const input = screen.getByLabelText("Search opportunities");
    expect(input.maxLength).toBe(100);
    fireEvent.change(input, { target: { value: "  computer    science " } });
    fireEvent.submit(screen.getByRole("search"));
    expect(onSearch).toHaveBeenCalledWith("computer science");
  });

  it("an empty search means show everything", () => {
    const onSearch = vi.fn();
    render(<SearchForm onSearch={onSearch} initialQuery="python" />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "   " } });
    fireEvent.submit(screen.getByRole("search"));
    expect(onSearch).toHaveBeenCalledWith("");
  });

  it("follows the address when it changes from outside", () => {
    const { rerender } = render(<SearchForm onSearch={() => {}} initialQuery="python" />);
    rerender(<SearchForm onSearch={() => {}} initialQuery="" />);
    expect(screen.getByRole("searchbox").value).toBe("");
  });
});

describe("OpportunityCard", () => {
  const card = (record) =>
    render(
      <MemoryRouter>
        <OpportunityCard record={record} today="2026-12-14" />
      </MemoryRouter>,
    );

  it.each(LIVE.records.map((r) => [r.id, r]))("shows the published facts of %s", (id, raw) => {
    card(toRecord(raw));
    expect(screen.getByRole("link", { name: raw.title }).getAttribute("href")).toBe(`/opportunities/${id}`);
    const article = screen.getByRole("article");
    expect(article.textContent).toContain(raw.provider);
    expect(article.textContent).not.toMatch(/undefined|null|NaN|\[object/);
    expect(article.textContent).not.toContain("Demonstration");
    const known = raw.country_restrictions.somalia === "eligible";
    expect(/Somalia named|Open to all countries|Open to a group with Somalia/.test(article.textContent)).toBe(
      known,
    );
    expect(article.textContent.includes("Eligibility not stated")).toBe(!known);
  });

  it("marks a verified record checked more than 180 days ago, and no fresh one", () => {
    const record = toRecord(LIVE.records[0]);
    const old = render(
      <MemoryRouter>
        <OpportunityCard record={{ ...record, verifiedOn: "2026-01-01" }} today="2026-12-14" />
      </MemoryRouter>,
    );
    expect(screen.getByText("Needs re-check")).toBeTruthy();
    old.unmount();
    card(record);
    expect(screen.queryByText("Needs re-check")).toBeNull();
  });

  it("marks a demonstration record", () => {
    card(toRecord(DEMO.records[0]));
    expect(screen.getByText("Demonstration")).toBeTruthy();
  });

  it("missing facts are called not stated, never guessed", () => {
    const record = toRecord(DEMO.records[0]);
    card({ ...record, somaliaEligibility: undefined, cost: undefined, deadline: undefined });
    for (const text of ["Eligibility not stated", "Cost not stated", "Deadline not stated"])
      expect(screen.getByText(text)).toBeTruthy();
  });
});

describe("EligibilityBadge and DeadlineText", () => {
  it("an unknown grade never reads as eligible", () => {
    render(<EligibilityBadge grade="something-new" />);
    expect(screen.getByText("Eligibility not stated")).toBeTruthy();
  });

  it.each([
    ["2026-12-13", "Closed on 13 December 2026"],
    ["2026-12-14", "Closes today, 14 December 2026"],
    ["2026-12-15", "Closes 15 December 2026 · 1 day left"],
    ["2027-01-13", "Closes 13 January 2027 · 30 days left"],
  ])("a fixed deadline on %s", (date, text) => {
    const { container } = render(<DeadlineText deadline={{ type: "fixed", date }} today="2026-12-14" />);
    expect(container.textContent).toBe(text);
  });

  it("a fixed deadline with no date is not stated", () => {
    const { container } = render(
      <DeadlineText deadline={{ type: "fixed", date: null }} today="2026-12-14" />,
    );
    expect(container.textContent).toBe("Deadline not stated");
  });
});

describe("TextField", () => {
  it("ties the label, hint and error to the input", () => {
    render(<TextField label="Email" hint="Work address" error="Enter an address" required />);
    const input = screen.getByLabelText(/Email/);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const described = input.getAttribute("aria-describedby").split(" ");
    expect(described.map((id) => document.getElementById(id).textContent)).toEqual([
      "Work address",
      "Enter an address",
    ]);
  });
});

describe("Modal", () => {
  it("moves focus to its heading, and back to the opener on close", () => {
    const onClose = vi.fn();
    const view = (open) => (
      <>
        <button>Open</button>
        <Modal open={open} onClose={onClose} title="Sure?" />
      </>
    );
    const { rerender } = render(view(false));
    screen.getByText("Open").focus();
    rerender(view(true));
    expect(document.activeElement.textContent).toBe("Sure?");
    fireEvent.click(screen.getByRole("button", { name: "Close dialog" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    rerender(view(false));
    expect(document.activeElement.textContent).toBe("Open");
  });
});

describe("Modal opened again at once", () => {
  it("a late close event of the last opening does not close this one", () => {
    const onClose = vi.fn();
    const { rerender } = render(<Modal open onClose={onClose} title="First" />);
    rerender(<Modal open={false} onClose={onClose} title="First" />);
    rerender(<Modal open onClose={onClose} title="Second" />);
    onClose.mockClear();
    fireEvent(screen.getByRole("dialog"), new Event("close"));
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("ActionApprovalDialog", () => {
  const request = {
    action: "save_opportunity",
    origin: "https://example.org",
    title: "Save this opportunity?",
    summary: "The assistant asks to add it.",
    approveLabel: "Save it",
    declineLabel: "Don't save",
    details: [{ label: "Opportunity", value: "<b>CS50x</b>" }],
    arguments: { id: "harvard-cs50x" },
  };
  async function open(signal) {
    render(<ActionApprovalDialog />);
    await waitFor(() => expect(approval.hasApprover()).toBe(true));
    let answer;
    await act(async () => {
      answer = approval.requestApproval(request, signal);
    });
    return { answer, dialog: within(screen.getByRole("dialog")) };
  }

  it("shows the change and the exact call, as text and not as HTML", async () => {
    const { answer, dialog } = await open();
    expect(dialog.getByText("<b>CS50x</b>")).toBeTruthy();
    expect(dialog.getByText(/"id": "harvard-cs50x"/)).toBeTruthy();
    await act(async () => fireEvent.click(dialog.getByRole("button", { name: "Save it" })));
    expect(await answer).toEqual({ approved: true });
  });

  it.each(["Don't save", "Close dialog"])("%s declines", async (name) => {
    const { answer, dialog } = await open();
    await act(async () => fireEvent.click(dialog.getByRole("button", { name })));
    expect((await answer).approved).toBe(false);
  });

  it("a timeout closes the dialog and declines", async () => {
    const controller = new AbortController();
    const { answer } = await open(controller.signal);
    await act(async () => controller.abort());
    expect((await answer).approved).toBe(false);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("once the page is gone, every request is declined", async () => {
    const { unmount } = render(<ActionApprovalDialog />);
    await waitFor(() => expect(approval.hasApprover()).toBe(true));
    unmount();
    expect((await approval.requestApproval(request)).approved).toBe(false);
  });
});
