import { NavLink, useMatches } from "react-router";
import { MAIN_NAV } from "../../config/site.js";
import { NavBar } from "../ui";
import { AccountMenu } from "./AccountMenu.jsx";
import { ThemeToggle } from "./ThemeToggle.jsx";

// Connects the design-system NavBar to the router: NavLink sets aria-current="page" on the
// active link, and navigation happens without a full page reload. On the not-found page no
// section is current, even when the unknown address starts with a section's path.
export function SiteHeader() {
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
      links={MAIN_NAV}
      renderLink={renderLink}
      action={
        <>
          <ThemeToggle />
          <AccountMenu />
        </>
      }
    />
  );
}
