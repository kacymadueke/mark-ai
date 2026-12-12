import { BackLink } from "../_components/BackLink";

export default function AskPage() {
  return (
    <div className="space-y-8">
      <BackLink href="/" label="Home" />
      <header>
        <h1 className="text-2xl font-semibold">Ask Mark</h1>
        <p className="text-ink-500">A question about your class.</p>
      </header>
      <div className="card text-center py-14">
        <div className="text-ink-400 text-sm uppercase tracking-wide">Coming soon</div>
        <div className="mt-2 text-ink-500">You will be able to ask Mark anything about your students.</div>
      </div>
    </div>
  );
}
