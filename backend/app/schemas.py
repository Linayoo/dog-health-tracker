from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field


# ----- Dog schemas -----

class DogBase(BaseModel):
    name: str
    breed: Optional[str] = None
    age_years: Optional[float] = None
    weight_kg: Optional[float] = None


class DogCreate(DogBase):
    pass


class DogOut(DogBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True


# ----- Food entry -----

class FoodEntry(BaseModel):
    name: str
    amount: Optional[str] = None  # e.g. "1 cup", "200g"
    time: Optional[str] = None    # e.g. "08:00"


# ----- HealthLog schemas -----

class HealthLogCreate(BaseModel):
    dog_id: int
    foods: List[FoodEntry] = Field(default_factory=list)
    notes: Optional[str] = None
    # Optional manual stool entry (when no photo)
    stool_consistency_score: Optional[int] = Field(None, ge=1, le=7)
    stool_color: Optional[str] = None
    # Location for weather lookup
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    # Override log timestamp (from EXIF or manual entry)
    logged_at: Optional[datetime] = None
    # Where the timestamp came from: "camera", "exif", "manual"
    photo_date_source: Optional[str] = None


class HealthLogOut(BaseModel):
    id: int
    dog_id: int
    logged_at: datetime
    foods: List[dict]
    stool_image_path: Optional[str]
    stool_consistency_score: Optional[int]
    stool_color: Optional[str]
    stool_confidence: Optional[float]
    temperature_c: Optional[float]
    humidity_pct: Optional[float]
    pollen_grass: Optional[float]
    pollen_tree: Optional[float]
    pollen_weed: Optional[float]
    weather_summary: Optional[str]
    notes: Optional[str]
    photo_date_source: Optional[str]

    class Config:
        from_attributes = True


# ----- Prediction -----

class PredictionOut(BaseModel):
    consistency_score: int
    color: str
    confidence: float
    notes: Optional[str] = None
