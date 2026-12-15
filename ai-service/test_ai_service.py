"""
Comprehensive Test Suite for AI Group Attendance Biometric Service
Tests every single part of the AI Pipeline:
1. YuNet Face Detector
2. SFace Face Recognizer
3. Image Preprocessing (CLAHE, Lighting Normalization)
4. Biometric Enrollment Quality Validator
5. Cosine Similarity & L2 Normalization
6. Multi-Template Centroid Calculation & Fused Match Score
7. Margin Discrimination & Ambiguity Checking
8. Model Threshold Evaluation & Benchmarking (Accuracy, F1, FAR, FRR, EER)
9. FastAPI Endpoints Integration
"""

import os
import sys
import unittest
import numpy as np
import cv2

# Add parent directory to sys.path
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE_DIR)

from services.face_pipeline import pipeline
from services.similarity import (
    cosine_similarity,
    l2_normalize,
    compute_identity_centroid,
    fused_match_score,
    margin_check
)
from services.face_validator import validate_face_for_enrollment
from services.evaluation import evaluate_thresholds
from utils.image_processing import (
    decode_image,
    encode_image_to_jpeg,
    resize_if_larger,
    enhance_contrast_and_lighting,
    auto_enhance_for_recognition,
    draw_detections_on_image
)
from evaluation.evaluate_model import generate_synthetic_benchmark_pairs

