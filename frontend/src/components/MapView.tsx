import { useEffect } from 'react';
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import type { TripResult } from '../types/trip';

// Fix leaflet default icons
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

const STOP_COLORS: Record<string, string> = {
  pickup: '#10b981',
  dropoff: '#ef4444',
  fuel: '#f59e0b',
  break: '#8b5cf6',
  rest: '#6366f1',
  pre_trip: '#3b82f6',
  cycle_restart: '#dc2626',
};

const STOP_LABELS: Record<string, string> = {
  pickup: 'P',
  dropoff: 'D',
  fuel: 'F',
  break: 'B',
  rest: 'R',
  pre_trip: 'S',
  cycle_restart: 'CR',
};

function createIcon(type: string) {
  const color = STOP_COLORS[type] || '#64748b';
  const label = STOP_LABELS[type] || '?';
  return L.divIcon({
    className: '',
    html: `<div style="
      background:${color};color:white;width:28px;height:28px;
      border-radius:50%;display:flex;align-items:center;justify-content:center;
      font-size:11px;font-weight:bold;border:2px solid white;
      box-shadow:0 2px 6px rgba(0,0,0,0.3);
    ">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function createWaypointIcon(letter: string, color: string) {
  return L.divIcon({
    className: '',
    html: `<div style="
      background:${color};color:white;width:36px;height:36px;
      border-radius:50%;display:flex;align-items:center;justify-content:center;
      font-size:14px;font-weight:bold;border:3px solid white;
      box-shadow:0 3px 8px rgba(0,0,0,0.35);
    ">${letter}</div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

function FitBounds({ coords }: { coords: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (coords.length > 0) {
      const bounds = L.latLngBounds(coords);
      map.fitBounds(bounds, { padding: [40, 40] });
    }
  }, [coords, map]);
  return null;
}

function formatDuration(hours: number): string {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (h === 0) return `${m}min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

interface Props {
  result: TripResult;
}

export default function MapView({ result }: Props) {
  const { route, stops, locations } = result;

  // Convert route geometry to LatLng array
  const routeCoords: [number, number][] = route.geometry.coordinates.map(
    ([lon, lat]) => [lat, lon]
  );

  // Collect all lat/lons for fitBounds
  const allCoords: [number, number][] = [
    [locations.current.lat, locations.current.lon],
    [locations.pickup.lat, locations.pickup.lon],
    [locations.dropoff.lat, locations.dropoff.lon],
  ];

  return (
    <MapContainer
      center={[39.5, -98.35]}
      zoom={5}
      style={{ height: '100%', width: '100%' }}
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <FitBounds coords={allCoords} />

      {/* Route polyline */}
      {routeCoords.length > 0 && (
        <Polyline
          positions={routeCoords}
          pathOptions={{ color: '#2563eb', weight: 4, opacity: 0.85 }}
        />
      )}

      {/* Current location */}
      <Marker
        position={[locations.current.lat, locations.current.lon]}
        icon={createWaypointIcon('A', '#2563eb')}
      >
        <Popup>
          <strong>Start: {locations.current.short_name}</strong>
        </Popup>
      </Marker>

      {/* Pickup */}
      <Marker
        position={[locations.pickup.lat, locations.pickup.lon]}
        icon={createWaypointIcon('P', '#10b981')}
      >
        <Popup>
          <strong>Pickup: {locations.pickup.short_name}</strong>
        </Popup>
      </Marker>

      {/* Dropoff */}
      <Marker
        position={[locations.dropoff.lat, locations.dropoff.lon]}
        icon={createWaypointIcon('D', '#ef4444')}
      >
        <Popup>
          <strong>Dropoff: {locations.dropoff.short_name}</strong>
        </Popup>
      </Marker>

      {/* Stops along route */}
      {stops.map((stop, i) => {
        if (!stop.lat || !stop.lon) return null;
        if (stop.type === 'pre_trip') return null;
        return (
          <Marker
            key={i}
            position={[stop.lat, stop.lon]}
            icon={createIcon(stop.type)}
          >
            <Popup>
              <div className="min-w-[160px]">
                <div className="font-semibold capitalize mb-1">{stop.type.replace('_', ' ')}</div>
                <div className="text-xs text-gray-600 mb-1">{stop.note}</div>
                {stop.location && <div className="text-xs text-gray-500 mb-1">📍 {stop.location}</div>}
                <div className="text-xs">
                  <span className="text-gray-500">{formatDate(stop.start)}</span><br/>
                  {formatTime(stop.start)} → {formatTime(stop.end)}<br/>
                  <span className="font-medium">{formatDuration(stop.duration_hours)}</span>
                </div>
                <div className="text-xs text-gray-400 mt-1">Mile {stop.cumulative_miles}</div>
              </div>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
