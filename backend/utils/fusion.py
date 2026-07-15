"""
Temporal fusion engine for drowsiness detection — Phase 2.

Features:
  - Eye-closure duration tracking (consecutive closed-eye frames)
  - PERCLOS metric (% eye closure over a rolling window)
  - Temporal state machine with hysteresis (prevents state flickering)
  - Exponential moving average (EMA) score smoothing
  - Improved alert logic with severity levels and cooldowns
  - Session analytics (durations, peaks, averages)
  - Alert history log

State thresholds (with hysteresis bands):
    AWAKE          score ≤ 20   (exit: < 15 for 5 frames)
    TIRED          score 21–45  (enter: > 25 for 3 frames)
    SLEEPY         score 46–70  (enter: > 50 for 3 frames)
    DROWSINESS ALERT  score 71+ (enter: > 75 for 3 frames OR PERCLOS > 40%)
"""

import time
from collections import deque
from datetime import datetime


# ── Scoring parameters ───────────────────────────────────────────
SCORE_EYE_CLOSED_ADD = 5.0
SCORE_EYE_OPEN_SUB = 1.5
SCORE_FACE_DROWSY_ADD = 3.0
SCORE_FACE_ALERT_SUB = 1.0

SCORE_MIN = 0.0
SCORE_MAX = 100.0

# ── EMA smoothing ────────────────────────────────────────────────
EMA_ALPHA = 0.3  # 0 = no change, 1 = no smoothing

# ── PERCLOS ──────────────────────────────────────────────────────
PERCLOS_WINDOW_S = 60.0     # Rolling window in seconds
EAR_CLOSED_THRESHOLD = 0.2  # Below this → eyes considered closed

# ── State machine ────────────────────────────────────────────────
STATES = ["AWAKE", "TIRED", "SLEEPY", "DROWSINESS ALERT"]

# Transition rules: (from_state, to_state) → (threshold_fn, required_frames)
# threshold_fn receives (score, perclos) and returns bool
TRANSITIONS = {
    ("AWAKE", "TIRED"):            (lambda s, p: s > 25, 3),
    ("TIRED", "AWAKE"):            (lambda s, p: s < 15, 5),
    ("TIRED", "SLEEPY"):           (lambda s, p: s > 50, 3),
    ("SLEEPY", "TIRED"):           (lambda s, p: s < 35, 5),
    ("SLEEPY", "DROWSINESS ALERT"): (lambda s, p: s > 75 or p > 40, 3),
    ("DROWSINESS ALERT", "SLEEPY"): (lambda s, p: s < 55, 8),
}

# ── Alert logic ──────────────────────────────────────────────────
ALERT_COOLDOWN_S = 5.0
ALERT_CRITICAL_PERCLOS = 40.0
ALERT_CRITICAL_SCORE = 75.0
ALERT_WARNING_SCORE = 50.0
EYE_CLOSURE_ALERT_S = 2.0  # Alert if eyes closed for this long

# ── History sizes ────────────────────────────────────────────────
HISTORY_SIZE = 10
ALERT_HISTORY_SIZE = 50


def _derive_status_simple(score: float) -> str:
    """Fallback status derivation without state machine (for display only)."""
    if score <= 20:
        return "AWAKE"
    if score <= 45:
        return "TIRED"
    if score <= 70:
        return "SLEEPY"
    return "DROWSINESS ALERT"


