from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text, JSON
from sqlalchemy.orm import relationship
from app.database import Base


class Dog(Base):
    __tablename__ = "dogs"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    breed = Column(String(100))
    age_years = Column(Float)
    weight_kg = Column(Float)
    created_at = Column(DateTime, default=datetime.utcnow)

    logs = relationship("HealthLog", back_populates="dog", cascade="all, delete-orphan")


class HealthLog(Base):
    __tablename__ = "health_logs"

    id = Column(Integer, primary_key=True, index=True)
    dog_id = Column(Integer, ForeignKey("dogs.id"), nullable=False)
    logged_at = Column(DateTime, default=datetime.utcnow, index=True)

    # Food log: list of {name, amount, time}
    foods = Column(JSON, default=list)

    # Stool analysis (from ML model OR manual entry)
    stool_image_path = Column(String(500))
    stool_consistency_score = Column(Integer)  # Purina 1-7 scale
    stool_color = Column(String(50))           # brown, yellow, green, black, red, grey
    stool_confidence = Column(Float)           # ML model confidence

    # Weather snapshot at log time (auto-fetched from Open-Meteo)
    temperature_c = Column(Float)
    humidity_pct = Column(Float)
    pollen_grass = Column(Float)
    pollen_tree = Column(Float)
    pollen_weed = Column(Float)
    weather_summary = Column(String(200))

    # Free-form notes (vomiting, lethargy, etc.)
    notes = Column(Text)

    # Where the log timestamp came from: "camera", "exif", "manual"
    photo_date_source = Column(String(20))

    dog = relationship("Dog", back_populates="logs")
