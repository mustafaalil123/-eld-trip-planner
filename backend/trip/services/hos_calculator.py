"""
HOS (Hours of Service) calculator for property-carrying drivers.
Rules: 70-hour/8-day cycle, 11-hour driving limit, 14-hour window, 30-min break after 8 hours.
"""
from datetime import datetime, timedelta

# HOS Constants
MAX_DRIVING = 11.0        # hours per shift
MAX_WINDOW = 14.0         # hours on-duty window per shift
BREAK_THRESHOLD = 8.0     # hours driving before mandatory 30-min break
BREAK_DURATION = 0.5      # hours (30 min)
RESET_DURATION = 10.0     # hours off-duty required
CYCLE_RESTART = 34.0      # hours off for 70-hr cycle restart
MAX_CYCLE = 70.0          # hours in 8-day cycle
AVG_SPEED = 55.0          # mph
FUEL_INTERVAL = 1000.0    # miles between fuel stops
FUEL_DURATION = 0.5       # hours (30 min) at fuel stop
ACTIVITY_DURATION = 1.0   # hours for pickup/dropoff

OFF_DUTY = "OFF_DUTY"
SLEEPER = "SLEEPER_BERTH"
DRIVING = "DRIVING"
ON_DUTY_ND = "ON_DUTY_NOT_DRIVING"


def calculate_schedule(
    distance_to_pickup: float,
    distance_pickup_to_dropoff: float,
    cycle_hours_used: float,
    start_time: datetime,
    current_location: str = "Origin",
    pickup_location: str = "Pickup",
    dropoff_location: str = "Dropoff",
) -> list[dict]:
    """
    Build a fully HOS-compliant schedule and return a list of event dicts.

    Each event: {status, start, end, note, miles, location, cumulative_miles}
    """
    state = _State(cycle_hours_used, start_time)
    events: list[dict] = []

    def emit(status, start, end, note="", miles=0.0, location=""):
        events.append({
            "status": status,
            "start": start.isoformat(),
            "end": end.isoformat(),
            "note": note,
            "miles": round(miles, 1),
            "location": location,
            "cumulative_miles": round(state.total_miles, 1),
        })

    def do_reset(reason="10-hour rest"):
        start = state.time
        end = start + timedelta(hours=RESET_DURATION)
        emit(OFF_DUTY, start, end, reason, location=state.current_location)
        state.apply_reset(end)

    def do_cycle_restart():
        start = state.time
        end = start + timedelta(hours=CYCLE_RESTART)
        emit(OFF_DUTY, start, end, "34-hour cycle restart (70-hr limit reached)", location=state.current_location)
        state.apply_cycle_restart(end)

    def do_break():
        start = state.time
        end = start + timedelta(hours=BREAK_DURATION)
        emit(OFF_DUTY, start, end, "Mandatory 30-min break", location=state.current_location)
        state.apply_break(end)

    def do_on_duty(duration, note, location):
        # Check if we can perform on-duty work; if window is exhausted, rest first
        if state.needs_reset():
            do_reset()
        start = state.time
        end = start + timedelta(hours=duration)
        emit(ON_DUTY_ND, start, end, note, location=location)
        state.apply_on_duty(duration, end)

    def do_drive(total_miles, destination_note):
        remaining = total_miles
        max_iterations = 500
        iterations = 0

        while remaining > 0.05:
            iterations += 1
            if iterations > max_iterations:
                break

            # Cycle limit check
            if state.cycle_hours >= MAX_CYCLE:
                do_cycle_restart()
                continue

            # Reset check
            if state.needs_reset():
                do_reset()
                continue

            # Break check
            if state.drive_since_break >= BREAK_THRESHOLD - 0.001:
                do_break()
                continue

            # Calculate how far we can drive before next constraint
            hours_to_break = BREAK_THRESHOLD - state.drive_since_break
            hours_drive_left = MAX_DRIVING - state.drive_today
            hours_window_left = MAX_WINDOW - state.window_hours_used()
            # Window elapsed includes all on-duty time, so driving is further limited
            max_drive_hrs = min(hours_to_break, hours_drive_left, hours_window_left)

            if max_drive_hrs <= 0.001:
                do_reset()
                continue

            max_drive_miles = max_drive_hrs * AVG_SPEED

            # Fuel stop check
            miles_to_fuel = FUEL_INTERVAL - state.miles_since_fuel

            if 0 < miles_to_fuel <= remaining and miles_to_fuel <= max_drive_miles:
                # Drive to fuel stop
                drive_hrs = miles_to_fuel / AVG_SPEED
                seg_start = state.time
                seg_end = seg_start + timedelta(hours=drive_hrs)
                emit(DRIVING, seg_start, seg_end, destination_note, miles_to_fuel,
                     location=state.current_location)
                state.apply_drive(drive_hrs, miles_to_fuel, seg_end)
                remaining -= miles_to_fuel

                # Fuel stop
                f_start = state.time
                f_end = f_start + timedelta(hours=FUEL_DURATION)
                emit(ON_DUTY_ND, f_start, f_end, "Fuel stop", location=state.current_location)
                state.apply_on_duty(FUEL_DURATION, f_end)
                state.miles_since_fuel = 0.0
            else:
                drive_miles = min(remaining, max_drive_miles)
                drive_hrs = drive_miles / AVG_SPEED
                seg_start = state.time
                seg_end = seg_start + timedelta(hours=drive_hrs)
                emit(DRIVING, seg_start, seg_end, destination_note, drive_miles,
                     location=state.current_location)
                state.apply_drive(drive_hrs, drive_miles, seg_end)
                remaining -= drive_miles

    # ── Trip sequence ──────────────────────────────────────────────────────────
    # Pre-trip inspection
    do_on_duty(0.25, "Pre-trip inspection", current_location)

    # Drive to pickup
    do_drive(distance_to_pickup, f"Driving to {pickup_location}")
    state.current_location = pickup_location

    # Pickup
    do_on_duty(ACTIVITY_DURATION, f"Pickup / loading at {pickup_location}", pickup_location)

    # Drive to dropoff
    do_drive(distance_pickup_to_dropoff, f"Driving to {dropoff_location}")
    state.current_location = dropoff_location

    # Dropoff
    do_on_duty(ACTIVITY_DURATION, f"Dropoff / unloading at {dropoff_location}", dropoff_location)

    # Post-trip rest (pad remainder of day as off-duty)
    rest_start = state.time
    rest_end = rest_start + timedelta(hours=10)
    emit(OFF_DUTY, rest_start, rest_end, "Post-trip rest", location=dropoff_location)

    return events


