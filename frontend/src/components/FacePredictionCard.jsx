export default function FacePredictionCard({ prediction, confidence }) {
  const isDrowsy = prediction === "Drowsy";
  const pct = confidence != null ? (confidence * 100).toFixed(1) : "—";

  return (
    <div className="rounded-2xl border border-white/5 bg-[#1a1d28] p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="text-[10px] uppercase tracking-widest text-gray-500 font-medium">
          Face Prediction
        </div>
        <svg className="w-4 h-4 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.182 15.182a4.5 4.5 0 01-6.364 0M21 12a9 9 0 11-18 0 9 9 0 0118 0zM9.75 9.75c0 .414-.168.75-.375.75S9 10.164 9 9.75 9.168 9 9.375 9s.375.336.375.75zm-.375 0h.008v.015h-.008V9.75zm5.625 0c0 .414-.168.75-.375.75s-.375-.336-.375-.75.168-.75.375-.75.375.336.375.75zm-.375 0h.008v.015h-.008V9.75z" />
        </svg>
      </div>

      <div className={`text-lg font-semibold mb-2 ${isDrowsy ? "text-red-400" : "text-emerald-400"}`}>
        {prediction || "—"}
      </div>

      {/* Confidence bar */}
      <div className="flex items-center gap-3">
        <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${isDrowsy ? "bg-red-500" : "bg-emerald-500"}`}
            style={{ width: confidence != null ? `${confidence * 100}%` : "0%" }}
          />
        </div>
        <span className="text-xs text-gray-400 font-mono w-14 text-right">{pct}%</span>
      </div>
    </div>
  );
}
