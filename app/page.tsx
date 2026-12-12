import Link from "next/link";
import { getPrimaryTeacher } from "@/src/lib/queries.ts";

export const dynamic = "force-dynamic";

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function HomePage() {
  const { teacher } = getPrimaryTeacher();
  return (
    <div className="space-y-8 pt-6">
      <header className="space-y-1">
        <p className="text-ink-400 text-sm">Mark</p>
        <h1 className="text-2xl font-semibold leading-snug">
          {greeting()}, {teacher.name}.
        </h1>
        <p className="text-ink-500">What are we doing today?</p>
      </header>

      <div className="space-y-3">
        <HomeButton href="/grade" title="Grade" subtitle="Mark homework and tests" accent />
        <HomeButton href="/students" title="Students" subtitle="Reports and progress" />
        <HomeButton href="/ask" title="Ask Mark" subtitle="A question about your class" />
      </div>
    </div>
  );
}

function HomeButton({ href, title, subtitle, accent }: { href: string; title: string; subtitle: string; accent?: boolean }) {
  return (
    <Link
      href={href}
      className={
        accent
          ? "block rounded-2xl bg-accent-500 text-white p-6 shadow-lift active:bg-accent-600"
          : "block rounded-2xl bg-white border border-paper-200 p-6 shadow-soft active:bg-paper-100"
      }
    >
      <div className="text-xl font-semibold">{title}</div>
      <div className={accent ? "text-accent-50/90" : "text-ink-500"}>{subtitle}</div>
    </Link>
  );
}