class FusionEngine:
    """
    Stateful engine that fuses face + eye predictions into a single
    drowsiness score with temporal smoothing, PERCLOS, hysteresis
    state machine, and session analytics.
    """

    def __init__(self):
        self.reset()

    def reset(self):
        """Reset all temporal state to initial values."""
        # ── Core scoring ─────────────────────────────────────────
        self.raw_score: float = 0.0
        self.smoothed_score: float = 0.0
        self.frame_count: int = 0

        # ── State machine ────────────────────────────────────────
        self.state: str = "AWAKE"
        self.state_duration_frames: int = 0
        self._transition_counters: dict[str, int] = {}

        # ── Eye-closure tracking ─────────────────────────────────
        self.eye_closed: bool = False
        self.eye_close_start: float | None = None
        self.eye_closure_duration_s: float = 0.0

        # ── PERCLOS ──────────────────────────────────────────────
        self._perclos_buffer: deque = deque()  # (timestamp, is_closed)
        self.perclos: float = 0.0

        # ── Alerts ───────────────────────────────────────────────
        self.alert_count: int = 0
        self.last_alert_time: str | None = None
        self._last_alert_ts: float = 0.0
        self.alert_history: list[dict] = []

        # ── Session analytics ────────────────────────────────────
        self.session_start: float = time.time()
        self.total_drowsy_s: float = 0.0
        self._last_update_ts: float = time.time()
        self._score_sum: float = 0.0
        self.max_score: float = 0.0
        self.max_eye_closure_s: float = 0.0

        # ── Recent prediction history ────────────────────────────
        self.history: deque = deque(maxlen=HISTORY_SIZE)

    # ── Main update ──────────────────────────────────────────────

    def update(self, inference_result: dict, detection_result: dict | None = None) -> dict:
        """
        Update the drowsiness score based on new inference + detection results.

        Args:
            inference_result: dict from InferenceEngine.predict()
            detection_result: dict from FaceDetector.detect() (optional)

        Returns:
            Full response dict ready to be sent as JSON.
        """
        now = time.time()
        dt = now - self._last_update_ts
        self._last_update_ts = now
        self.frame_count += 1

        face_pred = inference_result["face_prediction"]
        face_conf = inference_result["face_confidence"]
        eye_pred = inference_result["eye_prediction"]
        eye_conf = inference_result["eye_confidence"]

        # ── 1. Raw score update ──────────────────────────────────
        # IMPORTANT: Do NOT modify score when face/eyes are not detected.
        # Only real model predictions should affect the score.
        is_no_face = face_pred in ("No Face",)
        is_no_eye = eye_pred in ("No Eye", "Eye_Not_Found")

        delta = 0.0

        if is_no_face and is_no_eye:
            # No face at all — apply gentle decay toward zero only
            delta = -0.3 if self.raw_score > 0 else 0.0
        else:
            # Eye contribution — ONLY from real model predictions
            if not is_no_eye:
                if eye_pred == "Closed_Eyes":
                    delta += SCORE_EYE_CLOSED_ADD * eye_conf
                elif eye_pred == "Open_Eyes":
                    delta -= SCORE_EYE_OPEN_SUB * eye_conf
                # else: Eye_Not_Found — no change

            # Face contribution — ONLY from real model predictions
            if not is_no_face:
                if face_pred == "Drowsy":
                    delta += SCORE_FACE_DROWSY_ADD * face_conf
                elif face_pred == "Non Drowsy":
                    delta -= SCORE_FACE_ALERT_SUB * face_conf
                # else: No Face — no change

        self.raw_score = max(SCORE_MIN, min(SCORE_MAX, self.raw_score + delta))

        # ── 2. EMA smoothing ────────────────────────────────────
        self.smoothed_score = (
            EMA_ALPHA * self.raw_score + (1 - EMA_ALPHA) * self.smoothed_score
        )

        # ── 3. Eye-closure duration tracking ────────────────────
        ear = None
        if detection_result and detection_result.get("eye_aspect_ratio") is not None:
            ear = detection_result["eye_aspect_ratio"]

        # Determine eye-closed state from EAR (preferred) or model prediction.
        # IMPORTANT: if eyes are not found, do NOT default to open or closed.
        # Preserve previous state and skip PERCLOS update.
        eyes_detected = not is_no_eye and not is_no_face

        if eyes_detected:
            is_closed = False
            if ear is not None:
                is_closed = ear < EAR_CLOSED_THRESHOLD
            else:
                is_closed = eye_pred == "Closed_Eyes" and eye_conf > 0.6

            if is_closed:
                if not self.eye_closed:
                    self.eye_close_start = now
                self.eye_closed = True
                self.eye_closure_duration_s = now - (self.eye_close_start or now)
            else:
                if self.eye_closed and self.eye_close_start:
                    duration = now - self.eye_close_start
                    self.max_eye_closure_s = max(self.max_eye_closure_s, duration)
                self.eye_closed = False
                self.eye_close_start = None
                self.eye_closure_duration_s = 0.0

            # ── 4. PERCLOS computation (only when eyes detected) ──
            self._perclos_buffer.append((now, is_closed))
        else:
            # Eyes not detected — keep previous eye state, don't update PERCLOS
            pass

        # Trim PERCLOS buffer to window regardless

        # Trim buffer to window
        cutoff = now - PERCLOS_WINDOW_S
        while self._perclos_buffer and self._perclos_buffer[0][0] < cutoff:
            self._perclos_buffer.popleft()

        if len(self._perclos_buffer) > 0:
            closed_count = sum(1 for _, c in self._perclos_buffer if c)
            self.perclos = round((closed_count / len(self._perclos_buffer)) * 100, 1)
        else:
            self.perclos = 0.0

        # ── 5. State machine with hysteresis ────────────────────
        self._update_state_machine(self.smoothed_score, self.perclos)

        # ── 6. Alert logic ──────────────────────────────────────
        alert_severity = None
        beep = False
        trigger_reason = None

        if self.state == "DROWSINESS ALERT":
            should_alert, severity, reason = self._should_alert(now)
            if should_alert:
                alert_severity = severity
                beep = True
                trigger_reason = reason
                self.alert_count += 1
                self.last_alert_time = datetime.now().strftime("%H:%M:%S")
                self._last_alert_ts = now

                self.alert_history.append({
                    "time": self.last_alert_time,
                    "severity": severity,
                    "score": round(self.smoothed_score, 1),
                    "perclos": self.perclos,
                    "eye_closure_s": round(self.eye_closure_duration_s, 1),
                    "reason": reason,
                })
                if len(self.alert_history) > ALERT_HISTORY_SIZE:
                    self.alert_history = self.alert_history[-ALERT_HISTORY_SIZE:]

        # ── 7. Session analytics ────────────────────────────────
        if self.state in ("SLEEPY", "DROWSINESS ALERT"):
            self.total_drowsy_s += dt
        self._score_sum += self.smoothed_score
        self.max_score = max(self.max_score, self.smoothed_score)
        if self.eye_closed:
            self.max_eye_closure_s = max(
                self.max_eye_closure_s, self.eye_closure_duration_s
            )

        session_duration = now - self.session_start
        avg_score = self._score_sum / self.frame_count if self.frame_count > 0 else 0

        # ── 8. History ──────────────────────────────────────────
        time_str = datetime.now().strftime("%H:%M:%S")
        self.history.append({
            "time": time_str,
            "face": face_pred,
            "eye": eye_pred,
            "score": round(self.smoothed_score, 1),
            "status": self.state,
        })

        # ── 9. Build response ───────────────────────────────────
        response = {
            # Model predictions
            "face_prediction": face_pred,
            "face_confidence": face_conf,
            "eye_prediction": eye_pred,
            "eye_confidence": eye_conf,

            # Scores
            "raw_score": round(self.raw_score, 1),
            "smoothed_score": round(self.smoothed_score, 1),
            "drowsiness_score": round(self.smoothed_score, 1),  # backward compat

            # PERCLOS and eye tracking
            "perclos": self.perclos,
            "eye_closure_duration_s": round(self.eye_closure_duration_s, 1),
            "eye_aspect_ratio": ear,

            # State machine
            "status": self.state,
            "state_machine_state": self.state,
            "state_duration_frames": self.state_duration_frames,

            # Alerts
            "beep": beep,
            "alert_severity": alert_severity,
            "alert_trigger_reason": trigger_reason,
            "alert_count": self.alert_count,
            "last_alert_time": self.last_alert_time,
            "alert_history": self.alert_history[-10:],  # Last 10 for JSON size

            # Timing (pass through from inference)
            "face_inference_ms": inference_result.get("face_inference_ms"),
            "eye_inference_ms": inference_result.get("eye_inference_ms"),
            "inference_time_ms": inference_result.get("inference_time_ms"),

            # Session analytics
            "frame_count": self.frame_count,
            "session_analytics": {
                "session_duration_s": round(session_duration, 0),
                "total_drowsy_s": round(self.total_drowsy_s, 1),
                "drowsy_pct": round(
                    (self.total_drowsy_s / session_duration * 100)
                    if session_duration > 0 else 0, 1
                ),
                "max_score": round(self.max_score, 1),
                "avg_score": round(avg_score, 1),
                "max_eye_closure_s": round(self.max_eye_closure_s, 1),
                "alert_count": self.alert_count,
            },

            # History
            "history": list(self.history),
        }

        # Add bounding boxes from detection if available
        if detection_result:
            response["face_bbox"] = detection_result.get("face_bbox")
            response["left_eye_bbox"] = detection_result.get("left_eye_bbox")
            response["right_eye_bbox"] = detection_result.get("right_eye_bbox")

        return response

    # ── State machine logic ──────────────────────────────────────

    def _update_state_machine(self, score: float, perclos: float):
        """
        Update the state machine with hysteresis.
        Transitions require the condition to hold for N consecutive frames.
        """
        self.state_duration_frames += 1

        # Find possible transitions from current state
        possible_transitions = [
            (to_state, cond_fn, required)
            for (from_s, to_state), (cond_fn, required) in TRANSITIONS.items()
            if from_s == self.state
        ]

        for to_state, cond_fn, required_frames in possible_transitions:
            key = f"{self.state}->{to_state}"

            if cond_fn(score, perclos):
                self._transition_counters[key] = (
                    self._transition_counters.get(key, 0) + 1
                )

                if self._transition_counters[key] >= required_frames:
                    self.state = to_state
                    self.state_duration_frames = 0
                    self._transition_counters.clear()
                    return
            else:
                # Reset this transition's counter
                self._transition_counters[key] = 0

    # ── Alert logic ──────────────────────────────────────────────

    def _should_alert(self, now: float) -> tuple[bool, str | None, str | None]:
        """
        Determine if an alert should fire, and its severity.

        Returns:
            (should_fire, severity, reason)
        """
        # Cooldown check
        if now - self._last_alert_ts < ALERT_COOLDOWN_S:
            return False, None, None

        reasons = []

        # Critical conditions
        is_critical = False
        if self.perclos > ALERT_CRITICAL_PERCLOS:
            is_critical = True
            reasons.append(f"PERCLOS {self.perclos}% > {ALERT_CRITICAL_PERCLOS}%")

        if self.smoothed_score > ALERT_CRITICAL_SCORE:
            is_critical = True
            reasons.append(f"Score {self.smoothed_score:.0f} > {ALERT_CRITICAL_SCORE}")

        if self.eye_closure_duration_s > EYE_CLOSURE_ALERT_S:
            is_critical = True
            reasons.append(
                f"Eyes closed {self.eye_closure_duration_s:.1f}s > {EYE_CLOSURE_ALERT_S}s"
            )

        if is_critical:
            return True, "CRITICAL", " + ".join(reasons)

        # Warning level (state is DROWSINESS ALERT but metrics borderline)
        if self.smoothed_score > ALERT_WARNING_SCORE:
            return True, "WARNING", f"Sustained drowsiness (score {self.smoothed_score:.0f})"

        return False, None, None

    # ── Utilities ────────────────────────────────────────────────

    def get_thresholds(self) -> list[dict]:
        """Return threshold info for the frontend UI."""
        return [
            {"range": "0 – 20", "status": "AWAKE", "color": "#10b981"},
            {"range": "21 – 45", "status": "TIRED", "color": "#f59e0b"},
            {"range": "46 – 70", "status": "SLEEPY", "color": "#f97316"},
            {"range": "71 – 100", "status": "DROWSINESS ALERT", "color": "#ef4444"},
        ]
