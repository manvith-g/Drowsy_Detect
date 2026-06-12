const STATUS_CONFIG = {
  "AWAKE": {
    color: "text-emerald-400",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/20",
    glow: "shadow-emerald-500/10",
    icon: "✓",
  },
  "TIRED": {
    color: "text-amber-400",
    bg: "bg-amber-500/10",
    border: "border-amber-500/20",
    glow: "shadow-amber-500/10",
    icon: "⚡",
  },
  "SLEEPY": {
    color: "text-orange-400",
    bg: "bg-orange-500/10",
    border: "border-orange-500/20",
    glow: "shadow-orange-500/10",
    icon: "⚠",
  },
  "DROWSINESS ALERT": {
    color: "text-red-400",
    bg: "bg-red-500/10",
    border: "border-red-500/20",
    glow: "shadow-red-500/20",
    icon: "🚨",
    pulse: true,
  },
  "NO FACE DETECTED": {
    color: "text-gray-400",
    bg: "bg-gray-500/10",
    border: "border-gray-500/20",
    glow: "",
    icon: "?",
  },
};

export default function StatusCard({ status }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG["NO FACE DETECTED"];

  return (
    <div className={`rounded-2xl border ${config.border} ${config.bg} p-5 shadow-lg ${config.glow} transition-all duration-500`}>
      <div className="text-[10px] uppercase tracking-widest text-gray-500 mb-3 font-medium">
        Current Status
      </div>
      <div className="flex items-center gap-3">
        <span className={`text-2xl ${config.pulse ? "animate-pulse" : ""}`}>
          {config.icon}
        </span>
        <span className={`text-2xl font-bold tracking-tight ${config.color} ${config.pulse ? "animate-pulse" : ""}`}>
          {status || "STANDBY"}
        </span>
      </div>
    </div>
  );
}
