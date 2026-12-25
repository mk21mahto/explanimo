import Image from "next/image";
import { redirect } from "next/navigation";
import { passwordLength } from "@explanimo/shared/account-rules";
import picture from "@/assets/sign-in.webp";
import { SignInForm } from "@/components/sign-in-form";
import { currentAccount } from "@/lib/account";
import { logError } from "@/lib/api";
import { safePath } from "@/lib/session-cookie";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { show, next } = await searchParams;
  const signUp = show === "sign-up";
  if (!signUp) {
    // The page still opens when the database does not answer.
    const account = await currentAccount().catch((error: unknown) => logError("Sign-in page", error));
    if (account) redirect(safePath(next));
  }
  return (
    <main className="grid min-h-dvh place-items-center p-3 sm:p-8">
      <div className="flex w-full max-w-[924px] flex-col rounded-2xl bg-white p-4 md:flex-row md:p-[22px] shadow-panel">
        <div className="flex-1 px-2 pb-9 pt-3 md:px-9 md:pt-9">
          <p className="font-display text-[17px] font-medium">Explanimo</p>
          <h1 className="mt-8 max-w-[350px] text-[32px] leading-[1.2] lg:text-[42px]">
            {signUp ? "Create your account" : "Turn an idea into an explainer video"}
          </h1>
          <SignInForm key={String(signUp)} signUp={signUp} next={safePath(next)} passwordLength={passwordLength} />
        </div>
        <Image src={picture} alt="" loading="eager" className="h-48 w-full rounded-lg object-cover sm:h-80 md:h-auto md:w-[45%] lg:w-[418px]" />
      </div>
    </main>
  );
}
