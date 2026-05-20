from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime, timedelta

from app import models, schemas
from app.database import get_db
from app.services.weather import fetch_weather_snapshot, fetch_weather_for_date

router = APIRouter(prefix="/logs", tags=["logs"])


@router.post("", response_model=schemas.HealthLogOut, status_code=201)
async def create_log(payload: schemas.HealthLogCreate, db: Session = Depends(get_db)):
    # Verify dog exists
    dog = db.query(models.Dog).filter(models.Dog.id == payload.dog_id).first()
    if not dog:
        raise HTTPException(404, "Dog not found")

    # Determine the log timestamp (EXIF/manual override, or now)
    log_time = payload.logged_at if payload.logged_at else datetime.utcnow()
    # Strip timezone info for storage (DB column is naive UTC)
    if log_time.tzinfo is not None:
        log_time = log_time.replace(tzinfo=None)

    # Fetch weather for the actual log time, not necessarily now
    weather_data = {}
    if payload.latitude is not None and payload.longitude is not None:
        weather_data = await fetch_weather_for_date(
            payload.latitude, payload.longitude, log_time
        )

    log = models.HealthLog(
        dog_id=payload.dog_id,
        logged_at=log_time,
        foods=[f.model_dump() for f in payload.foods],
        notes=payload.notes,
        stool_consistency_score=payload.stool_consistency_score,
        stool_color=payload.stool_color,
        photo_date_source=payload.photo_date_source,
        **weather_data,
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return log


@router.get("", response_model=List[schemas.HealthLogOut])
def list_logs(
    dog_id: Optional[int] = None,
    days: int = Query(30, ge=1, le=365),
    db: Session = Depends(get_db),
):
    query = db.query(models.HealthLog)
    if dog_id is not None:
        query = query.filter(models.HealthLog.dog_id == dog_id)
    cutoff = datetime.utcnow() - timedelta(days=days)
    query = query.filter(models.HealthLog.logged_at >= cutoff)
    return query.order_by(models.HealthLog.logged_at.desc()).all()


@router.get("/{log_id}", response_model=schemas.HealthLogOut)
def get_log(log_id: int, db: Session = Depends(get_db)):
    log = db.query(models.HealthLog).filter(models.HealthLog.id == log_id).first()
    if not log:
        raise HTTPException(404, "Log not found")
    return log


@router.delete("/{log_id}", status_code=204)
def delete_log(log_id: int, db: Session = Depends(get_db)):
    log = db.query(models.HealthLog).filter(models.HealthLog.id == log_id).first()
    if not log:
        raise HTTPException(404, "Log not found")
    db.delete(log)
    db.commit()
