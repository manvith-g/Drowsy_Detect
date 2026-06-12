/**
 * Alert History — scrollable list of past alerts with severity badges.
 */

const SEVERITY_STYLES = {
  CRITICAL: {
    badge: "bg-red-500/20 text-red-400 border-red-500/30",
    dot: "bg-red-400",
  },
  WARNING: {
    badge: "bg-amber-500/20 text-amber-400 border-amber-500/30",
    dot: "bg-amber-400",
  },
};

export default function AlertHistoryCard({ alertHistory }) {
  const items = alertHistory || [];

  return (
    <div className="rounded-2xl border border-white/5 bg-[#1a1d28] p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="text-[10px] uppercase tracking-widest text-gray-500 font-medium">
          Alert History
        </div>
        {items.length > 0 && (
          <span className="text-[10px] text-gray-600 font-mono">
            {items.length} alert{items.length !== 1 ? "s" : ""}
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center py-6">
          <svg className="w-8 h-8 text-gray-700 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-xs text-gray-600 italic">No alerts recorded</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-52 overflow-y-auto custom-scrollbar">
          {[...items].reverse().map((alert, i) => {
            const style = SEVERITY_STYLES[alert.severity] || SEVERITY_STYLES.WARNING;
            return (
              <div
                key={i}
                className="bg-white/[0.02] rounded-lg px-3 py-2.5 border border-white/[0.03] hover:border-white/[0.06] transition-colors"
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${style.dot}`} />
                  <span className="text-xs text-gray-500 font-mono">{alert.time}</span>
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${style.badge}`}>
                    {alert.severity}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs ml-3.5">
                  <span className="text-gray-400">
                    Score: <span className="text-gray-300 font-mono">{alert.score}</span>
                  </span>
                  <span className="text-gray-400">
                    PERCLOS: <span className="text-gray-300 font-mono">{alert.perclos}%</span>
                  </span>
                  {alert.eye_closure_s > 0 && (
                    <span className="text-gray-400">
                      Closed: <span className="text-gray-300 font-mono">{alert.eye_closure_s}s</span>
                    </span>
                  )}
                </div>
                {alert.reason && (
                  <div className="text-[10px] text-gray-500 mt-1.5 ml-3.5 leading-relaxed">
                    {alert.reason}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
