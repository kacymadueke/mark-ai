import { notFound } from "next/navigation";
import { BackLink } from "../../../_components/BackLink";
import { getClass } from "@/src/lib/queries.ts";
import { NewAssessmentForm } from "./NewAssessmentForm";

export const dynamic = "force-dynamic";

export default async function NewAssessmentPage({ params }: { params: Promise<{ classId: string }> }) {
  const { classId } = await params;
  const cls = getClass(classId);
  if (!cls) notFound();

  return (
    <div className="space-y-6">
      <BackLink href={`/grade/${classId}`} label={`${cls.year} ${cls.name}`} />
      <header>
        <h1 className="text-2xl font-semibold">New assessment</h1>
        <p className="text-ink-500">{cls.subject}</p>
      </header>
      <NewAssessmentForm classId={classId} />
    </div>
  );
}
