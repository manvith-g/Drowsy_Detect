export default function EventLog({ events }) {
  const items = events || [];

  return (
    <div className="rounded-2xl border border-white/5 bg-[#1a1d28] p-5">
      <div className="text-[10px] uppercase tracking-widest text-gray-500 font-medium mb-3">
        Event Log
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-gray-600 italic">No events recorded</p>
      ) : (
        <div className="space-y-1.5 max-h-40 overflow-y-auto custom-scrollbar">
          {items.map((ev, i) => (
            <div
              key={i}
              className="flex items-start gap-2.5 text-xs py-1.5 px-2 rounded-lg hover:bg-white/[0.02] transition-colors"
            >
              <span
                className={`mt-1 w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                  ev.type === "alert" ? "bg-red-400" : "bg-cyan-400"
                }`}
              />
              <span className="text-gray-500 font-mono w-16 flex-shrink-0">{ev.time}</span>
              <span className={`${ev.type === "alert" ? "text-red-300" : "text-gray-400"}`}>
                {ev.message}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
