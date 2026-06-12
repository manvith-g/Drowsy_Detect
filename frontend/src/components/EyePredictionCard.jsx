export default function EyePredictionCard({ prediction, confidence }) {
  const isClosed = prediction === "Closed_Eyes";
  const pct = confidence != null ? (confidence * 100).toFixed(1) : "—";

  return (
    <div className="rounded-2xl border border-white/5 bg-[#1a1d28] p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="text-[10px] uppercase tracking-widest text-gray-500 font-medium">
          Eye Prediction
        </div>
        <svg className="w-4 h-4 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      </div>

      <div className={`text-lg font-semibold mb-2 ${isClosed ? "text-red-400" : "text-emerald-400"}`}>
        {prediction ? prediction.replace("_", " ") : "—"}
      </div>

      {/* Confidence bar */}
      <div className="flex items-center gap-3">
        <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${isClosed ? "bg-red-500" : "bg-emerald-500"}`}
            style={{ width: confidence != null ? `${confidence * 100}%` : "0%" }}
          />
        </div>
        <span className="text-xs text-gray-400 font-mono w-14 text-right">{pct}%</span>
      </div>
    </div>
  );
}
