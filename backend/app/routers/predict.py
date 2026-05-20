import os
import uuid
from pathlib import Path

from fastapi import APIRouter, UploadFile, File, HTTPException

from app import schemas
from app.ml.classifier import predict_stool

router = APIRouter(prefix="/predict", tags=["predict"])

UPLOAD_DIR = Path("/app/uploads")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".heic"}


@router.post("/stool", response_model=schemas.PredictionOut)
async def predict_stool_endpoint(file: UploadFile = File(...)):
    # Validate file
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(400, f"Unsupported file type: {ext}")

    # Save with unique name
    unique_name = f"{uuid.uuid4().hex}{ext}"
    file_path = UPLOAD_DIR / unique_name
    contents = await file.read()
    file_path.write_bytes(contents)

    # Run prediction (placeholder for now)
    score, color, confidence = predict_stool(str(file_path))

    return schemas.PredictionOut(
        consistency_score=score,
        color=color,
        confidence=confidence,
        notes=_interpretation(score, color),
    )


def _interpretation(score: int, color: str) -> str:
    """Quick human-readable note based on Purina scale + color."""
    notes = []
    if score <= 2:
        notes.append("Very firm — possible dehydration or constipation.")
    elif score <= 4:
        notes.append("Healthy range.")
    elif score == 5:
        notes.append("Slightly soft.")
    elif score == 6:
        notes.append("Loose — monitor for diarrhea.")
    else:
        notes.append("Watery — vet attention recommended if persistent.")

    if color == "red":
        notes.append("Red coloring may indicate blood — consult a vet.")
    elif color == "black":
        notes.append("Black coloring may indicate digested blood — consult a vet.")
    elif color == "yellow":
        notes.append("Yellow may indicate liver or biliary issue.")
    elif color == "green":
        notes.append("Green may indicate excess grass or gallbladder issue.")
    elif color == "grey":
        notes.append("Grey may indicate pancreatic issue.")

    return " ".join(notes)
