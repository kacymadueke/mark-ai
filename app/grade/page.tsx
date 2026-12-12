import Link from "next/link";
import { BackLink } from "../_components/BackLink";
import { getPrimaryTeacher, listClassesForTeacher } from "@/src/lib/queries.ts";
import type { ClassRow } from "@/src/lib/db.ts";

export const dynamic = "force-dynamic";

export default function GradePage() {
  const { teacher } = getPrimaryTeacher();
  const classes = listClassesForTeacher(teacher.id);
  const byYear = new Map<string, ClassRow[]>();
  for (const c of classes) {
    const list = byYear.get(c.year) ?? [];
    list.push(c);
    byYear.set(c.year, list);
  }
  const years = [...byYear.keys()].sort();

  return (
    <div className="space-y-6">
      <BackLink href="/" label="Home" />
      <header>
        <h1 className="text-2xl font-semibold">Grade</h1>
        <p className="text-ink-500">Pick a class.</p>
      </header>

      <div className="space-y-6">
        {years.map((year) => (
          <section key={year} className="space-y-2">
            <h2 className="text-sm font-medium text-ink-500 uppercase tracking-wide">{year}</h2>
            <div className="space-y-3">
              {(byYear.get(year) ?? []).map((c) => (
                <Link
                  key={c.id}
                  href={`/grade/${c.id}`}
                  className="block card active:bg-paper-100"
                >
                  <div className="text-lg font-semibold">{c.year} {c.name}</div>
                  <div className="text-ink-500 text-sm">{c.subject}</div>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
