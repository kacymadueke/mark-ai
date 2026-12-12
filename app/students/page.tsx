import { BackLink } from "../_components/BackLink";

export default function StudentsPage() {
  return (
    <div className="space-y-8">
      <BackLink href="/" label="Home" />
      <header>
        <h1 className="text-2xl font-semibold">Students</h1>
        <p className="text-ink-500">Reports, progress and next steps.</p>
      </header>
      <div className="card text-center py-14">
        <div className="text-ink-400 text-sm uppercase tracking-wide">Coming soon</div>
        <div className="mt-2 text-ink-500">Student reports arrive after the grading demo.</div>
      </div>
    </div>
  );
}
