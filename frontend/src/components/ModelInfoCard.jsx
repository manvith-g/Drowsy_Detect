export default function ModelInfoCard({ inferenceTime }) {
  return (
    <div className="rounded-2xl border border-white/5 bg-[#1a1d28] p-5">
      <div className="text-[10px] uppercase tracking-widest text-gray-500 font-medium mb-3">
        Model Info
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs text-gray-500">Face Model</span>
          <span className="text-xs text-gray-300 font-mono bg-white/5 px-2 py-0.5 rounded">
            drowsiness_resnet50
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-gray-500">Eye Model</span>
          <span className="text-xs text-gray-300 font-mono bg-white/5 px-2 py-0.5 rounded">
            eye_resnet50
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-gray-500">Framework</span>
          <span className="text-xs text-gray-300 font-mono bg-white/5 px-2 py-0.5 rounded">
            ONNX Runtime
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-gray-500">Inference</span>
          <span className={`text-xs font-mono px-2 py-0.5 rounded ${
            inferenceTime != null
              ? inferenceTime < 100
                ? "text-emerald-400 bg-emerald-500/10"
                : "text-amber-400 bg-amber-500/10"
              : "text-gray-500 bg-white/5"
          }`}>
            {inferenceTime != null ? `${inferenceTime} ms` : "—"}
          </span>
        </div>
      </div>
    </div>
  );
}
