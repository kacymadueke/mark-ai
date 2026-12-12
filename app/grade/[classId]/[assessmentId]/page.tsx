import { notFound } from "next/navigation";
import { BackLink } from "../../../_components/BackLink";
import { getAssessment, getClass, listStudentsForAssessment } from "@/src/lib/queries.ts";
import { StudentList } from "./StudentList";

export const dynamic = "force-dynamic";

export default async function AssessmentPage({ params }: { params: Promise<{ classId: string; assessmentId: string }> }) {
  const { classId, assessmentId } = await params;
  const cls = getClass(classId);
  const assessment = getAssessment(assessmentId);
  if (!cls || !assessment) notFound();
  const rows = listStudentsForAssessment(assessmentId);
  const initial = rows.map((r) => ({
    scriptId: r.script.id,
    studentId: r.student.id,
    studentName: r.student.name,
    status: r.script.status,
    pageCount: r.pageCount,
    firstPageId: r.firstPage?.id ?? null,
    total: r.total,
    maxTotal: r.maxTotal,
  }));

  return (
    <div className="space-y-6">
      <BackLink href={`/grade/${classId}`} label={`${cls.year} ${cls.name}`} />
      <header>
        <h1 className="text-2xl font-semibold">{assessment.name}</h1>
        <p className="text-ink-500">{assessment.kind} · {assessment.total_marks} marks · {assessment.policy}</p>
      </header>
      <StudentList
        classId={classId}
        assessmentId={assessmentId}
        initial={initial}
      />
    </div>
  );
}
