"""
Open-Meteo client. Free, no API key required.
Docs: https://open-meteo.com/en/docs
Air quality (pollen): https://open-meteo.com/en/docs/air-quality-api
Historical archive: https://open-meteo.com/en/docs/historical-weather-api
"""
import httpx
from datetime import datetime
from typing import Optional


WEATHER_URL = "https://api.open-meteo.com/v1/forecast"
AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"
ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"


async def fetch_weather_snapshot(lat: float, lon: float) -> dict:
    """
    Fetch current weather + pollen for the given coordinates.
    Returns a dict with the fields used by HealthLog.
    """
    result: dict = {
        "temperature_c": None,
        "humidity_pct": None,
        "pollen_grass": None,
        "pollen_tree": None,
        "pollen_weed": None,
        "weather_summary": None,
    }

    async with httpx.AsyncClient(timeout=10.0) as client:
        # --- Current weather ---
        try:
            r = await client.get(
                WEATHER_URL,
                params={
                    "latitude": lat,
                    "longitude": lon,
                    "current": "temperature_2m,relative_humidity_2m,weather_code",
                },
            )
            r.raise_for_status()
            current = r.json().get("current", {})
            result["temperature_c"] = current.get("temperature_2m")
            result["humidity_pct"] = current.get("relative_humidity_2m")
            result["weather_summary"] = _wmo_code_to_text(
                current.get("weather_code")
            )
        except Exception as e:
            print(f"[weather] failed: {e}")

        # --- Pollen (Europe only on free tier; returns null elsewhere) ---
        try:
            r = await client.get(
                AIR_QUALITY_URL,
                params={
                    "latitude": lat,
                    "longitude": lon,
                    "current": "grass_pollen,birch_pollen,ragweed_pollen",
                },
            )
            r.raise_for_status()
            current = r.json().get("current", {})
            result["pollen_grass"] = current.get("grass_pollen")
            result["pollen_tree"] = current.get("birch_pollen")
            result["pollen_weed"] = current.get("ragweed_pollen")
        except Exception as e:
            print(f"[pollen] failed: {e}")

    return result


async def fetch_weather_for_date(lat: float, lon: float, target_dt: datetime) -> dict:
    """
    Route to current or historical weather based on how old target_dt is.
    target_dt should be naive UTC (or local — we compare age, not timezone).
    """
    age_hours = (datetime.utcnow() - target_dt).total_seconds() / 3600
    if age_hours < 1:
        return await fetch_weather_snapshot(lat, lon)
    return await fetch_historical_weather_snapshot(lat, lon, target_dt)


async def fetch_historical_weather_snapshot(lat: float, lon: float, target_dt: datetime) -> dict:
    """
    Fetch weather from the Open-Meteo archive API for a past date.
    Pollen is not available in the archive, so those fields stay None.
    """
    result: dict = {
        "temperature_c": None,
        "humidity_pct": None,
        "pollen_grass": None,
        "pollen_tree": None,
        "pollen_weed": None,
        "weather_summary": None,
    }

    date_str = target_dt.strftime("%Y-%m-%d")
    target_hour = target_dt.hour

    async with httpx.AsyncClient(timeout=10.0) as client:
        try:
            r = await client.get(
                ARCHIVE_URL,
                params={
                    "latitude": lat,
                    "longitude": lon,
                    "start_date": date_str,
                    "end_date": date_str,
                    "hourly": "temperature_2m,relative_humidity_2m,weather_code",
                },
            )
            r.raise_for_status()
            hourly = r.json().get("hourly", {})
            temps = hourly.get("temperature_2m", [])
            humids = hourly.get("relative_humidity_2m", [])
            codes = hourly.get("weather_code", [])

            idx = min(target_hour, len(temps) - 1) if temps else 0
            result["temperature_c"] = temps[idx] if idx < len(temps) else None
            result["humidity_pct"] = humids[idx] if idx < len(humids) else None
            result["weather_summary"] = _wmo_code_to_text(codes[idx] if idx < len(codes) else None)
        except Exception as e:
            print(f"[historical weather] failed: {e}")

    return result


def _wmo_code_to_text(code: Optional[int]) -> Optional[str]:
    """Convert WMO weather code to human-readable summary."""
    if code is None:
        return None
    mapping = {
        0: "Clear sky",
        1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
        45: "Fog", 48: "Depositing rime fog",
        51: "Light drizzle", 53: "Moderate drizzle", 55: "Dense drizzle",
        61: "Slight rain", 63: "Moderate rain", 65: "Heavy rain",
        71: "Slight snow", 73: "Moderate snow", 75: "Heavy snow",
        80: "Rain showers", 81: "Moderate rain showers", 82: "Violent rain showers",
        95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Heavy thunderstorm",
    }
    return mapping.get(code, f"Code {code}")
