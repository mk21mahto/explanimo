import Link from "next/link";

const video = "/videos/headphones";
const groups: [string, [string, string][]][] = [
  ["Sign in", [["Sign in", "/login"], ["No access", "/login?show=no-access"]]],
  ["Dashboard", [["With videos", "/"], ["No videos yet", "/?show=empty"], ["Problem and delete", "/?show=problem"]]],
  ["Idea", [["Start", "/videos/new/idea"], ["Pick an angle", "/videos/new/idea?show=angles"]]],
  ["Storyboard", [["Scenes", `${video}/storyboard`], ["Claim reminder", `${video}/storyboard?show=claim`]]],
  ["Creating", [["Working", `${video}/creating?show=paused`], ["One scene failed", `${video}/creating?show=failed`]]],
  ["Review", [["Review", `${video}/review`], ["Confirm a change", `${video}/review?show=change`]]],
  ["Post", [["Ready to post", `${video}/publish`], ["Instagram not connected", `${video}/publish?show=not-connected`], ["In progress", `${video}/publish?show=posting`], ["Done", `${video}/publish?show=posted`], ["Result unclear", `${video}/publish?show=unclear`]]],
  ["Settings", [["Settings", "/settings"], ["Instagram not connected", "/settings?show=not-connected"]]],
];

/** A list of every approved screen, for looking at them one by one. Removed before release. */
export default function ScreensPage() {
  return (
    <main className="mx-auto my-[18px] max-w-[760px] rounded-2xl bg-white px-[42px] py-10 shadow-panel">
      <h1 className="text-[42px] leading-tight">All 20 screens</h1>
      <p className="mb-8 mt-2 text-muted">Everything here uses sample data.</p>
      {groups.map(([name, links]) => (
        <section key={name} className="flex border-t border-line py-4">
          <h2 className="w-44 shrink-0 text-base">{name}</h2>
          <ul className="flex flex-wrap gap-x-7 gap-y-2">
            {links.map(([label, href]) => <li key={href}><Link href={href} className="font-medium text-brand hover:underline">{label}</Link></li>)}
          </ul>
        </section>
      ))}
    </main>
  );
}
