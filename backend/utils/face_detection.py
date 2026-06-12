"""
Face detection and eye-region extraction using MediaPipe (legacy Solutions API).

Requires: mediapipe<=0.10.21 (has mp.solutions)

Provides:
  - Face bounding box (via Face Detection)
  - Left/right eye bounding boxes (via FaceMesh landmarks)
  - Eye Aspect Ratio (EAR) for PERCLOS computation
"""

import numpy as np
# pyrefly: ignore [missing-import]
import mediapipe as mp

# ── FaceMesh landmark indices for EAR computation ────────────────
# Each eye uses 6 landmarks in the standard P1–P6 arrangement:
#   P1 (outer), P2 (upper-outer), P3 (upper-inner),
#   P4 (inner), P5 (lower-inner), P6 (lower-outer)
LEFT_EYE_IDX = [33, 160, 158, 133, 153, 144]
RIGHT_EYE_IDX = [362, 385, 387, 263, 373, 380]

# Broader set for bounding-box extraction (eye contour landmarks)
LEFT_EYE_CONTOUR = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246]
RIGHT_EYE_CONTOUR = [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398]

# Padding factor around the eye bounding box (relative to box size)
# 15-20% as per dataset analysis — tight crop with eyebrow visible
EYE_PAD_FACTOR = 0.20


def _ear(landmarks: np.ndarray, indices: list) -> float:
    """
    Compute the Eye Aspect Ratio for one eye.

    EAR = (||P2 - P6|| + ||P3 - P5||) / (2 * ||P1 - P4||)

    Higher EAR → eye is open; lower EAR → eye is closing/closed.
    """
    pts = landmarks[indices]  # shape (6, 2)
    p1, p2, p3, p4, p5, p6 = pts

    vertical_1 = np.linalg.norm(p2 - p6)
    vertical_2 = np.linalg.norm(p3 - p5)
    horizontal = np.linalg.norm(p1 - p4)

    if horizontal < 1e-6:
        return 0.0

    return (vertical_1 + vertical_2) / (2.0 * horizontal)


def _eye_bbox(landmarks: np.ndarray, contour_indices: list,
              img_w: int, img_h: int) -> dict:
    """
    Compute an expanded bounding box around eye contour landmarks.
    
    Expansion rules:
      - Width expanded by 200% (new width = 3 * landmark width)
      - Height expanded by 400% (new height = 5 * landmark height)
      - Centered around the eye midpoint
      - Enforce minimum size of 60x60 pixels
      - Clamped and shifted to stay within image boundaries
    """
    pts = landmarks[contour_indices]  # (N, 2) in normalized [0, 1]
    xs = pts[:, 0] * img_w
    ys = pts[:, 1] * img_h

    x_min, x_max = xs.min(), xs.max()
    y_min, y_max = ys.min(), ys.max()

    # Landmark tight box size
    bw = x_max - x_min
    bh = y_max - y_min

    # Midpoint of the eye
    cx = (x_min + x_max) / 2.0
    cy = (y_min + y_max) / 2.0

    # Expand: width + 200% (= 3x), height + 400% (= 5x)
    new_w = max(bw * 3.0, 60.0)
    new_h = max(bh * 5.0, 60.0)

    # Center around eye midpoint
    x_min_new = cx - new_w / 2.0
    x_max_new = cx + new_w / 2.0
    y_min_new = cy - new_h / 2.0
    y_max_new = cy + new_h / 2.0

    # Edge-aware shifting to try and preserve target size near borders
    if x_min_new < 0:
        x_max_new -= x_min_new
        x_min_new = 0.0
    if x_max_new > img_w:
        x_min_new -= (x_max_new - img_w)
        x_max_new = img_w
    x_min_new = max(0.0, x_min_new)
    x_max_new = min(float(img_w), x_max_new)

    if y_min_new < 0:
        y_max_new -= y_min_new
        y_min_new = 0.0
    if y_max_new > img_h:
        y_min_new -= (y_max_new - img_h)
        y_max_new = img_h
    y_min_new = max(0.0, y_min_new)
    y_max_new = min(float(img_h), y_max_new)

    return {
        "x": int(x_min_new),
        "y": int(y_min_new),
        "w": int(x_max_new - x_min_new),
        "h": int(y_max_new - y_min_new),
    }


