import { useWebcam } from "./hooks/useWebcam";
import { useDetection } from "./hooks/useDetection";

import Header from "./components/Header";
import WebcamPanel from "./components/WebcamPanel";
import StatusCard from "./components/StatusCard";
import FacePredictionCard from "./components/FacePredictionCard";
import EyePredictionCard from "./components/EyePredictionCard";
import DrowsinessScoreCard from "./components/DrowsinessScoreCard";
import PerclosCard from "./components/PerclosCard";
import SessionStatsCard from "./components/SessionStatsCard";
import RecentHistoryCard from "./components/RecentHistoryCard";
import ModelInfoCard from "./components/ModelInfoCard";
import ThresholdCard from "./components/ThresholdCard";
import ScoreTrendChart from "./components/ScoreTrendChart";
import EventLog from "./components/EventLog";
import AlertHistoryCard from "./components/AlertHistoryCard";
import InferenceTimingCard from "./components/InferenceTimingCard";

export default function App() {
  const {
    videoRef,
    canvasRef,
    isActive,
    error: cameraError,
    start,
    stop,
    captureFrame,
  } = useWebcam();

  const {
    result,
    isLoading,
    error: detectionError,
    backendConnected,
    scoreHistory,
    eventLog,
    fps,
    reset,
  } = useDetection(captureFrame, isActive);

  return (
    <div className="min-h-screen bg-[#0f1117] text-white flex flex-col">
      {/* Header */}
      <Header
        backendConnected={backendConnected}
        fps={fps}
        onReset={reset}
      />

      {/* Main content */}
      <main className="flex-1 p-4 lg:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_420px] gap-4 lg:gap-6 h-full">
          {/* ── Left Column: Webcam ──────────────────────────── */}
          <WebcamPanel
            videoRef={videoRef}
            canvasRef={canvasRef}
            isActive={isActive}
            cameraError={cameraError || detectionError}
            result={result}
            isLoading={isLoading}
            onStart={start}
            onStop={stop}
          />

          {/* ── Right Column: Analytics ──────────────────────── */}
          <div className="space-y-4 overflow-y-auto max-h-[calc(100vh-100px)] custom-scrollbar pr-1">
            <StatusCard status={result?.status} />

            <div className="grid grid-cols-2 gap-4">
              <FacePredictionCard
                prediction={result?.face_prediction}
                confidence={result?.face_confidence}
              />
              <EyePredictionCard
                prediction={result?.eye_prediction}
                confidence={result?.eye_confidence}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <DrowsinessScoreCard score={result?.drowsiness_score} />
              <PerclosCard
                perclos={result?.perclos}
                eyeClosureDuration={result?.eye_closure_duration_s}
              />
            </div>

            <ScoreTrendChart scoreHistory={scoreHistory} />

            <InferenceTimingCard
              detectionMs={result?.detection_ms}
              faceInferenceMs={result?.face_inference_ms}
              eyeInferenceMs={result?.eye_inference_ms}
              totalPipelineMs={result?.total_pipeline_ms}
            />

            <SessionStatsCard
              frameCount={result?.frame_count}
              alertCount={result?.alert_count}
              lastAlertTime={result?.last_alert_time}
              inferenceTime={result?.inference_time_ms}
              analytics={result?.session_analytics}
            />

            <AlertHistoryCard alertHistory={result?.alert_history} />

            <RecentHistoryCard history={result?.history} />

            <EventLog events={eventLog} />

            <div className="grid grid-cols-2 gap-4">
              <ModelInfoCard inferenceTime={result?.inference_time_ms} />
              <ThresholdCard />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
