import { useState, useRef, useCallback } from "react";

/**
 * Custom hook for managing the browser webcam.
 *
 * Returns:
 *   videoRef     - ref to attach to a <video> element
 *   canvasRef    - ref to a hidden <canvas> used for frame capture
 *   isActive     - whether the camera is currently streaming
 *   error        - error message if camera fails
 *   start        - start the webcam stream
 *   stop         - stop the webcam stream
 *   captureFrame - capture current video frame as a JPEG Blob
 */
export function useWebcam() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState(null);

  const start = useCallback(async () => {
    setError(null);

    // Release any prior stream first (prevents "source busy" errors)
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    // Small delay to let the OS fully release the camera
    await new Promise((r) => setTimeout(r, 300));

    // Try increasingly relaxed constraints
    const attempts = [
      {
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: "user",
        },
      },
      { video: { facingMode: "user" } },
      { video: true },
    ];

    let stream = null;
    let lastErr = null;

    for (const constraints of attempts) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        break; // success
      } catch (err) {
        lastErr = err;
        // If permission denied or no device, don't retry with weaker constraints
        if (err.name === "NotAllowedError" || err.name === "NotFoundError") {
          break;
        }
        // Otherwise try next (handles Overconstrained, Timeout, AbortError)
      }
    }

    if (!stream) {
      const msg =
        lastErr?.name === "NotAllowedError"
          ? "Camera permission denied. Please allow camera access."
          : lastErr?.name === "NotFoundError"
          ? "No camera found on this device."
          : lastErr?.name === "NotReadableError"
          ? "Camera is in use by another application. Close it and try again."
          : `Camera error: ${lastErr?.message || "Unknown error"}. Try closing other apps using the camera.`;
      setError(msg);
      setIsActive(false);
      return;
    }

    streamRef.current = stream;

    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      try {
        await videoRef.current.play();
      } catch (playErr) {
        if (playErr.name === "AbortError" || playErr.message.includes("interrupted")) {
          console.warn("Video play request was interrupted by a new load, ignoring: ", playErr);
        } else {
          setError(`Video playback failed: ${playErr.message}`);
          setIsActive(false);
          return;
        }
      }
    }

    setIsActive(true);
  }, []);

  const stop = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsActive(false);
  }, []);

  const captureFrame = useCallback(() => {
    return new Promise((resolve, reject) => {
      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (!video || !canvas || video.readyState < 2) {
        reject(new Error("Video not ready"));
        return;
      }

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const ctx = canvas.getContext("2d");
      ctx.drawImage(video, 0, 0);

      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Frame capture failed"));
        },
        "image/jpeg",
        0.85
      );
    });
  }, []);

  return { videoRef, canvasRef, isActive, error, start, stop, captureFrame };
}
