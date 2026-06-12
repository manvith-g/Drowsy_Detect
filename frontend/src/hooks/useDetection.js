import { useState, useEffect, useRef, useCallback } from "react";
import { predict, checkHealth, resetSession } from "../utils/api";
import { playAlertBeep, playWarningBeep } from "../utils/beep";

const CAPTURE_INTERVAL_MS = 500;
const SCORE_HISTORY_SIZE = 60; // ~30 seconds of data at 500ms intervals

/**
 * Custom hook that drives the detection loop — Phase 2.
 *
 * Handles:
 *   - Capture frame → send to backend → update state
 *   - Score + PERCLOS history for trend charts
 *   - Alert history tracking
 *   - Severity-based beep sounds
 *   - Session analytics passthrough
 *
 * @param {Function} captureFrame - async function returning a JPEG Blob
 * @param {boolean}  isActive     - whether the webcam is active
 */
export function useDetection(captureFrame, isActive) {
  // ── State ───────────────────────────────────────────────────
  const [result, setResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [backendConnected, setBackendConnected] = useState(false);
  const [scoreHistory, setScoreHistory] = useState([]);
  const [eventLog, setEventLog] = useState([]);
  const [fps, setFps] = useState(0);

  const intervalRef = useRef(null);
  const lastBeepRef = useRef(null);
  const frameTimesRef = useRef([]);
  const prevStatusRef = useRef(null);

  // ── Health check on mount ───────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      try {
        await checkHealth();
        if (!cancelled) setBackendConnected(true);
      } catch {
        if (!cancelled) setBackendConnected(false);
      }
    };
    check();
    const id = setInterval(check, 5000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  // ── Single prediction call ──────────────────────────────────
  const runPrediction = useCallback(async () => {
    if (!captureFrame) return;

    try {
      const blob = await captureFrame();
      setIsLoading(true);
      const data = await predict(blob);
      setIsLoading(false);
      setError(null);
      setBackendConnected(true);
      setResult(data);

      // FPS tracking
      const now = Date.now();
      frameTimesRef.current.push(now);
      if (frameTimesRef.current.length > 10) {
        frameTimesRef.current = frameTimesRef.current.slice(-10);
      }
      if (frameTimesRef.current.length >= 2) {
        const times = frameTimesRef.current;
        const elapsed = (times[times.length - 1] - times[0]) / 1000;
        setFps(Math.round((times.length - 1) / elapsed));
      }

      // Score + PERCLOS history for trend chart
      setScoreHistory((prev) => {
        const next = [
          ...prev,
          {
            time: Date.now(),
            score: data.drowsiness_score ?? 0,
            perclos: data.perclos ?? 0,
            ear: data.eye_aspect_ratio ?? null,
            rawScore: data.raw_score ?? 0,
          },
        ];
        return next.slice(-SCORE_HISTORY_SIZE);
      });

      // Event log for state changes
      if (data.status && data.status !== prevStatusRef.current) {
        setEventLog((prev) => {
          const entry = {
            time: new Date().toLocaleTimeString(),
            message: `State changed to ${data.status}`,
            type: data.status === "DROWSINESS ALERT" ? "alert" : "info",
          };
          return [entry, ...prev].slice(0, 50);
        });
        prevStatusRef.current = data.status;
      }

      // Alert events from backend
      if (data.alert_severity && data.alert_trigger_reason) {
        setEventLog((prev) => {
          const entry = {
            time: new Date().toLocaleTimeString(),
            message: `${data.alert_severity}: ${data.alert_trigger_reason}`,
            type: "alert",
          };
          return [entry, ...prev].slice(0, 50);
        });
      }

      // Severity-based beep logic
      if (data.beep) {
        const now2 = Date.now();
        if (!lastBeepRef.current || now2 - lastBeepRef.current > 2000) {
          if (data.alert_severity === "CRITICAL") {
            playAlertBeep();
          } else {
            playWarningBeep();
          }
          lastBeepRef.current = now2;
        }
      }
    } catch (err) {
      setIsLoading(false);
      setError(err.message || "Prediction failed");
      setBackendConnected(false);
    }
  }, [captureFrame]);

  // ── Periodic capture loop (adaptive recursive timeout) ──────
  useEffect(() => {
    if (!isActive || !backendConnected) return;

    let timeoutId = null;
    let isStopped = false;

    const runLoop = async () => {
      if (isStopped) return;
      await runPrediction();
      // Schedule the next request 100ms after the current one finishes.
      // This adaptive loop prevents overlapping requests and server queue build-up.
      timeoutId = setTimeout(runLoop, 100);
    };

    runLoop();

    return () => {
      isStopped = true;
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
    };
  }, [isActive, backendConnected, runPrediction]);

  // ── Reset handler ───────────────────────────────────────────
  const reset = useCallback(async () => {
    try {
      await resetSession();
      setResult(null);
      setScoreHistory([]);
      setEventLog([]);
      frameTimesRef.current = [];
      prevStatusRef.current = null;
      setFps(0);
    } catch (err) {
      setError("Failed to reset session");
    }
  }, []);

  return {
    result,
    isLoading,
    error,
    backendConnected,
    scoreHistory,
    eventLog,
    fps,
    reset,
  };
}
