import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "../../_components/BackLink";
import { getClass, listAssessmentsForClass } from "@/src/lib/queries.ts";

export const dynamic = "force-dynamic";

export default async function ClassPage({ params }: { params: Promise<{ classId: string }> }) {
  const { classId } = await params;
  const cls = getClass(classId);
  if (!cls) notFound();
  const assessments = listAssessmentsForClass(classId);

  return (
    <div className="space-y-6">
      <BackLink href="/grade" label="Classes" />
      <header>
        <h1 className="text-2xl font-semibold">{cls.year} {cls.name}</h1>
        <p className="text-ink-500">{cls.subject} · Pick an assessment to grade.</p>
      </header>

      <div className="space-y-3">
        {assessments.map((a) => (
          <Link
            key={a.id}
            href={`/grade/${classId}/${a.id}`}
            className="block card active:bg-paper-100"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-lg font-semibold">{a.name}</div>
                <div className="text-ink-500 text-sm">{a.kind} · {a.total_marks} marks · {a.policy}</div>
              </div>
              <span aria-hidden className="text-ink-300">›</span>
            </div>
          </Link>
        ))}
        <Link
          href={`/grade/${classId}/new`}
          className="block card border-dashed active:bg-paper-100"
        >
          <div className="text-lg font-semibold">+ New assessment</div>
          <div className="text-ink-500 text-sm">Add a question paper and marking guide.</div>
        </Link>
      </div>
    </div>
  );
}
