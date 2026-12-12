import { getDb, type AssessmentRow, type ClassRow, type MarksRow, type PageRow, type ScriptRow, type SchoolRow, type StudentRow, type TeacherRow } from "./db.ts";
import type { PerQuestion } from "./mark.ts";

export function getPrimaryTeacher(): { teacher: TeacherRow; school: SchoolRow } {
  const db = getDb();
  const teacher = db.prepare("SELECT * FROM teachers ORDER BY name LIMIT 1").get() as TeacherRow;
  const school = db.prepare("SELECT * FROM schools WHERE id = ?").get(teacher.school_id) as SchoolRow;
  return { teacher, school };
}

export function listClassesForTeacher(teacherId: string): ClassRow[] {
  const db = getDb();
  return db.prepare(
    "SELECT * FROM classes WHERE teacher_id = ? ORDER BY year, name",
  ).all(teacherId) as ClassRow[];
}

export function getClass(classId: string): ClassRow | undefined {
  const db = getDb();
  return db.prepare("SELECT * FROM classes WHERE id = ?").get(classId) as ClassRow | undefined;
}

export function listAssessmentsForClass(classId: string): AssessmentRow[] {
  const db = getDb();
  return db
    .prepare("SELECT * FROM assessments WHERE class_id = ? ORDER BY created_at DESC")
    .all(classId) as AssessmentRow[];
}

export function getAssessment(assessmentId: string): AssessmentRow | undefined {
  const db = getDb();
  return db.prepare("SELECT * FROM assessments WHERE id = ?").get(assessmentId) as AssessmentRow | undefined;
}

export function listStudentsForClass(classId: string): StudentRow[] {
  const db = getDb();
  return db
    .prepare("SELECT * FROM students WHERE class_id = ? ORDER BY name")
    .all(classId) as StudentRow[];
}

export function getStudent(studentId: string): StudentRow | undefined {
  const db = getDb();
  return db.prepare("SELECT * FROM students WHERE id = ?").get(studentId) as StudentRow | undefined;
}

export type StudentWithScript = {
  student: StudentRow;
  script: ScriptRow;
  pageCount: number;
  firstPage: PageRow | null;
  total: number | null;
  maxTotal: number | null;
};

export function listStudentsForAssessment(assessmentId: string): StudentWithScript[] {
  const db = getDb();
  const assessment = getAssessment(assessmentId);
  if (!assessment) return [];
  const students = listStudentsForClass(assessment.class_id);
  const result: StudentWithScript[] = [];
  const getScript = db.prepare(
    "SELECT * FROM scripts WHERE assessment_id = ? AND student_id = ?",
  );
  const getPages = db.prepare(
    "SELECT * FROM script_pages WHERE script_id = ? ORDER BY order_index ASC",
  );
  const getMarks = db.prepare("SELECT total, max_total FROM marks WHERE script_id = ?");
  for (const student of students) {
    const script = getScript.get(assessmentId, student.id) as ScriptRow | undefined;
    if (!script) continue;
    const pages = getPages.all(script.id) as PageRow[];
    const marks = getMarks.get(script.id) as { total: number; max_total: number } | undefined;
    result.push({
      student,
      script,
      pageCount: pages.length,
      firstPage: pages[0] ?? null,
      total: marks?.total ?? null,
      maxTotal: marks?.max_total ?? null,
    });
  }
  return result;
}

export function getScript(scriptId: string): ScriptRow | undefined {
  const db = getDb();
  return db.prepare("SELECT * FROM scripts WHERE id = ?").get(scriptId) as ScriptRow | undefined;
}

export function getPagesForScript(scriptId: string): PageRow[] {
  const db = getDb();
  return db
    .prepare("SELECT * FROM script_pages WHERE script_id = ? ORDER BY order_index ASC")
    .all(scriptId) as PageRow[];
}

export function getPage(pageId: string): PageRow | undefined {
  const db = getDb();
  return db.prepare("SELECT * FROM script_pages WHERE id = ?").get(pageId) as PageRow | undefined;
}

export function getMarks(scriptId: string): { row: MarksRow; perQuestion: PerQuestion[] } | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM marks WHERE script_id = ?").get(scriptId) as MarksRow | undefined;
  if (!row) return null;
  return { row, perQuestion: JSON.parse(row.per_question_json) as PerQuestion[] };
}