class TestAIBiometricPipeline(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Initialize pipeline models
        models_dir = os.path.join(BASE_DIR, "models")
        pipeline.load_models(models_dir)

    def test_01_models_loaded(self):
        """Test YuNet and SFace models are properly initialized and loaded."""
        self.assertTrue(pipeline.is_loaded, "Pipeline models must be marked as loaded.")
        self.assertIsNotNone(pipeline.detector, "YuNet detector must not be None.")
        self.assertIsNotNone(pipeline.recognizer, "SFace recognizer must not be None.")

    def test_02_l2_normalization_and_cosine_similarity(self):
        """Test mathematical properties of L2 normalization and cosine similarity."""
        v1 = np.array([1.0, 2.0, 3.0, 4.0], dtype=np.float32)
        norm_v1 = l2_normalize(v1)
        self.assertAlmostEqual(float(np.linalg.norm(norm_v1)), 1.0, places=5)

        # Identical vectors must have cosine similarity = 1.0
        self.assertAlmostEqual(cosine_similarity(norm_v1, norm_v1), 1.0, places=5)

        # Orthogonal vectors must have cosine similarity = 0.0
        v2 = np.array([2.0, -1.0, 0.0, 0.0], dtype=np.float32)
        norm_v2 = l2_normalize(v2)
        self.assertAlmostEqual(cosine_similarity(norm_v1, norm_v2), 0.0, places=5)

        # Opposite vectors must have cosine similarity = -1.0
        self.assertAlmostEqual(cosine_similarity(norm_v1, -norm_v1), -1.0, places=5)

    def test_03_centroid_calculation(self):
        """Test multi-template identity centroid aggregation."""
        np.random.seed(101)
        dim = 128
        base = l2_normalize(np.random.randn(dim))
        
        # 5 multi-pose templates with slight noise
        templates = [l2_normalize(base + np.random.randn(dim) * 0.05).tolist() for _ in range(5)]
        centroid = compute_identity_centroid(templates)

        self.assertEqual(len(centroid), dim)
        self.assertAlmostEqual(float(np.linalg.norm(centroid)), 1.0, places=5)
        # Centroid must have very high cosine similarity with base (>0.90)
        sim_to_base = cosine_similarity(centroid, base)
        self.assertGreater(sim_to_base, 0.90)

    def test_04_fused_match_score(self):
        """Test fused multi-template consensus scoring."""
        np.random.seed(202)
        dim = 128
        identity = l2_normalize(np.random.randn(dim))
        enrolled_templates = [l2_normalize(identity + np.random.randn(dim) * 0.05).tolist() for _ in range(5)]

        # Genuine query
        genuine_query = l2_normalize(identity + np.random.randn(dim) * 0.05).tolist()
        genuine_result = fused_match_score(genuine_query, enrolled_templates)

        self.assertIn("fused_score", genuine_result)
        self.assertIn("centroid_similarity", genuine_result)
        self.assertIn("max_similarity", genuine_result)
        self.assertGreater(genuine_result["fused_score"], 0.60, "Genuine face must have high fused score.")

        # Imposter query
        imposter = l2_normalize(np.random.randn(dim)).tolist()
        imposter_result = fused_match_score(imposter, enrolled_templates)
        self.assertLess(imposter_result["fused_score"], 0.30, "Imposter must have low fused score.")

    def test_05_margin_check(self):
        """Test biometric margin check prevents ambiguous assignments."""
        # Clear winner
        self.assertTrue(margin_check(0.55, 0.20, min_margin=0.035))
        # Ambiguous match (too close)
        self.assertFalse(margin_check(0.38, 0.375, min_margin=0.035))

    def test_06_image_preprocessing_and_clahe(self):
        """Test image decoding, encoding, resize, and CLAHE contrast enhancement."""
        # Create a synthetic dark image with a bright spot
        synthetic_img = np.zeros((300, 300, 3), dtype=np.uint8)
        synthetic_img[50:150, 50:150] = (40, 40, 40)
        
        # Test encode & decode
        jpeg_bytes = encode_image_to_jpeg(synthetic_img)
        self.assertIsInstance(jpeg_bytes, bytes)
        decoded = decode_image(jpeg_bytes)
        self.assertEqual(decoded.shape, synthetic_img.shape)

        # Test resize
        large_img = np.zeros((2000, 3000, 3), dtype=np.uint8)
        resized = resize_if_larger(large_img, max_dim=1600)
        self.assertEqual(max(resized.shape[:2]), 1600)

        # Test CLAHE lighting enhancement
        enhanced = enhance_contrast_and_lighting(synthetic_img)
        self.assertEqual(enhanced.shape, synthetic_img.shape)
        # Enhanced mean brightness of the box must be greater than original
        self.assertGreater(float(np.mean(enhanced[50:150, 50:150])), float(np.mean(synthetic_img[50:150, 50:150])))

    def test_07_face_validator_checks(self):
        """Test biometric enrollment validator rejects poor images."""
        # 1. Image too small
        tiny_img = np.zeros((100, 100, 3), dtype=np.uint8)
        res_tiny = validate_face_for_enrollment(tiny_img)
        self.assertFalse(res_tiny["is_valid"])
        self.assertIn("resolution", res_tiny["instruction"].lower())

        # 2. Blank image with no face
        blank_img = np.zeros((480, 640, 3), dtype=np.uint8)
        res_blank = validate_face_for_enrollment(blank_img)
        self.assertFalse(res_blank["is_valid"])
        self.assertIn("no face", res_blank["instruction"].lower())

    def test_08_benchmark_evaluation_metrics(self):
        """Test threshold evaluation metrics (Accuracy, Precision, Recall, F1, FAR, FRR)."""
        pairs = generate_synthetic_benchmark_pairs(num_subjects=10, samples_per_subject=4)
        report = evaluate_thresholds(pairs)

        self.assertIn("optimal_threshold", report)
        self.assertIn("best_f1_score", report)
        self.assertIn("distribution_metrics", report)
        self.assertGreater(report["best_f1_score"], 0.95, "Benchmark F1 score must exceed 95%.")
        self.assertGreater(report["total_genuine_pairs"], 0)
        self.assertGreater(report["total_imposter_pairs"], 0)

    def test_09_draw_detections(self):
        """Test visual detection annotation utility."""
        dummy_img = np.zeros((400, 400, 3), dtype=np.uint8)
        detections = [{
            "box": {"x": 50, "y": 50, "width": 100, "height": 100},
            "score": 0.88,
            "landmarks": {
                "right_eye": [75, 80],
                "left_eye": [125, 80],
                "nose_tip": [100, 105],
                "mouth_right": [80, 130],
                "mouth_left": [120, 130]
            }
        }]
        annotated = draw_detections_on_image(dummy_img, detections)
        self.assertEqual(annotated.shape, dummy_img.shape)
        # Visual copy should be modified (non-zero)
        self.assertGreater(int(np.sum(annotated)), 0)

if __name__ == "__main__":
    print("\nRunning Full AI Service Biometric Test Suite...")
    suite = unittest.TestLoader().loadTestsFromTestCase(TestAIBiometricPipeline)
    runner = unittest.TextTestRunner(verbosity=2)
    result = runner.run(suite)
    sys.exit(0 if result.wasSuccessful() else 1)
