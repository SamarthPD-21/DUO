import DuoDashboard from "./DuoDashboard";

export default function DuoPage() {
  return (
    <div className="min-w-0 space-y-10">
      <header className="min-w-0">
        <h1
          className="font-display text-4xl font-extrabold text-chalk sm:text-5xl"
          style={{ fontVariationSettings: '"wdth" 80' }}
        >
          Us against the world
        </h1>
        <p className="mt-2 max-w-xl text-sm text-muted">
          One wall, built from both sides. Every brick either of you lays lands on the same score.
        </p>
      </header>

      <DuoDashboard />
    </div>
  );
}
