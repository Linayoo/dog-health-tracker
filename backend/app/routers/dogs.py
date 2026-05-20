from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from app import models, schemas
from app.database import get_db

router = APIRouter(prefix="/dogs", tags=["dogs"])


@router.post("", response_model=schemas.DogOut, status_code=201)
def create_dog(payload: schemas.DogCreate, db: Session = Depends(get_db)):
    dog = models.Dog(**payload.model_dump())
    db.add(dog)
    db.commit()
    db.refresh(dog)
    return dog


@router.get("", response_model=List[schemas.DogOut])
def list_dogs(db: Session = Depends(get_db)):
    return db.query(models.Dog).order_by(models.Dog.created_at.desc()).all()


@router.get("/{dog_id}", response_model=schemas.DogOut)
def get_dog(dog_id: int, db: Session = Depends(get_db)):
    dog = db.query(models.Dog).filter(models.Dog.id == dog_id).first()
    if not dog:
        raise HTTPException(404, "Dog not found")
    return dog


@router.delete("/{dog_id}", status_code=204)
def delete_dog(dog_id: int, db: Session = Depends(get_db)):
    dog = db.query(models.Dog).filter(models.Dog.id == dog_id).first()
    if not dog:
        raise HTTPException(404, "Dog not found")
    db.delete(dog)
    db.commit()
