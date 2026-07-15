import { useCallback, useRef, useEffect } from "react";

const STATUS_COLORS = {
  "AWAKE": "border-emerald-500/30",
  "TIRED": "border-amber-500/30",
  "SLEEPY": "border-orange-500/30",
  "DROWSINESS ALERT": "border-red-500/50",
  "NO FACE DETECTED": "border-gray-500/30",
};

/**
 * Draw bounding boxes on the overlay canvas.
 */
function drawBoundingBoxes(canvas, video, result) {
  const ctx = canvas.getContext("2d");
  const vw = video.videoWidth;
  const vh = video.videoHeight;

  if (!vw || !vh) return;

  // Match canvas to video intrinsic size
  canvas.width = vw;
  canvas.height = vh;
  ctx.clearRect(0, 0, vw, vh);

  // Mirror x-coordinates so boxes align with the CSS-flipped video
  // The video has scaleX(-1) but the canvas does NOT, so we flip coords manually.
  const mirrorX = (x) => vw - x;

  // Helper: draw a mirrored bounding box + label
  function drawBox({ x, y, w, h }, strokeColor, fillColor, label, labelFont, labelTextColor) {
    const mx = mirrorX(x + w); // top-left in mirrored space
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = label === "Face" ? 2 : 1.5;
    if (label !== "Face") ctx.setLineDash([4, 3]);
    else ctx.setLineDash([]);
    ctx.strokeRect(mx, y, w, h);
    ctx.setLineDash([]);

    // Label
    ctx.font = labelFont;
    const tm = ctx.measureText(label);
    const lh = label === "Face" ? 18 : 14;
    const padX = label === "Face" ? 10 : 8;
    const textOffsetY = label === "Face" ? -6 : -3;
    const textOffsetX = label === "Face" ? 5 : 4;

    ctx.fillStyle = fillColor;
    ctx.fillRect(mx, y - lh - (label === "Face" ? 2 : 0), tm.width + padX, lh);
    ctx.fillStyle = labelTextColor;
    ctx.fillText(label, mx + textOffsetX, y + textOffsetY);
  }

  // Face bounding box
  if (result.face_bbox) {
    drawBox(
      result.face_bbox,
      "#06b6d4",
      "rgba(6, 182, 212, 0.75)",
      "Face",
      "bold 12px Inter, system-ui, sans-serif",
      "#fff"
    );
  }

  // Left eye bounding box
  if (result.left_eye_bbox) {
    drawBox(
      result.left_eye_bbox,
      "#facc15",
      "rgba(250, 204, 21, 0.75)",
      "R Eye",
      "bold 10px Inter, system-ui, sans-serif",
      "#000"
    );
  }

  // Right eye bounding box
  if (result.right_eye_bbox) {
    drawBox(
      result.right_eye_bbox,
      "#facc15",
      "rgba(250, 204, 21, 0.75)",
      "L Eye",
      "bold 10px Inter, system-ui, sans-serif",
      "#000"
    );
  }
}

