# 🐕 Dog Health Tracker

AI-powered dog health tracking app. Snap a photo of your dog's stool, log food and weather, and get insights on what affects their digestive health.

## Architecture

```
┌─────────────────────┐         ┌──────────────────────┐
│  React Native App   │  HTTPS  │  FastAPI Backend     │
│  (Expo, TypeScript) │◄───────►│  (Python + PyTorch)  │
└─────────────────────┘         └──────────────────────┘
                                          │
                                          ▼
                                   ┌──────────────┐
                                   │ Open-Meteo   │
                                   │ (weather API)│
                                   └──────────────┘
```

## Tech Stack

- **Frontend:** React Native (Expo), TypeScript
- **Backend:** Python 3.11, FastAPI, SQLAlchemy
- **Database:** PostgreSQL
- **ML:** PyTorch (MobileNetV2 transfer learning)
- **External API:** Open-Meteo (free, no key required)
- **Deployment:** Docker Compose for backend

## Quick Start

### 1. Backend

```bash
cd backend
docker compose up --build
```

The API will be running at `http://localhost:8000`.
Interactive docs at `http://localhost:8000/docs`.

### 2. Frontend (mobile app)

```bash
cd frontend
npm install
npx expo start
```

Scan the QR code with the **Expo Go** app on your phone (iOS or Android).

## Project Structure

```
dog-health-tracker/
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI entry point
│   │   ├── models.py         # SQLAlchemy models
│   │   ├── schemas.py        # Pydantic schemas
│   │   ├── database.py       # DB connection
│   │   ├── routers/          # API endpoints
│   │   │   ├── dogs.py
│   │   │   ├── logs.py
│   │   │   └── predict.py    # ML inference endpoint
│   │   ├── services/
│   │   │   └── weather.py    # Open-Meteo client
│   │   └── ml/
│   │       └── classifier.py # PyTorch model wrapper
│   ├── requirements.txt
│   ├── Dockerfile
│   └── docker-compose.yml
└── frontend/
    ├── App.tsx
    ├── app.json
    ├── package.json
    └── src/
        ├── screens/
        ├── components/
        └── api/
```

## Roadmap

- [x] Weekend 1: Backend skeleton + dog/log CRUD + weather integration + Expo app skeleton
- [ ] Weekend 2: Camera integration + image upload
- [ ] Weekend 3: Train classifier in Colab + integrate into FastAPI
- [ ] Weekend 4: Analytics dashboard + demo polish