class _State:
    def __init__(self, cycle_hours: float, start_time: datetime):
        self.time = start_time
        self.cycle_hours = cycle_hours
        self.drive_today = 0.0       # driving hrs since last 10-hr reset
        self.on_duty_today = 0.0     # all on-duty hrs since last 10-hr reset
        self.drive_since_break = 0.0 # driving hrs since last 30-min break
        self.window_start = start_time
        self.miles_since_fuel = 0.0
        self.total_miles = 0.0
        self.current_location = "Origin"

    def window_hours_used(self) -> float:
        return (self.time - self.window_start).total_seconds() / 3600

    def needs_reset(self) -> bool:
        return (
            self.drive_today >= MAX_DRIVING - 0.001
            or self.window_hours_used() >= MAX_WINDOW - 0.001
        )

    def apply_drive(self, hours: float, miles: float, new_time: datetime):
        self.drive_today += hours
        self.on_duty_today += hours
        self.drive_since_break += hours
        self.cycle_hours += hours
        self.miles_since_fuel += miles
        self.total_miles += miles
        self.time = new_time

    def apply_on_duty(self, hours: float, new_time: datetime):
        self.on_duty_today += hours
        self.cycle_hours += hours
        self.time = new_time

    def apply_break(self, new_time: datetime):
        self.drive_since_break = 0.0
        self.time = new_time

    def apply_reset(self, new_time: datetime):
        self.drive_today = 0.0
        self.on_duty_today = 0.0
        self.drive_since_break = 0.0
        self.window_start = new_time
        self.time = new_time

    def apply_cycle_restart(self, new_time: datetime):
        self.apply_reset(new_time)
        self.cycle_hours = 0.0
