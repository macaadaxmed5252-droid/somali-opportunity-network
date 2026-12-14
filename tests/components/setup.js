import { afterEach, beforeEach, expect, vi } from "vitest";
import { cleanup } from "@testing-library/react";

// jsdom has the <dialog> element but may lack showModal(); this stands in for opening and
// closing only. The focus trap and Escape are tested in real browsers (check:actions,
// check:journeys).
HTMLDialogElement.prototype.showModal ??= function showModal() {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function close() {
  if (!this.open) return;
  this.open = false;
  this.dispatchEvent(new Event("close"));
};
window.scrollTo = () => {};

// React reports bad props, missing keys and state updates after unmount with console.error:
// any such message fails the test that caused it.
let errors;
beforeEach(() => {
  errors = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  const calls = errors.mock.calls.map((args) => String(args[0]));
  cleanup();
  expect(calls).toEqual([]);
});
