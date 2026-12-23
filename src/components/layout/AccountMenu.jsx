import { useEffect, useRef, useState } from "react";
import { Bookmark, LogIn, LogOut, UserRound, UserRoundPen } from "lucide-react";
import { Link, useLocation } from "react-router";
import { useAccount } from "../../hooks/useAccount.js";

export function AccountMenu() {
  const account = useAccount();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const root = useRef(null);
  const trigger = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function dismiss(event) {
      if (!root.current?.contains(event.target)) setOpen(false);
    }
    function escape(event) {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  async function signOut() {
    setError("");
    if (await account.signOut()) {
      setOpen(false);
      trigger.current?.focus();
    } else {
      setError("Could not sign out. Please try again.");
    }
  }

  const signedIn = account.status === "signed_in";
  return (
    <div className="relative" ref={root}>
      <button
        ref={trigger}
        type="button"
        aria-label="Account menu"
        aria-expanded={open}
        aria-controls="account-popover"
        title="Account"
        onClick={() => {
          setOpen(!open);
          setError("");
        }}
        className="account-trigger inline-flex size-11 items-center justify-center rounded-full border border-hairline text-ink-inverse transition-colors hover:bg-inverse-raised hover:text-ink-inverse-accent"
      >
        <UserRound aria-hidden="true" className="size-5" />
      </button>
      {open && (
        <div id="account-popover" className="account-popover" aria-label="Account options">
          <div className="account-popover-heading">
            <span className="account-avatar">
              <UserRound aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-ink-strong">
                {signedIn ? account.user?.name || "Your account" : "Your account"}
              </p>
              <p className="text-xs text-ink-muted">
                {signedIn ? "Signed in" : "Profile and saved opportunities"}
              </p>
            </div>
          </div>
          {account.status === "loading" && (
            <p className="px-3 py-2 text-sm text-ink-muted">Checking your account…</p>
          )}
          {account.status === "signed_out" && (
            <a className="account-option" href={account.signInHref(pathname)}>
              <LogIn aria-hidden="true" className="size-4" /> Sign in with Google
            </a>
          )}
          <Link className="account-option" to="/profile" onClick={() => setOpen(false)}>
            <UserRoundPen aria-hidden="true" className="size-4" />{" "}
            {signedIn ? "Manage profile" : "Create or edit profile"}
          </Link>
          <Link className="account-option" to="/saved" onClick={() => setOpen(false)}>
            <Bookmark aria-hidden="true" className="size-4" /> Saved opportunities
          </Link>
          {signedIn && (
            <button className="account-option" type="button" disabled={account.busy} onClick={signOut}>
              <LogOut aria-hidden="true" className="size-4" /> Sign out
            </button>
          )}
          {error && (
            <p role="alert" className="px-3 py-2 text-sm text-ink-muted">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
