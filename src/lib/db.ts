import Database from "better-sqlite3";
import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

export const DATA_DIR = resolve("data");
export const UPLOAD_DIR = resolve("data/uploads");
const DB_PATH = resolve("data/mark.db");

let _db: Database.Database | null = null;

function ensureDirs(): void {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(UPLOAD_DIR)) mkdirSync(UPLOAD_DIR, { recursive: true });
}

export function getDb(): Database.Database {
  if (_db) return _db;
  ensureDirs();
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  migrate(db);
  db.prepare("UPDATE scripts SET status = 'photo_added' WHERE status = 'marking'").run();
  _db = db;
  return db;
}

function migrate(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schools (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      policy TEXT NOT NULL CHECK (policy IN ('strict','lenient')),
      grading_scale TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS teachers (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL REFERENCES schools(id),
      name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS classes (
      id TEXT PRIMARY KEY,
      teacher_id TEXT NOT NULL REFERENCES teachers(id),
      year TEXT NOT NULL,
      name TEXT NOT NULL,
      subject TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS students (
      id TEXT PRIMARY KEY,
      class_id TEXT NOT NULL REFERENCES classes(id),
      name TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS assessments (
      id TEXT PRIMARY KEY,
      class_id TEXT NOT NULL REFERENCES classes(id),
      name TEXT NOT NULL,
      kind TEXT NOT NULL,
      total_marks INTEGER NOT NULL,
      paper_text TEXT,
      guide_text TEXT NOT NULL,
      policy TEXT NOT NULL CHECK (policy IN ('strict','lenient')),
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS scripts (
      id TEXT PRIMARY KEY,
      assessment_id TEXT NOT NULL REFERENCES assessments(id),
      student_id TEXT NOT NULL REFERENCES students(id),
      status TEXT NOT NULL,
      approved_at INTEGER,
      created_at INTEGER NOT NULL,
      UNIQUE (assessment_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS script_pages (
      id TEXT PRIMARY KEY,
      script_id TEXT NOT NULL REFERENCES scripts(id) ON DELETE CASCADE,
      filename TEXT NOT NULL,
      order_index INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marks (
      id TEXT PRIMARY KEY,
      script_id TEXT NOT NULL UNIQUE REFERENCES scripts(id) ON DELETE CASCADE,
      per_question_json TEXT NOT NULL,
      total REAL NOT NULL,
      max_total REAL NOT NULL,
      class_note TEXT NOT NULL,
      model TEXT NOT NULL,
      in_tokens INTEGER NOT NULL,
      out_tokens INTEGER NOT NULL,
      cost_usd REAL NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mark_audit (
      id TEXT PRIMARY KEY,
      script_id TEXT NOT NULL REFERENCES scripts(id) ON DELETE CASCADE,
      question TEXT NOT NULL,
      old_awarded REAL NOT NULL,
      new_awarded REAL NOT NULL,
      changed_by TEXT NOT NULL,
      changed_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_scripts_assessment ON scripts(assessment_id);
    CREATE INDEX IF NOT EXISTS idx_pages_script ON script_pages(script_id);
    CREATE INDEX IF NOT EXISTS idx_students_class ON students(class_id);
  `);
}

export type ScriptStatus =
  | "not_submitted"
  | "photo_added"
  | "marking"
  | "needs_review"
  | "approved";

export type SchoolRow = { id: string; name: string; policy: "strict" | "lenient"; grading_scale: string };
export type TeacherRow = { id: string; school_id: string; name: string };
export type ClassRow = { id: string; teacher_id: string; year: string; name: string; subject: string };
export type StudentRow = { id: string; class_id: string; name: string; created_at: number };
export type AssessmentRow = {
  id: string;
  class_id: string;
  name: string;
  kind: string;
  total_marks: number;
  paper_text: string | null;
  guide_text: string;
  policy: "strict" | "lenient";
  created_at: number;
};
export type ScriptRow = {
  id: string;
  assessment_id: string;
  student_id: string;
  status: ScriptStatus;
  approved_at: number | null;
  created_at: number;
};
export type PageRow = {
  id: string;
  script_id: string;
  filename: string;
  order_index: number;
  created_at: number;
};
export type MarksRow = {
  id: string;
  script_id: string;
  per_question_json: string;
  total: number;
  max_total: number;
  class_note: string;
  model: string;
  in_tokens: number;
  out_tokens: number;
  cost_usd: number;
  created_at: number;
  updated_at: number;
};

export function newId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

export function now(): number {
  return Date.now();
}
