import Link from "next/link";

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-ink-500 text-sm">
      <span aria-hidden>←</span> {label}
    </Link>
  );
}
