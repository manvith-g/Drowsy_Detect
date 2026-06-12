const THRESHOLDS = [
  { range: "0 – 20", status: "AWAKE", color: "bg-emerald-500", textColor: "text-emerald-400" },
  { range: "21 – 45", status: "TIRED", color: "bg-amber-500", textColor: "text-amber-400" },
  { range: "46 – 70", status: "SLEEPY", color: "bg-orange-500", textColor: "text-orange-400" },
  { range: "71 – 100", status: "DROWSINESS ALERT", color: "bg-red-500", textColor: "text-red-400" },
];

export default function ThresholdCard() {
  return (
    <div className="rounded-2xl border border-white/5 bg-[#1a1d28] p-5">
      <div className="text-[10px] uppercase tracking-widest text-gray-500 font-medium mb-3">
        Alert Thresholds
      </div>

      <div className="space-y-2.5">
        {THRESHOLDS.map((t) => (
          <div key={t.status} className="flex items-center gap-3">
            <div className={`w-2.5 h-2.5 rounded-full ${t.color} flex-shrink-0`} />
            <span className="text-xs text-gray-500 font-mono w-16">{t.range}</span>
            <span className={`text-xs font-medium ${t.textColor}`}>{t.status}</span>
          </div>
        ))}
      </div>

      {/* Visual threshold bar */}
      <div className="mt-4 h-2 rounded-full overflow-hidden flex">
        <div className="bg-emerald-500 flex-[20]" />
        <div className="bg-amber-500 flex-[25]" />
        <div className="bg-orange-500 flex-[25]" />
        <div className="bg-red-500 flex-[30]" />
      </div>
    </div>
  );
}
