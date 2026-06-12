"""
Image preprocessing for ONNX model inference.

Two-stage pipeline:
  1. decode_image(file_bytes)  → raw BGR np.ndarray
  2. prepare_tensor(image_bgr) → model-ready (1, 3, 224, 224) float32

Also provides crop_region() for extracting face/eye sub-images.
"""

import cv2
import numpy as np


def decode_image(file_bytes: bytes) -> np.ndarray:
    """
    Decode raw image bytes (JPEG/PNG) into an OpenCV BGR array.

    Args:
        file_bytes: Raw bytes of the image.

    Returns:
        np.ndarray of shape (H, W, 3) in BGR uint8.

    Raises:
        ValueError: If the image cannot be decoded.
    """
    img_array = np.frombuffer(file_bytes, dtype=np.uint8)
    img = cv2.imdecode(img_array, cv2.IMREAD_COLOR)

    if img is None:
        raise ValueError("Could not decode the uploaded image.")

    return img


def crop_region(image_bgr: np.ndarray, bbox: dict) -> np.ndarray:
    """
    Crop a rectangular region from an image using a bounding-box dict.

    Args:
        image_bgr: Full BGR image (H, W, 3).
        bbox:      Dict with keys {x, y, w, h} in pixel coordinates.

    Returns:
        Cropped BGR image. Returns the full image if the crop is invalid.
    """
    h, w = image_bgr.shape[:2]
    x = max(0, bbox["x"])
    y = max(0, bbox["y"])
    x2 = min(w, x + bbox["w"])
    y2 = min(h, y + bbox["h"])

    # Guard against degenerate crops
    if x2 - x < 10 or y2 - y < 10:
        return image_bgr

    return image_bgr[y:y2, x:x2].copy()


def prepare_tensor(image_bgr: np.ndarray, size: tuple[int, int] = (224, 224)) -> np.ndarray:
    """
    Resize and convert a BGR image into a model-ready tensor.

    Pipeline: resize → float32 → HWC→CHW → add batch dim.

    Args:
        image_bgr: BGR image of any size.
        size:      Target (width, height) for the model.

    Returns:
        np.ndarray of shape (1, 3, H, W) in float32.
    """
    img = cv2.resize(image_bgr, size)
    img = img.astype(np.float32)
    img = np.transpose(img, (2, 0, 1))   # HWC → CHW
    img = np.expand_dims(img, axis=0)     # (1, 3, H, W)
    return img


# ── Backward compatibility ──────────────────────────────────────
def preprocess_image(file_bytes: bytes) -> np.ndarray:
    """
    Legacy one-step preprocessing: decode + prepare.
    Kept for backward compatibility.
    """
    img = decode_image(file_bytes)
    return prepare_tensor(img)
