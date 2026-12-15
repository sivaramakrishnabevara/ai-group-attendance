import cv2
import numpy as np
from PIL import Image
import io
from typing import List, Dict, Any, Tuple

def decode_image(image_bytes: bytes) -> np.ndarray:
    """Decodes raw image bytes into a BGR OpenCV numpy array."""
    nparr = np.frombuffer(image_bytes, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Could not decode image from provided bytes.")
    return img

def encode_image_to_jpeg(image: np.ndarray, quality: int = 90) -> bytes:
    """Encodes a BGR OpenCV image into JPEG bytes."""
    success, buffer = cv2.imencode('.jpg', image, [int(cv2.IMWRITE_JPEG_QUALITY), quality])
    if not success:
        raise ValueError("Could not encode image to JPEG.")
    return buffer.tobytes()

def resize_if_larger(image: np.ndarray, max_dim: int = 1600) -> np.ndarray:
    """Resizes image keeping aspect ratio if max(h, w) > max_dim to maintain inference speed without losing detail."""
    h, w = image.shape[:2]
    if max(h, w) > max_dim:
        scale = max_dim / float(max(h, w))
        new_w = int(w * scale)
        new_h = int(h * scale)
        return cv2.resize(image, (new_w, new_h), interpolation=cv2.INTER_AREA)
    return image

def enhance_contrast_and_lighting(image: np.ndarray) -> np.ndarray:
    """
    Applies Contrast Limited Adaptive Histogram Equalization (CLAHE) on the L-channel
    in LAB color space. Improves facial feature visibility in dim classrooms, backlit subjects,
    and harsh fluorescent lighting without distorting natural skin tones.
    """
    try:
        lab = cv2.cvtColor(image, cv2.COLOR_BGR2LAB)
        l_channel, a_channel, b_channel = cv2.split(lab)

        # CLAHE with 2.0 clip limit and 8x8 tile grid
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        l_enhanced = clahe.apply(l_channel)

        enhanced_lab = cv2.merge((l_enhanced, a_channel, b_channel))
        enhanced_bgr = cv2.cvtColor(enhanced_lab, cv2.COLOR_LAB2BGR)
        return enhanced_bgr
    except Exception:
        return image

def auto_enhance_for_recognition(image: np.ndarray) -> np.ndarray:
    """
    Checks illumination and contrast statistics. If image is underexposed (<90 mean brightness)
    or low dynamic range (<40 std dev), applies CLAHE enhancement to maximize face recognition accuracy.
    """
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    mean_val = float(np.mean(gray))
    std_val = float(np.std(gray))

    if mean_val < 95.0 or std_val < 42.0:
        return enhance_contrast_and_lighting(image)
    return image

def draw_detections_on_image(image: np.ndarray, detections: List[Dict[str, Any]]) -> np.ndarray:
    """
    Draws bounding boxes, confidence tags, and facial landmarks on an image copy for visual testing.
    """
    vis = image.copy()
    for det in detections:
        box = det.get("box", {})
        bx, by, bw, bh = box.get("x", 0), box.get("y", 0), box.get("width", 0), box.get("height", 0)
        score = det.get("score", 0.0)

        # Draw green bounding box
        cv2.rectangle(vis, (bx, by), (bx + bw, by + bh), (16, 185, 129), 2)

        # Label tag
        label = f"Face: {int(score * 100)}%"
        cv2.putText(vis, label, (bx, max(18, by - 6)), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (16, 185, 129), 2)

        # Landmarks
        landmarks = det.get("landmarks", {})
        colors = [(255, 0, 0), (0, 0, 255), (0, 255, 0), (255, 255, 0), (255, 0, 255)]
        for i, (k, pt) in enumerate(landmarks.items()):
            if isinstance(pt, (list, tuple)) and len(pt) >= 2:
                px, py = int(pt[0]), int(pt[1])
                c = colors[i % len(colors)]
                cv2.circle(vis, (px, py), 3, c, -1)

    return vis

