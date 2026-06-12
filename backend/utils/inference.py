"""
ONNX Runtime inference engine for face drowsiness and eye state models.
Models are loaded once at startup and reused for every request.

Supports separate tensors for face and eye models, with per-model timing.
"""

import time
import numpy as np
# pyrefly: ignore [missing-import]
import onnxruntime as ort


# Class labels for each model (index → label)
FACE_CLASSES = ["Drowsy", "Non Drowsy"]
EYE_CLASSES = ["Closed_Eyes", "Open_Eyes"]


def _softmax(logits: np.ndarray) -> np.ndarray:
    """Numerically stable softmax over the last axis."""
    shifted = logits - np.max(logits, axis=-1, keepdims=True)
    exp_vals = np.exp(shifted)
    return exp_vals / np.sum(exp_vals, axis=-1, keepdims=True)


class InferenceEngine:
    """
    Wraps two ONNX Runtime sessions (face + eye) and provides
    a unified predict interface.
    """

    def __init__(self, face_model_path: str, eye_model_path: str):
        """
        Load both ONNX models into memory.

        Args:
            face_model_path: Path to drowsiness_resnet50.onnx
            eye_model_path:  Path to eye_resnet50.onnx
        """
        # Configure optimized session options for CPU inference speed
        opts = ort.SessionOptions()
        opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        opts.execution_mode = ort.ExecutionMode.ORT_SEQUENTIAL
        opts.intra_op_num_threads = 2
        opts.inter_op_num_threads = 2

        print(f"[InferenceEngine] Loading face model: {face_model_path}")
        self.face_session = ort.InferenceSession(
            face_model_path,
            sess_options=opts,
            providers=["CPUExecutionProvider"],
        )

        print(f"[InferenceEngine] Loading eye model: {eye_model_path}")
        self.eye_session = ort.InferenceSession(
            eye_model_path,
            sess_options=opts,
            providers=["CPUExecutionProvider"],
        )

        # Verify input names match expectations
        face_input_name = self.face_session.get_inputs()[0].name
        eye_input_name = self.eye_session.get_inputs()[0].name
        print(f"[InferenceEngine] Face input name: {face_input_name}")
        print(f"[InferenceEngine] Eye input name:  {eye_input_name}")

        self.face_input_name = face_input_name  # expected: "data"
        self.eye_input_name = eye_input_name      # expected: "input_1"

    def predict_face(self, preprocessed: np.ndarray) -> tuple[str, float]:
        """
        Run face drowsiness model.

        Returns:
            (class_name, confidence) e.g. ("Drowsy", 0.88)
        """
        outputs = self.face_session.run(
            None,
            {self.face_input_name: preprocessed},
        )
        logits = outputs[0][0]  # shape: (num_classes,)
        probs = _softmax(logits)
        idx = int(np.argmax(probs))
        return FACE_CLASSES[idx], float(probs[idx])

    def predict_eye(self, preprocessed: np.ndarray) -> tuple[str, float]:
        """
        Run eye state model.

        Returns:
            (class_name, confidence) e.g. ("Closed_Eyes", 0.97)
        """
        outputs = self.eye_session.run(
            None,
            {self.eye_input_name: preprocessed},
        )
        logits = outputs[0][0]
        probs = _softmax(logits)
        idx = int(np.argmax(probs))
        return EYE_CLASSES[idx], float(probs[idx])

    def predict(self, face_tensor: np.ndarray, eye_tensor: np.ndarray) -> dict:
        """
        Run both models with separate tensors and return combined results
        with per-model timing.

        Args:
            face_tensor: Preprocessed tensor for the face model (1,3,224,224).
            eye_tensor:  Preprocessed tensor for the eye model (1,3,224,224).

        Returns:
            dict with face_prediction, face_confidence,
            eye_prediction, eye_confidence, and per-model timing.
        """
        # ── Face model ──────────────────────────────────────────
        t0 = time.perf_counter()
        face_class, face_conf = self.predict_face(face_tensor)
        face_ms = (time.perf_counter() - t0) * 1000

        # ── Eye model ───────────────────────────────────────────
        t1 = time.perf_counter()
        eye_class, eye_conf = self.predict_eye(eye_tensor)
        eye_ms = (time.perf_counter() - t1) * 1000

        total_ms = face_ms + eye_ms

        return {
            "face_prediction": face_class,
            "face_confidence": round(face_conf, 4),
            "eye_prediction": eye_class,
            "eye_confidence": round(eye_conf, 4),
            "face_inference_ms": round(face_ms, 1),
            "eye_inference_ms": round(eye_ms, 1),
            "inference_time_ms": round(total_ms, 1),
        }

    def predict_eyes_averaged(self, left_tensor: np.ndarray,
                               right_tensor: np.ndarray) -> tuple[str, float, float]:
        """
        Run the eye model on left and right eye crops separately,
        then average the probabilities.

        Returns:
            (class_name, confidence, inference_ms)
        """
        t0 = time.perf_counter()

        # Left eye
        out_l = self.eye_session.run(None, {self.eye_input_name: left_tensor})
        probs_l = _softmax(out_l[0][0])

        # Right eye
        out_r = self.eye_session.run(None, {self.eye_input_name: right_tensor})
        probs_r = _softmax(out_r[0][0])

        # Average probabilities
        avg_probs = (probs_l + probs_r) / 2.0
        idx = int(np.argmax(avg_probs))

        elapsed_ms = (time.perf_counter() - t0) * 1000

        return EYE_CLASSES[idx], float(avg_probs[idx]), round(elapsed_ms, 1)
