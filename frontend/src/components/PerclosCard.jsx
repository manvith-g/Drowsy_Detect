/**
 * PERCLOS gauge — circular SVG visualization of eye-closure percentage.
 *
 * Color thresholds:
 *   < 15%  → green  (normal)
 *   15–30% → amber  (caution)
 *   30–40% → orange (warning)
 *   > 40%  → red    (critical)
 */
export default function PerclosCard({ perclos, eyeClosureDuration }) {
  const value = perclos ?? 0;

  // Circle geometry
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const progress = (Math.min(value, 100) / 100) * circumference;
  const offset = circumference - progress;

  const getColor = (v) => {
    if (v < 15) return { stroke: "#10b981", text: "text-emerald-400", label: "Normal" };
    if (v < 30) return { stroke: "#f59e0b", text: "text-amber-400", label: "Caution" };
    if (v < 40) return { stroke: "#f97316", text: "text-orange-400", label: "Warning" };
    return { stroke: "#ef4444", text: "text-red-400", label: "Critical" };
  };

  const colorConfig = getColor(value);

  return (
    <div className="rounded-2xl border border-white/5 bg-[#1a1d28] p-5">
      <div className="text-[10px] uppercase tracking-widest text-gray-500 font-medium mb-3">
        PERCLOS — Eye Closure %
      </div>

      <div className="flex items-center gap-5">
        {/* Gauge */}
        <div className="relative w-24 h-24 flex-shrink-0">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            <circle
              cx="50" cy="50" r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.05)"
              strokeWidth="6"
            />
            <circle
              cx="50" cy="50" r={radius}
              fill="none"
              stroke={colorConfig.stroke}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              className="transition-all duration-700 ease-out"
              style={{ filter: `drop-shadow(0 0 4px ${colorConfig.stroke}40)` }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-lg font-bold font-mono ${colorConfig.text} transition-colors duration-500`}>
              {value.toFixed(0)}%
            </span>
            <span className="text-[8px] text-gray-500 uppercase tracking-wider">
              {colorConfig.label}
            </span>
          </div>
        </div>

        {/* Stats */}
        <div className="space-y-2.5 flex-1">
          <div>
            <div className="text-[10px] text-gray-500 uppercase tracking-wider">Window</div>
            <div className="text-xs text-gray-300 font-mono">60 sec rolling</div>
          </div>
          <div>
            <div className="text-[10px] text-gray-500 uppercase tracking-wider">Eye Closed</div>
            <div className={`text-xs font-mono ${
              eyeClosureDuration > 2 ? "text-red-400" : "text-gray-300"
            }`}>
              {eyeClosureDuration != null ? `${eyeClosureDuration.toFixed(1)}s` : "—"}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-gray-500 uppercase tracking-wider">Threshold</div>
            <div className="text-xs text-gray-500 font-mono">40% = Alert</div>
          </div>
        </div>
      </div>
    </div>
  );
}
