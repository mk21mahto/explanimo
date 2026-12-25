import Image from "next/image";
import picture from "@/assets/sign-in.webp";
import { SignInButton } from "@/components/sign-in-button";
import { currentAccount } from "@/lib/account";
import { logError } from "@/lib/api";
import { safePath } from "@/lib/session-cookie";
import { redirect } from "next/navigation";

const problems: Record<string, string> = {
  failed: "Google sign-in did not finish. Please try again.",
  "not-set-up": "Google sign-in is not set up yet. The Google keys are missing.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { show, next } = await searchParams;
  const noAccess = show === "no-access";
  const problem = typeof show === "string" ? problems[show] : undefined;
  if (!show) {
    // The page still opens when the database does not answer.
    const account = await currentAccount().catch((error: unknown) => logError("Sign-in page", error));
    if (account) redirect(safePath(next));
  }
  return (
    <main className="grid min-h-dvh place-items-center p-3 sm:p-8">
      <div className="flex w-full max-w-[924px] flex-col rounded-2xl bg-white p-4 md:flex-row md:p-[22px] shadow-panel">
        <div className="flex-1 px-2 pb-9 pt-3 md:px-9 md:pt-9">
          <p className="font-display text-[17px] font-medium">Explanimo</p>
          <h1 className={`text-[32px] lg:text-[42px] leading-[1.2] ${noAccess ? "mt-8 md:mt-12 max-w-[300px]" : "mt-8 md:mt-[72px] max-w-[350px]"}`}>
            {noAccess ? "Explanimo is not open to this account yet" : "Turn an idea into an explainer video"}
          </h1>
          {noAccess && <p className="mt-5 text-[13px] text-muted">You signed in with a Google account that has no access.<br />Nothing was saved.</p>}
          {problem && <p role="alert" className="mt-5 text-[13px] text-muted">{problem}</p>}
          <SignInButton next={safePath(next)} again={noAccess} />
        </div>
        <Image src={picture} alt="" loading="eager" className={`h-64 w-full rounded-lg object-cover sm:h-80 md:w-[45%] lg:w-[418px] ${noAccess ? "md:h-[484px]" : "md:h-[433px]"}`} />
      </div>
    </main>
  );
}
