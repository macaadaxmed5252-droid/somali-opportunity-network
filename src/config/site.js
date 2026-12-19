// Site-wide constants and navigation. Plain data: imported by layouts and pages, imports nothing.

export const SITE_NAME = "Somali Opportunity Network";
export const SITE_TAGLINE = "Discover Opportunities. Connect Agents. Unlock Potential.";
export const SOURCE_URL = "https://github.com/macaadaxmed5252-droid/somali-opportunity-network";

// Main navigation, in order. `end` marks a link active only on its exact path.
export const MAIN_NAV = [
  { to: "/opportunities", label: "Opportunities" },
  { to: "/assistant", label: "Assistant" },
  { to: "/saved", label: "Saved" },
  { to: "/profile", label: "Profile" },
  { to: "/how-it-works", label: "How it works" },
  { to: "/about", label: "About" },
];
