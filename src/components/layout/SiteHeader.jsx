import { NavLink, useMatches } from "react-router";
import { MAIN_NAV } from "../../config/site.js";
import { NavBar } from "../ui";
import { AccountMenu } from "./AccountMenu.jsx";
import { LanguageToggle } from "./LanguageToggle.jsx";
import { ThemeToggle } from "./ThemeToggle.jsx";
import { useT } from "../../lib/i18n.js";

// Connects the design-system NavBar to the router: NavLink sets aria-current="page" on the
// active link, and navigation happens without a full page reload. On the not-found page no
// section is current, even when the unknown address starts with a section's path.
export function SiteHeader() {
  const { t } = useT();
  const notFound = useMatches().some((match) => match.handle?.notFound);
  const renderLink = ({ to, end, className, onClick, children }) => (
    <NavLink
      to={to}
      end={end}
      className={className}
      onClick={onClick}
      aria-current={notFound ? "false" : "page"}
    >
      {children}
    </NavLink>
  );
  return (
    <NavBar
      links={MAIN_NAV.map((link) => ({ ...link, label: t(link.label) }))}
      renderLink={renderLink}
      menuExtra={
        <div className="sm:hidden">
          <LanguageToggle inMenu />
        </div>
      }
      action={
        <>
          <LanguageToggle />
          <ThemeToggle />
          <AccountMenu />
        </>
      }
    />
  );
}