export default function WebcamPanel({
  videoRef,
  canvasRef,
  isActive,
  cameraError,
  result,
  isLoading,
  onStart,
  onStop,
}) {
  const overlayRef = useRef(null);
  const status = result?.status || "";
  const borderClass = STATUS_COLORS[status] || "border-white/10";

  // Draw bounding boxes whenever result updates
  useEffect(() => {
    if (!isActive || !result || !overlayRef.current || !videoRef.current) return;
    drawBoundingBoxes(overlayRef.current, videoRef.current, result);
  }, [result, isActive, videoRef]);

  // Clear overlay when camera stops
  useEffect(() => {
    if (!isActive && overlayRef.current) {
      const ctx = overlayRef.current.getContext("2d");
      ctx.clearRect(0, 0, overlayRef.current.width, overlayRef.current.height);
    }
  }, [isActive]);

  const handleSnapshot = useCallback(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);

    const link = document.createElement("a");
    link.download = `drowsiguard-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }, [canvasRef, videoRef]);

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Webcam Card */}
      <div className={`relative flex-1 rounded-2xl overflow-hidden border-2 ${borderClass} bg-[#0d0f14] transition-colors duration-500`}>
        {/* Video element */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-full object-cover"
          style={{ minHeight: "400px", transform: "scaleX(-1)" }}
        />

        {/* Bounding-box overlay canvas */}
        <canvas
          ref={overlayRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />

        {/* Hidden canvas for frame capture */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Overlay: status + score + PERCLOS */}
        {isActive && result && (
          <div className="absolute top-4 left-4 right-4 flex items-start justify-between pointer-events-none">
            <div className="flex flex-col gap-1.5">
              <div className={`px-3 py-1.5 rounded-lg text-sm font-semibold backdrop-blur-md ${
                status === "DROWSINESS ALERT"
                  ? "bg-red-500/80 text-white animate-pulse"
                  : status === "SLEEPY"
                  ? "bg-orange-500/70 text-white"
                  : status === "TIRED"
                  ? "bg-amber-500/70 text-black"
                  : status === "NO FACE DETECTED"
                  ? "bg-gray-500/70 text-white"
                  : "bg-emerald-500/70 text-white"
              }`}>
                {status}
              </div>

              {/* Alert severity badge */}
              {result.alert_severity && (
                <div className={`px-2.5 py-1 rounded-md text-xs font-bold backdrop-blur-md animate-pulse ${
                  result.alert_severity === "CRITICAL"
                    ? "bg-red-600/90 text-white"
                    : "bg-amber-500/90 text-black"
                }`}>
                  ⚠ {result.alert_severity}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-1.5 items-end">
              {result.drowsiness_score !== undefined && (
                <div className="bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-lg text-sm font-mono text-white">
                  Score: {result.drowsiness_score}
                </div>
              )}
              {result.perclos !== undefined && result.perclos > 0 && (
                <div className={`backdrop-blur-md px-2.5 py-1 rounded-lg text-xs font-mono ${
                  result.perclos > 40
                    ? "bg-red-500/60 text-white"
                    : result.perclos > 20
                    ? "bg-amber-500/50 text-white"
                    : "bg-black/50 text-gray-300"
                }`}>
                  PERCLOS: {result.perclos}%
                </div>
              )}
              {result.eye_closure_duration_s > 0 && (
                <div className="bg-red-500/50 backdrop-blur-md px-2.5 py-1 rounded-lg text-xs font-mono text-white animate-pulse">
                  Eyes closed: {result.eye_closure_duration_s}s
                </div>
              )}
            </div>
          </div>
        )}

        {/* Bottom overlay: face + eye labels */}
        {isActive && result && result.face_prediction !== "No Face" && (
          <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between pointer-events-none">
            <div className="bg-black/60 backdrop-blur-md px-3 py-2 rounded-lg">
              <div className="text-[10px] text-gray-400 uppercase tracking-wider">Face</div>
              <div className="text-sm font-medium text-white">
                {result.face_prediction}{" "}
                <span className="text-gray-400">
                  {(result.face_confidence * 100).toFixed(1)}%
                </span>
              </div>
            </div>
            <div className="bg-black/60 backdrop-blur-md px-3 py-2 rounded-lg">
              <div className="text-[10px] text-gray-400 uppercase tracking-wider">Eyes</div>
              <div className="text-sm font-medium text-white">
                {result.eye_prediction?.replace("_", " ")}{" "}
                <span className="text-gray-400">
                  {(result.eye_confidence * 100).toFixed(1)}%
                </span>
              </div>
            </div>
            {result.eye_aspect_ratio != null && (
              <div className="bg-black/60 backdrop-blur-md px-3 py-2 rounded-lg">
                <div className="text-[10px] text-gray-400 uppercase tracking-wider">EAR</div>
                <div className="text-sm font-medium font-mono text-white">
                  {result.eye_aspect_ratio.toFixed(3)}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Loading spinner */}
        {isLoading && (
          <div className="absolute top-4 right-4 pointer-events-none">
            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          </div>
        )}

        {/* Camera inactive state */}
        {!isActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0d0f14]">
            <svg className="w-16 h-16 text-gray-600 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
            <p className="text-gray-500 text-sm">Camera is off</p>
            <p className="text-gray-600 text-xs mt-1">Click "Start Camera" to begin monitoring</p>
          </div>
        )}

        {/* Error state */}
        {cameraError && (
          <div className="absolute bottom-4 left-4 right-4 bg-red-500/20 border border-red-500/30 backdrop-blur-md rounded-lg px-4 py-3">
            <p className="text-red-300 text-sm">{cameraError}</p>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex gap-3">
        {!isActive ? (
          <button
            id="btn-start-camera"
            onClick={onStart}
            className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium py-3 rounded-xl transition-all duration-200 shadow-lg shadow-emerald-600/20 cursor-pointer"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Start Camera
          </button>
        ) : (
          <>
            <button
              id="btn-stop-camera"
              onClick={onStop}
              className="flex-1 flex items-center justify-center gap-2 bg-red-600/80 hover:bg-red-500 text-white font-medium py-3 rounded-xl transition-all duration-200 cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 10a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" />
              </svg>
              Stop Camera
            </button>
            <button
              id="btn-snapshot"
              onClick={handleSnapshot}
              className="flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 text-gray-300 font-medium py-3 px-5 rounded-xl transition-all duration-200 cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Snapshot
            </button>
          </>
        )}
      </div>
    </div>
  );
}
