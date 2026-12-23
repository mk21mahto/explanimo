import Image from "next/image";
import picture from "@/assets/sign-in.webp";
import { ButtonLink } from "@/components/ui";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const noAccess = (await searchParams).show === "no-access";
  return (
    <main className="grid min-h-screen place-items-center p-8">
      <div className="flex w-full max-w-[924px] rounded-2xl bg-white p-[22px] shadow-panel">
        <div className="flex-1 px-9 py-9">
          <p className="font-display text-[17px] font-medium">Explanimo</p>
          <h1 className={`text-[42px] leading-[1.2] ${noAccess ? "mt-12 max-w-[300px]" : "mt-[72px] max-w-[350px]"}`}>
            {noAccess ? "Explanimo is not open to this account yet" : "Turn an idea into an explainer video"}
          </h1>
          {noAccess && <p className="mt-5 text-[13px] text-muted">You signed in with a Google account that has no access.<br />Nothing was saved.</p>}
          {/* Real Google sign-in comes in the Foundation step. */}
          <ButtonLink href={noAccess ? "/login" : "/"} className="mt-7 gap-4">
            {!noAccess && <span aria-hidden className="font-display text-base font-semibold">G</span>}
            {noAccess ? "Use another account" : "Continue with Google"}
          </ButtonLink>
        </div>
        <Image src={picture} alt="" loading="eager" className={`w-[418px] rounded-lg object-cover ${noAccess ? "h-[484px]" : "h-[433px]"}`} />
      </div>
    </main>
  );
}
