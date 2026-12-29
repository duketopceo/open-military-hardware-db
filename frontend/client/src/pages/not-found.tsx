import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center px-6 text-center">
      <p className="font-mono text-xs text-[hsl(var(--bp-text-faint))]">404</p>
      <h1 className="mt-2 font-serif text-[32px] text-[hsl(var(--bp-text))]">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-[hsl(var(--bp-text-muted))]">
        The requested record or page does not exist in this archive.
      </p>
      <Link href="/">
        <span className="mt-5 inline-flex cursor-pointer items-center gap-1.5 text-sm text-[hsl(var(--bp-accent-text))] underline-offset-4 hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to overview
        </span>
      </Link>
    </div>
  );
}
