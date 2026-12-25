import Link from "next/link";
import { requireAccount } from "@/lib/account";

const video = "/videos/headphones";
const groups: [string, [string, string][]][] = [
  ["Sign in", [["Sign in", "/login"], ["Create account", "/login?show=sign-up"]]],
  ["Dashboard", [["With videos", "/"], ["No videos yet", "/?show=empty"], ["Problem and delete", "/?show=problem"]]],
  ["Idea", [["Start", "/videos/new/idea"], ["Pick an angle", "/videos/new/idea?show=angles"]]],
  ["Storyboard", [["Scenes", `${video}/storyboard`], ["Claim reminder", `${video}/storyboard?show=claim`]]],
  ["Creating", [["Working", `${video}/creating?show=paused`], ["One scene failed", `${video}/creating?show=failed`]]],
  ["Review", [["Review", `${video}/review`], ["Confirm a change", `${video}/review?show=change`]]],
  ["Post", [["Ready to post", `${video}/publish`], ["Instagram not connected", `${video}/publish?show=not-connected`], ["In progress", `${video}/publish?show=posting`], ["Done", `${video}/publish?show=posted`], ["Result unclear", `${video}/publish?show=unclear`]]],
  ["Settings", [["Settings", "/settings"], ["Instagram not connected", "/settings?show=not-connected"]]],
];

/** A list of every approved screen, for looking at them one by one. Removed before release. */
export default async function ScreensPage() {
  await requireAccount();
  return (
    <main className="mx-3 my-3 max-w-[760px] rounded-2xl bg-white px-4 py-6 md:mx-auto md:my-[18px] md:px-[42px] md:py-10 shadow-panel">
      <h1 className="text-[32px] lg:text-[42px] leading-tight">All 20 screens</h1>
      <p className="mb-8 mt-2 text-muted">Everything here uses sample data.</p>
      {groups.map(([name, links]) => (
        <section key={name} className="border-t border-line py-4 sm:flex">
          <h2 className="w-44 shrink-0 text-base">{name}</h2>
          <ul className="flex flex-wrap gap-x-7 gap-y-2 max-sm:mt-1">
            {links.map(([label, href]) => <li key={href}><Link href={href} className="inline-block font-medium text-brand hover:underline max-lg:py-2">{label}</Link></li>)}
          </ul>
        </section>
      ))}
    </main>
  );
}
