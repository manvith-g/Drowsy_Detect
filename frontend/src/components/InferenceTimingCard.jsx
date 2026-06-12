/**
 * Inference Timing Card — shows per-stage pipeline breakdown.
 *
 * Stages: Detection (MediaPipe) → Face Model → Eye Model → Total
 */
export default function InferenceTimingCard({
  detectionMs,
  faceInferenceMs,
  eyeInferenceMs,
  totalPipelineMs,
}) {
  const stages = [
    {
      label: "Face Detection",
      value: detectionMs,
      color: "bg-cyan-500",
      textColor: "text-cyan-400",
      icon: "🔍",
    },
    {
      label: "Face Model",
      value: faceInferenceMs,
      color: "bg-violet-500",
      textColor: "text-violet-400",
      icon: "🧠",
    },
    {
      label: "Eye Model",
      value: eyeInferenceMs,
      color: "bg-amber-500",
      textColor: "text-amber-400",
      icon: "👁",
    },
  ];

  const maxMs = Math.max(
    ...[detectionMs, faceInferenceMs, eyeInferenceMs].filter((v) => v != null),
    1
  );

  const total = totalPipelineMs ?? 0;
  const isGood = total < 150;
  const isOk = total < 300;

  return (
    <div className="rounded-2xl border border-white/5 bg-[#1a1d28] p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="text-[10px] uppercase tracking-widest text-gray-500 font-medium">
          Pipeline Timing
        </div>
        <div
          className={`text-xs font-mono px-2 py-0.5 rounded ${
            total === 0
              ? "text-gray-500 bg-white/5"
              : isGood
              ? "text-emerald-400 bg-emerald-500/10"
              : isOk
              ? "text-amber-400 bg-amber-500/10"
              : "text-red-400 bg-red-500/10"
          }`}
        >
          {total > 0 ? `${total.toFixed(0)} ms` : "—"}
        </div>
      </div>

      <div className="space-y-3">
        {stages.map((stage) => {
          const val = stage.value ?? 0;
          const barWidth = val > 0 ? Math.max((val / maxMs) * 100, 4) : 0;

          return (
            <div key={stage.label}>
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs">{stage.icon}</span>
                  <span className="text-[10px] text-gray-500 uppercase tracking-wider">
                    {stage.label}
                  </span>
                </div>
                <span className={`text-xs font-mono ${stage.textColor}`}>
                  {val > 0 ? `${val.toFixed(1)} ms` : "—"}
                </span>
              </div>
              <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${stage.color} transition-all duration-500`}
                  style={{ width: `${barWidth}%`, opacity: val > 0 ? 1 : 0.2 }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Divider */}
      <div className="mt-4 pt-3 border-t border-white/5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-gray-500 uppercase tracking-wider">
            Total Pipeline
          </span>
          <span
            className={`text-sm font-bold font-mono ${
              total === 0
                ? "text-gray-600"
                : isGood
                ? "text-emerald-400"
                : isOk
                ? "text-amber-400"
                : "text-red-400"
            }`}
          >
            {total > 0 ? `${total.toFixed(0)} ms` : "—"}
          </span>
        </div>
      </div>
    </div>
  );
}
