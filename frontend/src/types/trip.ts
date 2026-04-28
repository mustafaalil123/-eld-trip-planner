export interface GeoLocation {
  lat: number;
  lon: number;
  display_name: string;
  short_name: string;
}

export interface RouteGeometry {
  type: string;
  coordinates: [number, number][];
}

export interface Stop {
  type: 'pre_trip' | 'pickup' | 'dropoff' | 'fuel' | 'break' | 'rest' | 'cycle_restart';
  note: string;
  location: string;
  start: string;
  end: string;
  duration_hours: number;
  lat: number | null;
  lon: number | null;
  cumulative_miles: number;
}

export interface ScheduleEvent {
  status: 'DRIVING' | 'ON_DUTY_NOT_DRIVING' | 'OFF_DUTY' | 'SLEEPER_BERTH';
  start: string;
  end: string;
  note: string;
  miles: number;
  location: string;
  cumulative_miles: number;
}

export interface ELDEntry {
  status: 'DRIVING' | 'ON_DUTY_NOT_DRIVING' | 'OFF_DUTY' | 'SLEEPER_BERTH';
  start_hour: number;
  end_hour: number;
  note: string;
  miles: number;
  location: string;
}

export interface ELDTotals {
  OFF_DUTY: number;
  SLEEPER_BERTH: number;
  DRIVING: number;
  ON_DUTY_NOT_DRIVING: number;
}

export interface ELDRemark {
  time: string;
  note: string;
  location: string;
}

export interface ELDLog {
  date: string;
  entries: ELDEntry[];
  totals: ELDTotals;
  miles_driven: number;
  remarks: ELDRemark[];
}

export interface TripSummary {
  total_distance_miles: number;
  total_trip_hours: number;
  total_driving_hours: number;
  num_days: number;
  start_time: string;
  end_time: string;
  cycle_hours_remaining: number;
}

export interface TripResult {
  locations: {
    current: GeoLocation;
    pickup: GeoLocation;
    dropoff: GeoLocation;
  };
  route: {
    distance_miles: number;
    duration_hours: number;
    geometry: RouteGeometry;
    waypoints: { lat: number; lon: number; name: string }[];
  };
  summary: TripSummary;
  stops: Stop[];
  schedule: ScheduleEvent[];
  eld_logs: ELDLog[];
}

export interface TripInput {
  current_location: string;
  pickup_location: string;
  dropoff_location: string;
  current_cycle_used: number;
}
