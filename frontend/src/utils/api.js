/**
 * API utility functions for communicating with the Flask backend.
 */

const API_BASE = "http://localhost:5000";

/**
 * Check if the backend is alive and models are loaded.
 */
export async function checkHealth() {
  const res = await fetch(`${API_BASE}/health`, {
    method: "GET",
    signal: AbortSignal.timeout(3000),
  });
  if (!res.ok) throw new Error(`Health check failed: ${res.status}`);
  return res.json();
}

/**
 * Send a captured webcam frame to the backend for inference.
 * @param {Blob} imageBlob - JPEG blob from the canvas capture.
 * @returns {Promise<Object>} Prediction result JSON.
 */
export async function predict(imageBlob) {
  const formData = new FormData();
  formData.append("image", imageBlob, "frame.jpg");

  const res = await fetch(`${API_BASE}/predict`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) throw new Error(`Prediction failed: ${res.status}`);
  return res.json();
}

/**
 * Reset the backend session state (score, counters, history).
 */
export async function resetSession() {
  const res = await fetch(`${API_BASE}/reset`, {
    method: "POST",
  });
  if (!res.ok) throw new Error(`Reset failed: ${res.status}`);
  return res.json();
}
