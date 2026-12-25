"use client";

import Link from "next/link";
import { useState, type ComponentProps, type FormEvent } from "react";
import { Button } from "./ui";

function Field({ label, hint, ...props }: ComponentProps<"input"> & { label: string; hint?: string }) {
  return (
    <label className="block text-[13px] font-medium">
      {label}
      {/* 16 pixels on phones, because iPhones zoom in on smaller fields. */}
      <input required className="mt-1.5 h-11 w-full rounded-lg border border-line bg-field px-3 text-base font-normal outline-none focus:border-brand lg:text-[15px]" {...props} />
      {hint && <span className="mt-1.5 block font-normal text-muted">{hint}</span>}
    </label>
  );
}

const fieldProblems: Record<string, string> = {
  name: "Type your name.",
  email: "This email does not look right. It should look like name@example.com.",
};

type Props = { signUp: boolean; next: string; passwordLength: { min: number; max: number } };

export function SignInForm({ signUp, next, passwordLength }: Props) {
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProblem("");
    setBusy(true);
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    try {
      const answer = await fetch(`/api/auth/${signUp ? "signup" : "login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(signUp ? { ...values, timeZone } : values),
      });
      if (answer.ok) return window.location.assign(next);
      const { error } = await answer.json();
      const until = error.resetsAt && new Date(error.resetsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      setProblem(until ? `Too many tries. You can try again at ${until}.` : fieldProblems[error.field] ?? error.message);
    } catch {
      setProblem("Explanimo did not answer. Check your connection and try again.");
    }
    setBusy(false);
  }

  const other = `/login?${new URLSearchParams({ ...(!signUp && { show: "sign-up" }), next })}`;
  return (
    <>
      <form method="post" onSubmit={submit} className="mt-7 max-w-[350px] space-y-4">
        {signUp && <Field label="Name" name="name" autoComplete="name" maxLength={100} pattern=".*\S.*" />}
        <Field label="Email" name="email" type="email" autoComplete="username" maxLength={254} />
        <Field label="Password" name="password" type={visible ? "text" : "password"} maxLength={passwordLength.max}
          autoComplete={signUp ? "new-password" : "current-password"} minLength={signUp ? passwordLength.min : undefined}
          hint={signUp ? `At least ${passwordLength.min} characters. A few random words work well.` : undefined} />
        <label className="flex w-fit items-center gap-2.5 text-[13px] text-muted max-lg:py-2">
          <input type="checkbox" checked={visible} onChange={(event) => setVisible(event.target.checked)} className="size-4 accent-brand" />
          Show password
        </label>
        {problem && <p role="alert" className="text-[13px] font-medium">{problem}</p>}
        <Button type="submit" disabled={busy}>{signUp ? "Create account" : "Log in"}</Button>
      </form>
      <p className="mt-5 text-[13px] text-muted">
        {signUp ? "Already have an account?" : "New here?"}{" "}
        <Link href={other} className="inline-block font-medium text-brand hover:underline max-lg:py-2">{signUp ? "Log in" : "Create an account"}</Link>
      </p>
      {!signUp && (
        <details className="mt-1 text-[13px] text-muted">
          <summary className="w-fit cursor-pointer max-lg:py-2">Forgot your password?</summary>
          <p className="mt-1 max-w-[350px]">It can be reset on the computer that holds the Explanimo project. The command is in the project’s README.</p>
        </details>
      )}
    </>
  );
}
