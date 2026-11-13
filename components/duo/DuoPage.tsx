import DuoDashboard from "./DuoDashboard";

export default function DuoPage() {
  return (
    <div className="animate-fade-up min-w-0 space-y-6">
      <header className="min-w-0">
        <p className="eyebrow">Samu + Sansu</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight sm:text-4xl">
          <span className="text-gradient">US</span> vs{" "}
          <span className="text-white">THE WORLD</span>
        </h1>
        <p className="mt-1.5 max-w-xl text-sm text-muted">
          One team. One score. Zero rivalry. Everything you both do lands on the
          same bar.
        </p>
      </header>

      <DuoDashboard />
    </div>
  );
}
