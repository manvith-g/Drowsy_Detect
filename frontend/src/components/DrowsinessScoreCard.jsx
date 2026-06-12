/**
 * Circular SVG gauge for the drowsiness score (0–100).
 */
export default function DrowsinessScoreCard({ score }) {
  const safeScore = score ?? 0;

  // Circle geometry
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const progress = (safeScore / 100) * circumference;
  const offset = circumference - progress;

  // Color based on score
  const getColor = (s) => {
    if (s <= 20) return { stroke: "#10b981", text: "text-emerald-400", label: "Normal" };
    if (s <= 45) return { stroke: "#f59e0b", text: "text-amber-400", label: "Caution" };
    if (s <= 70) return { stroke: "#f97316", text: "text-orange-400", label: "Warning" };
    return { stroke: "#ef4444", text: "text-red-400", label: "Critical" };
  };

  const colorConfig = getColor(safeScore);

  return (
    <div className="rounded-2xl border border-white/5 bg-[#1a1d28] p-5">
      <div className="text-[10px] uppercase tracking-widest text-gray-500 font-medium mb-4">
        Drowsiness Score
      </div>

      <div className="flex items-center justify-center">
        <div className="relative w-36 h-36">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 128 128">
            {/* Background ring */}
            <circle
              cx="64" cy="64" r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.05)"
              strokeWidth="8"
            />
            {/* Progress ring */}
            <circle
              cx="64" cy="64" r={radius}
              fill="none"
              stroke={colorConfig.stroke}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              className="transition-all duration-700 ease-out"
              style={{
                filter: `drop-shadow(0 0 6px ${colorConfig.stroke}40)`,
              }}
            />
          </svg>

          {/* Center text */}
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-3xl font-bold font-mono ${colorConfig.text} transition-colors duration-500`}>
              {safeScore.toFixed(0)}
            </span>
            <span className="text-[10px] text-gray-500 uppercase tracking-wider mt-0.5">
              {colorConfig.label}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
