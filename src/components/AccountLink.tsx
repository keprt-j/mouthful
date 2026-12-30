"use client";

import { UserCircleIcon } from "@heroicons/react/24/solid";
import { useAccount } from "@/lib/account";
import { Avatar } from "./Avatar";

/** The way to your account from anywhere. It keeps its place while we find out who's signed in. */
export function AccountLink() {
  const account = useAccount();
  if (account.state === "off") return null;
  if (account.state === "loading") return <span className="account-link is-waiting" aria-hidden="true" />;
  if (account.state === "in") {
    return (
      <a className="icon-btn account-link is-in" href="/account" aria-label={`Your account, ${account.name}`}>
        <Avatar look={account.look} avatar={account.avatar} />
      </a>
    );
  }
  return (
    <a className="btn btn-soft account-link" href="/account">
      <UserCircleIcon className="icon-s" aria-hidden="true" />
      <span>Sign in</span>
    </a>
  );
}
