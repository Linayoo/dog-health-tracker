from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, engine
from app.routers import dogs, logs, predict

# Create tables on startup (for dev; switch to Alembic later)
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Dog Health Tracker API",
    description="AI-powered dog health tracking with stool image analysis, food logging, and weather correlation.",
    version="0.1.0",
)

# Allow Expo dev server + LAN access from phone
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten this for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/", tags=["health"])
def root():
    return {"status": "ok", "service": "dog-health-tracker"}


app.include_router(dogs.router)
app.include_router(logs.router)
app.include_router(predict.router)
