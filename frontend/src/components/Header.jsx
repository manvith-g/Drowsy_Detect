export default function Header({ backendConnected, fps, onReset }) {
  return (
    <header className="flex items-center justify-between px-6 py-4 border-b border-white/5 bg-[#0d0f14]">
      <div className="flex items-center gap-4">
        {/* Logo / Title */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">DrowsiGuard</h1>
            <p className="text-xs text-gray-500">Real-Time Drowsiness Monitoring System</p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-5">
        {/* FPS */}
        {fps > 0 && (
          <div className="text-xs text-gray-400 font-mono bg-white/5 px-3 py-1.5 rounded-lg">
            {fps} FPS
          </div>
        )}

        {/* Connection Status */}
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${backendConnected ? "bg-emerald-400 shadow-sm shadow-emerald-400/50" : "bg-red-400 shadow-sm shadow-red-400/50"} animate-pulse`} />
          <span className={`text-xs font-medium ${backendConnected ? "text-emerald-400" : "text-red-400"}`}>
            {backendConnected ? "Backend Connected" : "Disconnected"}
          </span>
        </div>

        {/* Reset Button */}
        <button
          onClick={onReset}
          className="text-xs font-medium text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 px-4 py-2 rounded-lg transition-all duration-200 cursor-pointer"
        >
          Reset Session
        </button>
      </div>
    </header>
  );
}
