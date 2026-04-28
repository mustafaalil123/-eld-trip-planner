import ssl
import urllib.request
import urllib.parse
import json

NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
HEADERS = {
    "User-Agent": "Mozilla/5.0 ELD-Trip-Planner/1.0 (educational project; contact@eldplanner.example.com)",
    "Accept-Language": "en-US,en;q=0.9",
    "Accept": "application/json",
}

# Unverified SSL context for environments where cert chain has issues
_SSL_CTX = ssl.create_default_context()
_SSL_CTX.check_hostname = False
_SSL_CTX.verify_mode = ssl.CERT_NONE


def geocode(location: str) -> dict:
    """Geocode a location string to lat/lon using Nominatim."""
    params = urllib.parse.urlencode({
        "q": location,
        "format": "json",
        "limit": 1,
        "addressdetails": 1,
    })
    url = f"{NOMINATIM_URL}?{params}"
    try:
        req = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=10, context=_SSL_CTX) as resp:
            results = json.loads(resp.read().decode())
        if not results:
            raise ValueError(f"Location not found: {location}")
        r = results[0]
        return {
            "lat": float(r["lat"]),
            "lon": float(r["lon"]),
            "display_name": r.get("display_name", location),
            "short_name": _short_name(r),
        }
    except ValueError:
        raise
    except Exception as e:
        raise ValueError(f"Geocoding failed for '{location}': {e}")


def _short_name(result: dict) -> str:
    addr = result.get("address", {})
    city = addr.get("city") or addr.get("town") or addr.get("village") or addr.get("county", "")
    state = addr.get("state", "")
    if city and state:
        return f"{city}, {state}"
    return result.get("display_name", "Unknown")[:40]
