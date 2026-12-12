import { notFound } from "next/navigation";
import Link from "next/link";
import { BackLink } from "../../../../../_components/BackLink";
import { getAssessment, getClass, getPagesForScript, getStudent } from "@/src/lib/queries.ts";
import { getDb, type ScriptRow } from "@/src/lib/db.ts";
import { UploadForm } from "./UploadForm";

export const dynamic = "force-dynamic";

export default async function StudentUploadPage({ params }: {
  params: Promise<{ classId: string; assessmentId: string; studentId: string }>;
}) {
  const { classId, assessmentId, studentId } = await params;
  const cls = getClass(classId);
  const assessment = getAssessment(assessmentId);
  const student = getStudent(studentId);
  if (!cls || !assessment || !student) notFound();

  const db = getDb();
  const script = db.prepare(
    "SELECT * FROM scripts WHERE assessment_id = ? AND student_id = ?",
  ).get(assessmentId, studentId) as ScriptRow | undefined;
  if (!script) notFound();
  const pages = getPagesForScript(script.id);
  const reviewHref = `/grade/${classId}/${assessmentId}/review/${script.id}`;
  const canReview = script.status === "needs_review" || script.status === "approved";

  return (
    <div className="space-y-6">
      <BackLink href={`/grade/${classId}/${assessmentId}`} label={assessment.name} />
      <header>
        <h1 className="text-2xl font-semibold">{student.name}</h1>
        <p className="text-ink-500">Add every page of the student's script.</p>
      </header>

      <UploadForm
        scriptId={script.id}
        initialPages={pages.map((p) => ({ id: p.id, orderIndex: p.order_index }))}
      />

      {canReview ? (
        <Link href={reviewHref} className="btn-secondary w-full">
          Review marks
        </Link>
      ) : null}
    </div>
  );
}
