"use client";

import { Button } from "./ui";

export function SignInButton({ next, again }: { next: string; again: boolean }) {
  return (
    <Button className="mt-7 gap-4" onClick={() => {
      const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
      window.location.assign(`/api/auth/google?${new URLSearchParams({ next, timeZone })}`);
    }}>
      {!again && <span aria-hidden className="font-display text-base font-semibold">G</span>}
      {again ? "Use another account" : "Continue with Google"}
    </Button>
  );
}
