"use client";

import { GlobeAltIcon } from "@heroicons/react/24/solid";
import { useAccount } from "@/lib/account";
import { useWorkshopOpen } from "@/lib/useWorkshop";

/** The Workshop needs accounts and its tables, so a server without them doesn't offer it. */
export function WorkshopLink() {
  const { state } = useAccount();
  const open = useWorkshopOpen();
  if (!open || state === "off" || state === "loading") return null;
  return (
    <a className="quiet-link" href="/workshop">
      <GlobeAltIcon className="icon-s" aria-hidden="true" />
      Workshop
    </a>
  );
}
