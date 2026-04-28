import requests

OSRM_BASE = "http://router.project-osrm.org/route/v1/driving"
METERS_PER_MILE = 1609.344


def get_route(waypoints: list[dict]) -> dict:
    """
    Get route between waypoints using OSRM.
    waypoints: list of {"lat": float, "lon": float, "name": str}
    Returns: {"distance_miles": float, "duration_hours": float, "geometry": {...}, "legs": [...]}
    """
    coords = ";".join(f"{w['lon']},{w['lat']}" for w in waypoints)
    url = f"{OSRM_BASE}/{coords}"
    params = {
        "overview": "full",
        "geometries": "geojson",
        "steps": "false",
        "annotations": "false",
    }
    try:
        resp = requests.get(url, params=params, timeout=15)
        resp.raise_for_status()
        data = resp.json()
        if data.get("code") != "Ok":
            raise ValueError(f"OSRM error: {data.get('message', 'unknown')}")

        route = data["routes"][0]
        total_meters = route["distance"]
        total_seconds = route["duration"]

        legs = []
        for leg in route.get("legs", []):
            legs.append({
                "distance_miles": leg["distance"] / METERS_PER_MILE,
                "duration_hours": leg["duration"] / 3600,
            })

        return {
            "distance_miles": total_meters / METERS_PER_MILE,
            "duration_hours": total_seconds / 3600,
            "geometry": route["geometry"],
            "legs": legs,
        }
    except requests.RequestException as e:
        raise ValueError(f"Routing failed: {e}")


def interpolate_point_at_distance(geometry: dict, target_miles: float) -> dict | None:
    """Return a lat/lon on the route geometry at approximately target_miles from start."""
    coords = geometry.get("coordinates", [])
    if not coords:
        return None

    accumulated = 0.0
    target_meters = target_miles * METERS_PER_MILE

    for i in range(1, len(coords)):
        p1 = coords[i - 1]
        p2 = coords[i]
        seg_len = _haversine_meters(p1[1], p1[0], p2[1], p2[0])
        if accumulated + seg_len >= target_meters:
            frac = (target_meters - accumulated) / seg_len if seg_len > 0 else 0
            lat = p1[1] + frac * (p2[1] - p1[1])
            lon = p1[0] + frac * (p2[0] - p1[0])
            return {"lat": lat, "lon": lon}
        accumulated += seg_len

    last = coords[-1]
    return {"lat": last[1], "lon": last[0]}


def _haversine_meters(lat1, lon1, lat2, lon2):
    import math
    R = 6371000
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlam = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlam / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
