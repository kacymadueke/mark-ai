"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

type Field = "paper" | "guide";

export function NewAssessmentForm({ classId }: { classId: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [kind, setKind] = useState("Test");
  const [totalMarks, setTotalMarks] = useState("50");
  const [policy, setPolicy] = useState<"strict" | "lenient">("strict");
  const [paperText, setPaperText] = useState("");
  const [guideText, setGuideText] = useState("");
  const [transcribing, setTranscribing] = useState<Field | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const paperFileRef = useRef<HTMLInputElement>(null);
  const guideFileRef = useRef<HTMLInputElement>(null);

  async function transcribe(field: Field, file: File) {
    setTranscribing(field);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("photo", file);
      const res = await fetch("/api/transcribe", { method: "POST", body: fd });
      if (!res.ok) throw new Error((await res.json()).error ?? "Transcription failed");
      const data = (await res.json()) as { text: string };
      if (field === "paper") setPaperText((prev) => (prev ? prev + "\n" + data.text : data.text));
      else setGuideText((prev) => (prev ? prev + "\n" + data.text : data.text));
    } catch (err: any) {
      setError(err.message ?? "Transcription failed");
    } finally {
      setTranscribing(null);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !guideText.trim()) {
      setError("Name and marking guide are required.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          class_id: classId,
          name: name.trim(),
          kind,
          total_marks: Number(totalMarks) || 0,
          paper_text: paperText.trim() || null,
          guide_text: guideText.trim(),
          policy,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Could not create");
      const data = (await res.json()) as { id: string };
      router.push(`/grade/${classId}/${data.id}`);
    } catch (err: any) {
      setError(err.message ?? "Could not create");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <label className="block space-y-1">
        <span className="text-sm text-ink-500">Name</span>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="First term Maths test"
          className="w-full rounded-xl border border-paper-300 px-4 py-3"
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className="text-sm text-ink-500">Type</span>
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            className="w-full rounded-xl border border-paper-300 px-4 py-3 bg-white"
          >
            <option>Homework</option>
            <option>Classwork</option>
            <option>CA</option>
            <option>Test</option>
            <option>Exam</option>
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-sm text-ink-500">Total marks</span>
          <input
            type="number"
            value={totalMarks}
            onChange={(e) => setTotalMarks(e.target.value)}
            className="w-full rounded-xl border border-paper-300 px-4 py-3"
          />
        </label>
      </div>

      <div className="space-y-2">
        <span className="text-sm text-ink-500">Marking policy</span>
        <div className="flex gap-2">
          {(["strict", "lenient"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPolicy(p)}
              className={
                "flex-1 py-2.5 rounded-full border " +
                (policy === p ? "bg-accent-500 text-white border-accent-500" : "bg-white border-paper-300 text-ink-700")
              }
            >
              {p[0]!.toUpperCase() + p.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <TextWithPhoto
        label="Question paper (optional, helps maths)"
        value={paperText}
        onChange={setPaperText}
        inputRef={paperFileRef}
        busy={transcribing === "paper"}
        onPhoto={(f) => transcribe("paper", f)}
      />

      <TextWithPhoto
        label="Marking guide (required)"
        value={guideText}
        onChange={setGuideText}
        inputRef={guideFileRef}
        busy={transcribing === "guide"}
        onPhoto={(f) => transcribe("guide", f)}
      />

      {error ? <div className="text-warn-500 text-sm">{error}</div> : null}
      <button type="submit" disabled={submitting} className="btn-primary w-full">
        {submitting ? "Creating…" : "Create assessment"}
      </button>
    </form>
  );
}

function TextWithPhoto({
  label,
  value,
  onChange,
  inputRef,
  busy,
  onPhoto,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  busy: boolean;
  onPhoto: (file: File) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm text-ink-500">{label}</span>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="text-accent-500 text-sm font-medium"
        >
          {busy ? "Reading…" : "📷 Photograph"}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onPhoto(f);
            e.target.value = "";
          }}
        />
      </div>
      <textarea
        rows={6}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Paste text, or photograph."
        className="w-full rounded-xl border border-paper-300 px-4 py-3 font-mono text-sm"
      />
    </div>
  );
}
