import DuoDashboard from "./DuoDashboard";

export default function DuoPage() {
  return (
    <div className="min-w-0 space-y-6">
      <h1
        className="font-display text-3xl font-extrabold text-chalk sm:text-4xl"
        style={{ fontVariationSettings: '"wdth" 80' }}
      >
        Us
      </h1>
      <DuoDashboard />
    </div>
  );
}
