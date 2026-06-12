const STATUS_DOT = {
  "AWAKE": "bg-emerald-400",
  "TIRED": "bg-amber-400",
  "SLEEPY": "bg-orange-400",
  "DROWSINESS ALERT": "bg-red-400",
};

export default function RecentHistoryCard({ history }) {
  const items = history || [];

  return (
    <div className="rounded-2xl border border-white/5 bg-[#1a1d28] p-5">
      <div className="text-[10px] uppercase tracking-widest text-gray-500 font-medium mb-3">
        Recent Predictions
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-gray-600 italic">No predictions yet</p>
      ) : (
        <div className="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar">
          {[...items].reverse().map((item, i) => (
            <div
              key={i}
              className="flex items-center gap-2.5 text-xs py-1.5 px-2 rounded-lg hover:bg-white/[0.02] transition-colors"
            >
              <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${STATUS_DOT[item.status] || "bg-gray-500"}`} />
              <span className="text-gray-500 font-mono w-16 flex-shrink-0">{item.time}</span>
              <span className="text-gray-300 truncate">
                {item.face} / {item.eye}
              </span>
              <span className="text-gray-500 font-mono ml-auto flex-shrink-0">{item.score}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
