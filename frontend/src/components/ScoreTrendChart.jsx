import { useRef, useEffect, useState } from "react";

/**
 * Canvas-based multi-line chart — Phase 2.
 *
 * Supports: Score, PERCLOS, and Raw Score lines
 * with toggleable tabs and horizontal threshold markers.
 */

const METRICS = [
  { key: "score", label: "Score", color: null /* dynamic */ },
  { key: "perclos", label: "PERCLOS", color: "#8b5cf6" },
  { key: "rawScore", label: "Raw Score", color: "#6b7280" },
];

const THRESHOLD_LINES = [
  { value: 20, color: "rgba(16,185,129,0.3)", label: "Awake" },
  { value: 45, color: "rgba(245,158,11,0.3)", label: "Tired" },
  { value: 70, color: "rgba(249,115,22,0.3)", label: "Sleepy" },
];

function getScoreColor(score) {
  if (score <= 20) return "#10b981";
  if (score <= 45) return "#f59e0b";
  if (score <= 70) return "#f97316";
  return "#ef4444";
}

export default function ScoreTrendChart({ scoreHistory }) {
  const canvasRef = useRef(null);
  const data = scoreHistory || [];
  const [activeMetrics, setActiveMetrics] = useState(new Set(["score"]));

  const toggleMetric = (key) => {
    setActiveMetrics((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        if (next.size > 1) next.delete(key); // Keep at least one active
      } else {
        next.add(key);
      }
      return next;
    });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();

    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const W = rect.width;
    const H = rect.height;
    const pad = { top: 10, right: 10, bottom: 20, left: 30 };
    const chartW = W - pad.left - pad.right;
    const chartH = H - pad.top - pad.bottom;

    ctx.clearRect(0, 0, W, H);

    // Grid lines
    ctx.strokeStyle = "rgba(255,255,255,0.04)";
    ctx.lineWidth = 1;
    for (let y = 0; y <= 100; y += 25) {
      const py = pad.top + chartH - (y / 100) * chartH;
      ctx.beginPath();
      ctx.moveTo(pad.left, py);
      ctx.lineTo(W - pad.right, py);
      ctx.stroke();

      ctx.fillStyle = "rgba(255,255,255,0.2)";
      ctx.font = "9px monospace";
      ctx.textAlign = "right";
      ctx.fillText(y.toString(), pad.left - 5, py + 3);
    }

    // Threshold zones
    const zones = [
      { max: 20, color: "rgba(16,185,129,0.04)" },
      { max: 45, color: "rgba(245,158,11,0.04)" },
      { max: 70, color: "rgba(249,115,22,0.04)" },
      { max: 100, color: "rgba(239,68,68,0.04)" },
    ];
    let prevMax = 0;
    for (const zone of zones) {
      const y1 = pad.top + chartH - (zone.max / 100) * chartH;
      const y2 = pad.top + chartH - (prevMax / 100) * chartH;
      ctx.fillStyle = zone.color;
      ctx.fillRect(pad.left, y1, chartW, y2 - y1);
      prevMax = zone.max;
    }

    // Horizontal threshold dashed lines
    for (const tl of THRESHOLD_LINES) {
      const py = pad.top + chartH - (tl.value / 100) * chartH;
      ctx.strokeStyle = tl.color;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(pad.left, py);
      ctx.lineTo(W - pad.right, py);
      ctx.stroke();
      ctx.setLineDash([]);

      // Label on right
      ctx.fillStyle = tl.color;
      ctx.font = "8px monospace";
      ctx.textAlign = "left";
      ctx.fillText(tl.label, W - pad.right - 30, py - 3);
    }

    if (data.length < 2) {
      ctx.fillStyle = "rgba(255,255,255,0.15)";
      ctx.font = "11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Waiting for data...", W / 2, H / 2);
      return;
    }

    const getX = (i) => pad.left + (i / (data.length - 1)) * chartW;
    const getY = (val) => pad.top + chartH - (Math.min(val, 100) / 100) * chartH;

    // Draw each active metric
    const metricsToDraw = METRICS.filter((m) => activeMetrics.has(m.key));

    for (const metric of metricsToDraw) {
      const values = data.map((d) => d[metric.key] ?? 0);
      const lastVal = values[values.length - 1];

      let lineColor;
      if (metric.key === "score") {
        lineColor = getScoreColor(lastVal);

        // Gradient fill for score line only
        const gradient = ctx.createLinearGradient(0, pad.top, 0, pad.top + chartH);
        gradient.addColorStop(0, lineColor.replace(")", ",0.15)").replace("rgb", "rgba"));
        gradient.addColorStop(1, lineColor.replace(")", ",0)").replace("rgb", "rgba"));

        ctx.beginPath();
        ctx.moveTo(getX(0), pad.top + chartH);
        for (let i = 0; i < values.length; i++) {
          ctx.lineTo(getX(i), getY(values[i]));
        }
        ctx.lineTo(getX(values.length - 1), pad.top + chartH);
        ctx.closePath();

        // Use a solid transparent version of the color
        const alphaColor = `${lineColor}20`;
        ctx.fillStyle = alphaColor;
        ctx.fill();
      } else {
        lineColor = metric.color;
      }

      // Line
      ctx.beginPath();
      for (let i = 0; i < values.length; i++) {
        const x = getX(i);
        const y = getY(values[i]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = metric.key === "score" ? 2 : 1.5;
      ctx.lineJoin = "round";
      if (metric.key !== "score") {
        ctx.setLineDash([3, 3]);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Dot on last point
      const lastX = getX(values.length - 1);
      const lastY = getY(lastVal);
      ctx.beginPath();
      ctx.arc(lastX, lastY, metric.key === "score" ? 4 : 3, 0, Math.PI * 2);
      ctx.fillStyle = lineColor;
      ctx.fill();
      if (metric.key === "score") {
        ctx.beginPath();
        ctx.arc(lastX, lastY, 2, 0, Math.PI * 2);
        ctx.fillStyle = "#fff";
        ctx.fill();
      }
    }
  }, [data, activeMetrics]);

  return (
    <div className="rounded-2xl border border-white/5 bg-[#1a1d28] p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="text-[10px] uppercase tracking-widest text-gray-500 font-medium">
          Score Trend
        </div>

        {/* Metric toggles */}
        <div className="flex gap-1">
          {METRICS.map((m) => {
            const isActive = activeMetrics.has(m.key);
            const dotColor =
              m.key === "score"
                ? "bg-emerald-400"
                : m.key === "perclos"
                ? "bg-violet-400"
                : "bg-gray-400";
            return (
              <button
                key={m.key}
                onClick={() => toggleMetric(m.key)}
                className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium transition-all cursor-pointer ${
                  isActive
                    ? "bg-white/10 text-gray-200"
                    : "bg-transparent text-gray-600 hover:text-gray-400"
                }`}
              >
                <div className={`w-1.5 h-1.5 rounded-full ${dotColor} ${isActive ? "" : "opacity-30"}`} />
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      <canvas
        ref={canvasRef}
        className="w-full"
        style={{ height: "160px" }}
      />
    </div>
  );
}
