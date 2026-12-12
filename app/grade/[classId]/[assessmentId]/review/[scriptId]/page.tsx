import { notFound } from "next/navigation";
import { BackLink } from "../../../../../_components/BackLink";
import { getAssessment, getClass, getMarks, getPagesForScript, getScript, getStudent } from "@/src/lib/queries.ts";
import { ReviewView } from "./ReviewView";

export const dynamic = "force-dynamic";

export default async function ReviewPage({ params }: { params: Promise<{ classId: string; assessmentId: string; scriptId: string }> }) {
  const { classId, assessmentId, scriptId } = await params;
  const cls = getClass(classId);
  const assessment = getAssessment(assessmentId);
  const script = getScript(scriptId);
  if (!cls || !assessment || !script) notFound();
  const student = getStudent(script.student_id);
  if (!student) notFound();
  const bundle = getMarks(scriptId);
  if (!bundle) notFound();
  const pages = getPagesForScript(scriptId);

  return (
    <div className="space-y-6">
      <BackLink href={`/grade/${classId}/${assessmentId}`} label={assessment.name} />
      <ReviewView
        classId={classId}
        assessmentId={assessmentId}
        scriptId={scriptId}
        studentName={student.name}
        isApproved={script.status === "approved"}
        pageIds={pages.map((p) => p.id)}
        initial={{
          perQuestion: bundle.perQuestion,
          total: bundle.row.total,
          maxTotal: bundle.row.max_total,
          classNote: bundle.row.class_note,
        }}
      />
    </div>
  );
}
