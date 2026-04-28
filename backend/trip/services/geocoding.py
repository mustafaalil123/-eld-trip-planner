import requests

NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
HEADERS = {
    "User-Agent": "Mozilla/5.0 ELD-Trip-Planner/1.0 (educational project; contact@eldplanner.example.com)",
    "Accept-Language": "en-US,en;q=0.9",
    "Accept": "application/json",
    "Referer": "https://eldplanner.example.com",
}


def geocode(location: str) -> dict:
    """Geocode a location string to lat/lon using Nominatim."""
    params = {
        "q": location,
        "format": "json",
        "limit": 1,
        "addressdetails": 1,
    }
    try:
        resp = requests.get(NOMINATIM_URL, params=params, headers=HEADERS, timeout=10)
        resp.raise_for_status()
        results = resp.json()
        if not results:
            raise ValueError(f"Location not found: {location}")
        r = results[0]
        return {
            "lat": float(r["lat"]),
            "lon": float(r["lon"]),
            "display_name": r.get("display_name", location),
            "short_name": _short_name(r),
        }
    except requests.RequestException as e:
        raise ValueError(f"Geocoding failed for '{location}': {e}")


def _short_name(result: dict) -> str:
    addr = result.get("address", {})
    city = addr.get("city") or addr.get("town") or addr.get("village") or addr.get("county", "")
    state = addr.get("state", "")
    if city and state:
        return f"{city}, {state}"
    return result.get("display_name", "Unknown")[:40]
