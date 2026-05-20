"""
Stool classifier. Placeholder until you train the real model in Weekend 3.

Weekend 3 plan:
1. Collect 100-300 images, label using Purina fecal scoring (1-7)
2. Fine-tune MobileNetV2 in Google Colab (free GPU)
3. Export weights as model.pt
4. Drop them in /app/ml/weights/model.pt
5. Replace `predict_stool()` body with real PyTorch inference
"""
import random
from pathlib import Path
from typing import Tuple


COLORS = ["brown", "yellow", "green", "black", "red", "grey"]


def predict_stool(image_path: str) -> Tuple[int, str, float]:
    """
    Returns (consistency_score 1-7, color, confidence 0-1).

    PLACEHOLDER: returns randomized but realistic values so the full
    pipeline works end-to-end before the real model is trained.
    """
    # TODO Weekend 3: replace with actual MobileNetV2 inference
    # from torchvision import models, transforms
    # model = models.mobilenet_v2(weights=None)
    # model.classifier[1] = nn.Linear(model.last_channel, 7)
    # model.load_state_dict(torch.load("app/ml/weights/model.pt"))
    # model.eval()
    # ... transform image, run inference, return argmax + softmax confidence

    if not Path(image_path).exists():
        raise FileNotFoundError(image_path)

    # Bias toward healthy scores (2-4) like a real distribution
    score = random.choices([1, 2, 3, 4, 5, 6, 7], weights=[1, 4, 5, 4, 2, 1, 1])[0]
    color = random.choices(COLORS, weights=[10, 1, 1, 1, 1, 1])[0]
    confidence = round(random.uniform(0.65, 0.95), 2)

    return score, color, confidence