class FaceDetector:
    """
    Wraps MediaPipe Face Detection + FaceMesh to provide:
      - Face bounding box
      - Eye region bounding boxes (for cropping before eye-model inference)
      - Eye Aspect Ratio (for PERCLOS tracking)
    """

    def __init__(self,
                 detection_confidence: float = 0.5,
                 mesh_confidence: float = 0.5,
                 mesh_tracking_confidence: float = 0.5):
        """
        Args:
            detection_confidence: Minimum confidence for face detection.
            mesh_confidence:      Minimum confidence for face mesh.
            mesh_tracking_confidence: Tracking confidence for face mesh.
        """
        self._face_detection = mp.solutions.face_detection.FaceDetection(
            model_selection=0,  # 0 = short-range (< 2 m), best for webcam
            min_detection_confidence=detection_confidence,
        )

        self._face_mesh = mp.solutions.face_mesh.FaceMesh(
            static_image_mode=False,
            max_num_faces=1,
            refine_landmarks=True,
            min_detection_confidence=mesh_confidence,
            min_tracking_confidence=mesh_tracking_confidence,
        )

        print("[FaceDetector] MediaPipe Face Detection + FaceMesh initialised.")

    def detect(self, image_bgr: np.ndarray) -> dict:
        """
        Run face detection and mesh extraction on a BGR image.

        Args:
            image_bgr: OpenCV BGR image (H, W, 3).

        Returns:
            dict with keys:
                face_detected (bool)
                face_bbox     (dict | None)  — {x, y, w, h} in pixels
                left_eye_bbox (dict | None)
                right_eye_bbox(dict | None)
                eye_aspect_ratio (float | None) — average EAR of both eyes
                landmarks     (np.ndarray | None) — (468, 2) normalised
        """
        h, w = image_bgr.shape[:2]
        rgb = image_bgr[:, :, ::-1]  # BGR → RGB (no copy needed for MediaPipe)

        result = {
            "face_detected": False,
            "face_bbox": None,
            "left_eye_bbox": None,
            "right_eye_bbox": None,
            "eye_aspect_ratio": None,
            "landmarks": None,
        }

        # ── Step 1: Face Detection (bounding box) ───────────────
        det_results = self._face_detection.process(rgb)
        if not det_results.detections:
            return result

        # Take the highest-confidence detection
        best = max(det_results.detections,
                   key=lambda d: d.score[0])
        bb = best.location_data.relative_bounding_box
        result["face_bbox"] = {
            "x": max(0, int(bb.xmin * w)),
            "y": max(0, int(bb.ymin * h)),
            "w": min(w, int(bb.width * w)),
            "h": min(h, int(bb.height * h)),
        }
        result["face_detected"] = True

        # ── Step 2: FaceMesh (landmarks → eyes + EAR) ───────────
        mesh_results = self._face_mesh.process(rgb)
        if not mesh_results.multi_face_landmarks:
            return result

        face_lm = mesh_results.multi_face_landmarks[0]
        # Convert to numpy array of (x, y) normalised coords
        lm = np.array([(p.x, p.y) for p in face_lm.landmark],
                       dtype=np.float32)  # (468, 2)
        result["landmarks"] = lm

        # Eye bounding boxes
        result["left_eye_bbox"] = _eye_bbox(lm, LEFT_EYE_CONTOUR, w, h)
        result["right_eye_bbox"] = _eye_bbox(lm, RIGHT_EYE_CONTOUR, w, h)

        # Eye Aspect Ratio (average of both eyes)
        ear_left = _ear(lm, LEFT_EYE_IDX)
        ear_right = _ear(lm, RIGHT_EYE_IDX)
        result["eye_aspect_ratio"] = round((ear_left + ear_right) / 2.0, 4)

        return result

    def close(self):
        """Release MediaPipe resources."""
        self._face_detection.close()
        self._face_mesh.close()
