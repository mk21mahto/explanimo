import { ButtonLink } from "@/components/ui";

/** Also shown for a deleted video and for somebody else's. The built-in page turns white on white in dark mode. */
export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center lg:py-24">
      <h1 className="text-[28px] leading-tight">This page does not exist</h1>
      <p className="mb-7 mt-3 text-muted">It may have been deleted, or the address is not right.</p>
      <ButtonLink href="/">Go to your videos</ButtonLink>
    </div>
  );
}
