import { readFileSync, existsSync, unlinkSync } from "node:fs";
import { resolve } from "node:path";
import { getDb, newId, now, type ScriptStatus } from "../lib/db.ts";

const FORCE = process.argv.includes("--force");

function main(): void {
  const dbPath = resolve("data/mark.db");
  if (FORCE && existsSync(dbPath)) {
    try { unlinkSync(dbPath); } catch {}
    const wal = dbPath + "-wal";
    const shm = dbPath + "-shm";
    if (existsSync(wal)) try { unlinkSync(wal); } catch {}
    if (existsSync(shm)) try { unlinkSync(shm); } catch {}
  }

  const db = getDb();

  const existing = db.prepare("SELECT COUNT(*) AS n FROM schools").get() as { n: number };
  if (existing.n > 0 && !FORCE) {
    console.log("Database already seeded. Run `npm run seed -- --force` to reset.");
    return;
  }
  if (existing.n > 0) {
    db.exec(`
      DELETE FROM mark_audit;
      DELETE FROM marks;
      DELETE FROM script_pages;
      DELETE FROM scripts;
      DELETE FROM assessments;
      DELETE FROM students;
      DELETE FROM classes;
      DELETE FROM teachers;
      DELETE FROM schools;
    `);
  }

  const schoolId = newId("sch");
  db.prepare(
    "INSERT INTO schools (id, name, policy, grading_scale) VALUES (?, ?, ?, ?)",
  ).run(schoolId, "Greenfield College, Lagos", "strict", "WAEC_A1_F9");

  const teacherId = newId("tch");
  db.prepare(
    "INSERT INTO teachers (id, school_id, name) VALUES (?, ?, ?)",
  ).run(teacherId, schoolId, "Mr. Ajayi");

  const classDefs: { year: string; name: string; subject: string }[] = [
    { year: "SS1", name: "A", subject: "Mathematics" },
    { year: "SS1", name: "B", subject: "Mathematics" },
    { year: "SS1", name: "C", subject: "Mathematics" },
    { year: "JSS1", name: "Gold", subject: "Basic Science" },
  ];

  const studentNames: Record<string, string[]> = {
    "SS1 A": ["Chidi Okafor", "Amaka Eze", "Tunde Bello", "Funmi Adeyemi", "Kemi Oladipo", "Ifeanyi Nwosu", "Zainab Musa", "Bola Adebayo"],
    "SS1 B": ["Ngozi Uzoma", "Seyi Ogunleye", "Abdul Yusuf", "Chinaza Obi", "Timi Erekosima", "Halima Bakare", "Jide Afolabi", "Ebele Okonkwo"],
    "SS1 C": ["Emeka Nnamdi", "Tolu Akintola", "Hauwa Lawal", "Dare Ajala", "Ruka Ibrahim", "Olumide Sanni", "Chioma Nwachukwu", "Femi Bankole"],
    "JSS1 Gold": ["Ada Okoye", "Yakubu Dauda", "Ireti Olatunji", "Kelechi Amadi", "Maryam Sule", "Sade Owolabi", "Ifechi Umeh", "Dayo Fashola"],
  };

  const insertClass = db.prepare(
    "INSERT INTO classes (id, teacher_id, year, name, subject) VALUES (?, ?, ?, ?, ?)",
  );
  const insertStudent = db.prepare(
    "INSERT INTO students (id, class_id, name, created_at) VALUES (?, ?, ?, ?)",
  );

  const classIdByLabel: Record<string, string> = {};
  for (const c of classDefs) {
    const classId = newId("cls");
    insertClass.run(classId, teacherId, c.year, c.name, c.subject);
    const label = `${c.year} ${c.name}`;
    classIdByLabel[label] = classId;
    for (const name of studentNames[label] ?? []) {
      insertStudent.run(newId("stu"), classId, name, now());
    }
  }

  const mathsGuide = readFileSync(resolve("test-kit/ss1_maths_marking_guide.md"), "utf8");
  const mathsPaper = readFileSync(resolve("test-kit/ss1_maths_paper.md"), "utf8");
  const scienceGuide = readFileSync(resolve("test-kit/2_marking_guide.md"), "utf8");

  const insertAssessment = db.prepare(
    "INSERT INTO assessments (id, class_id, name, kind, total_marks, paper_text, guide_text, policy, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  const insertScript = db.prepare(
    "INSERT INTO scripts (id, assessment_id, student_id, status, created_at) VALUES (?, ?, ?, ?, ?)",
  );

  const mathsAssessmentId = newId("asm");
  insertAssessment.run(mathsAssessmentId, classIdByLabel["SS1 A"]!, "SS1 Maths Class Test", "Test", 25, mathsPaper, mathsGuide, "strict", now());

  const scienceAssessmentId = newId("asm");
  insertAssessment.run(scienceAssessmentId, classIdByLabel["JSS1 Gold"]!, "JSS1 Basic Science First Term Test", "Test", 50, null, scienceGuide, "strict", now());

  const students = db.prepare("SELECT id, class_id FROM students").all() as { id: string; class_id: string }[];
  const initial: ScriptStatus = "not_submitted";
  for (const s of students) {
    if (s.class_id === classIdByLabel["SS1 A"]) {
      insertScript.run(newId("scr"), mathsAssessmentId, s.id, initial, now());
    }
    if (s.class_id === classIdByLabel["JSS1 Gold"]) {
      insertScript.run(newId("scr"), scienceAssessmentId, s.id, initial, now());
    }
  }

  const counts = {
    schools: (db.prepare("SELECT COUNT(*) AS n FROM schools").get() as any).n,
    classes: (db.prepare("SELECT COUNT(*) AS n FROM classes").get() as any).n,
    students: (db.prepare("SELECT COUNT(*) AS n FROM students").get() as any).n,
    assessments: (db.prepare("SELECT COUNT(*) AS n FROM assessments").get() as any).n,
    scripts: (db.prepare("SELECT COUNT(*) AS n FROM scripts").get() as any).n,
  };
  console.log("Seeded:", counts);
}

main();
