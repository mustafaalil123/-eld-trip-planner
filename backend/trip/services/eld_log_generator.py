"""
Convert raw schedule events into per-day ELD log sheet data.
"""
from datetime import datetime, date, timedelta
from collections import defaultdict


STATUS_LABELS = {
    "OFF_DUTY": "Off Duty",
    "SLEEPER_BERTH": "Sleeper Berth",
    "DRIVING": "Driving",
    "ON_DUTY_NOT_DRIVING": "On Duty Not Driving",
}


def generate_eld_logs(events: list[dict]) -> list[dict]:
    """
    Split events across calendar days and return one ELD log dict per day.
    """
    # Parse and split events across midnight boundaries
    daily: dict[date, list[dict]] = defaultdict(list)

    for ev in events:
        start = datetime.fromisoformat(ev["start"])
        end = datetime.fromisoformat(ev["end"])
        _split_event_across_days(ev, start, end, daily)

    logs = []
    for day in sorted(daily.keys()):
        day_events = sorted(daily[day], key=lambda e: e["start_hour"])
        day_events = _merge_consecutive(day_events)

        totals = _compute_totals(day_events)
        miles = sum(e.get("miles", 0) for e in day_events if e["status"] == "DRIVING")

        remarks = _build_remarks(day_events)

        logs.append({
            "date": day.isoformat(),
            "entries": day_events,
            "totals": totals,
            "miles_driven": round(miles, 1),
            "remarks": remarks,
        })

    return logs


def _split_event_across_days(
    ev: dict,
    start: datetime,
    end: datetime,
    daily: dict,
):
    current_day = start.date()
    current_start = start

    while current_start < end:
        next_midnight = datetime.combine(current_day + timedelta(days=1), datetime.min.time())
        chunk_end = min(end, next_midnight)

        start_hour = current_start.hour + current_start.minute / 60 + current_start.second / 3600
        end_hour = (
            chunk_end.hour + chunk_end.minute / 60 + chunk_end.second / 3600
            if chunk_end.date() == current_day
            else 24.0
        )

        # Prorate miles for this chunk
        total_duration = (end - start).total_seconds()
        chunk_duration = (chunk_end - current_start).total_seconds()
        fraction = chunk_duration / total_duration if total_duration > 0 else 0
        chunk_miles = round(ev.get("miles", 0) * fraction, 1)

        daily[current_day].append({
            "status": ev["status"],
            "start_hour": round(start_hour, 4),
            "end_hour": round(end_hour, 4),
            "note": ev.get("note", ""),
            "miles": chunk_miles,
            "location": ev.get("location", ""),
        })

        current_start = chunk_end
        current_day += timedelta(days=1)


def _merge_consecutive(entries: list[dict]) -> list[dict]:
    """Merge adjacent entries with the same status."""
    if not entries:
        return entries
    merged = [entries[0].copy()]
    for e in entries[1:]:
        last = merged[-1]
        if e["status"] == last["status"] and abs(e["start_hour"] - last["end_hour"]) < 0.01:
            last["end_hour"] = e["end_hour"]
            last["miles"] = round(last["miles"] + e.get("miles", 0), 1)
            if e.get("note") and e["note"] not in last["note"]:
                last["note"] = last["note"] + "; " + e["note"]
        else:
            merged.append(e.copy())
    return merged


def _compute_totals(entries: list[dict]) -> dict:
    totals = {"OFF_DUTY": 0.0, "SLEEPER_BERTH": 0.0, "DRIVING": 0.0, "ON_DUTY_NOT_DRIVING": 0.0}
    for e in entries:
        status = e["status"]
        if status in totals:
            totals[status] += e["end_hour"] - e["start_hour"]
    return {k: round(v, 2) for k, v in totals.items()}


def _build_remarks(entries: list[dict]) -> list[dict]:
    remarks = []
    seen_notes = set()
    for e in entries:
        note = e.get("note", "")
        if note and note not in seen_notes:
            seen_notes.add(note)
            hour = e["start_hour"]
            h = int(hour)
            m = int((hour - h) * 60)
            remarks.append({
                "time": f"{h:02d}:{m:02d}",
                "note": note,
                "location": e.get("location", ""),
            })
    return remarks
