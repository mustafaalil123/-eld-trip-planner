from datetime import datetime
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status

from .services.geocoding import geocode
from .services.routing import get_route, interpolate_point_at_distance
from .services.hos_calculator import calculate_schedule, AVG_SPEED, FUEL_INTERVAL
from .services.eld_log_generator import generate_eld_logs


@api_view(["GET"])
def health_check(request):
    return Response({"status": "ok"})


@api_view(["GET"])
def geocode_location(request):
    q = request.query_params.get("q", "").strip()
    if not q:
        return Response({"error": "q parameter required"}, status=400)
    try:
        result = geocode(q)
        return Response(result)
    except ValueError as e:
        return Response({"error": str(e)}, status=400)


@api_view(["POST"])
def calculate_trip(request):
    data = request.data
    required = ["current_location", "pickup_location", "dropoff_location", "current_cycle_used"]
    for field in required:
        if field not in data:
            return Response({"error": f"Missing field: {field}"}, status=400)

    try:
        current_cycle = float(data["current_cycle_used"])
    except (TypeError, ValueError):
        return Response({"error": "current_cycle_used must be a number"}, status=400)

    if current_cycle < 0 or current_cycle > 70:
        return Response({"error": "current_cycle_used must be between 0 and 70"}, status=400)

    try:
        # Geocode all three locations
        current_geo = geocode(data["current_location"])
        pickup_geo = geocode(data["pickup_location"])
        dropoff_geo = geocode(data["dropoff_location"])
    except ValueError as e:
        return Response({"error": str(e)}, status=400)

    try:
        # Get full route: current → pickup → dropoff
        waypoints = [
            {"lat": current_geo["lat"], "lon": current_geo["lon"], "name": current_geo["short_name"]},
            {"lat": pickup_geo["lat"], "lon": pickup_geo["lon"], "name": pickup_geo["short_name"]},
            {"lat": dropoff_geo["lat"], "lon": dropoff_geo["lon"], "name": dropoff_geo["short_name"]},
        ]
        route = get_route(waypoints)
    except ValueError as e:
        return Response({"error": str(e)}, status=400)

    legs = route.get("legs", [])
    dist_to_pickup = legs[0]["distance_miles"] if len(legs) > 0 else route["distance_miles"] * 0.4
    dist_to_dropoff = legs[1]["distance_miles"] if len(legs) > 1 else route["distance_miles"] * 0.6

    # Build schedule starting at 8 AM today
    start_time = datetime.now().replace(hour=8, minute=0, second=0, microsecond=0)

    events = calculate_schedule(
        distance_to_pickup=dist_to_pickup,
        distance_pickup_to_dropoff=dist_to_dropoff,
        cycle_hours_used=current_cycle,
        start_time=start_time,
        current_location=current_geo["short_name"],
        pickup_location=pickup_geo["short_name"],
        dropoff_location=dropoff_geo["short_name"],
    )

    # Generate ELD logs
    eld_logs = generate_eld_logs(events)

    # Build stops list for the map/UI
    stops = _build_stops(events, route["geometry"], dist_to_pickup, route["distance_miles"])

    # Build summary stats
    driving_events = [e for e in events if e["status"] == "DRIVING"]
    total_driving_hrs = sum(
        (datetime.fromisoformat(e["end"]) - datetime.fromisoformat(e["start"])).total_seconds() / 3600
        for e in driving_events
    )
    trip_start = datetime.fromisoformat(events[0]["start"])
    trip_end = datetime.fromisoformat(events[-1]["end"])
    trip_hours = (trip_end - trip_start).total_seconds() / 3600

    return Response({
        "locations": {
            "current": current_geo,
            "pickup": pickup_geo,
            "dropoff": dropoff_geo,
        },
        "route": {
            "distance_miles": round(route["distance_miles"], 1),
            "duration_hours": round(route["duration_hours"], 2),
            "geometry": route["geometry"],
            "waypoints": waypoints,
        },
        "summary": {
            "total_distance_miles": round(route["distance_miles"], 1),
            "total_trip_hours": round(trip_hours, 1),
            "total_driving_hours": round(total_driving_hrs, 1),
            "num_days": len(eld_logs),
            "start_time": trip_start.isoformat(),
            "end_time": trip_end.isoformat(),
            "cycle_hours_remaining": round(70 - current_cycle, 1),
        },
        "stops": stops,
        "schedule": events,
        "eld_logs": eld_logs,
    })


def _build_stops(events, geometry, dist_to_pickup, total_distance):
    stops = []
    cumulative_miles = 0.0

    for ev in events:
        status = ev["status"]
        note = ev.get("note", "")

        stop_type = None
        if "Pre-trip" in note:
            stop_type = "pre_trip"
        elif "Pickup" in note or "loading" in note.lower():
            stop_type = "pickup"
        elif "Dropoff" in note or "unloading" in note.lower():
            stop_type = "dropoff"
        elif "Fuel" in note:
            stop_type = "fuel"
        elif "30-min break" in note or "Mandatory" in note:
            stop_type = "break"
        elif "10-hour rest" in note or "rest" in note.lower() or status == "OFF_DUTY":
            stop_type = "rest"
        elif "cycle restart" in note.lower():
            stop_type = "cycle_restart"

        if stop_type and status != "DRIVING":
            point = interpolate_point_at_distance(geometry, cumulative_miles) or {}
            stops.append({
                "type": stop_type,
                "note": note,
                "location": ev.get("location", ""),
                "start": ev["start"],
                "end": ev["end"],
                "duration_hours": round(
                    (datetime.fromisoformat(ev["end"]) - datetime.fromisoformat(ev["start"])).total_seconds() / 3600,
                    2,
                ),
                "lat": point.get("lat"),
                "lon": point.get("lon"),
                "cumulative_miles": round(cumulative_miles, 1),
            })

        if status == "DRIVING":
            cumulative_miles += ev.get("miles", 0)

    return stops
