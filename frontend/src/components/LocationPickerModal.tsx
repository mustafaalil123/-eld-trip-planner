import { useState, useCallback, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';

interface Props {
  label: string;
  color: string;
  initial?: { lat: number; lon: number } | null;
  onConfirm: (lat: number, lon: number, name: string) => void;
  onClose: () => void;
}

function ClickHandler({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function RecenterMap({ lat, lon }: { lat: number; lon: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lon], 10);
  }, [lat, lon, map]);
  return null;
}

function makeIcon(color: string) {
  return L.divIcon({
    className: '',
    html: `<div style="
      width:24px;height:24px;background:${color};border-radius:50% 50% 50% 0;
      transform:rotate(-45deg);border:3px solid white;
      box-shadow:0 2px 8px rgba(0,0,0,0.35);
    "></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 24],
  });
}

export default function LocationPickerModal({ label, color, initial, onConfirm, onClose }: Props) {
  const [pin, setPin] = useState<{ lat: number; lon: number } | null>(initial || null);
  const [placeName, setPlaceName] = useState('');
  const [loading, setLoading] = useState(false);

  const reverseGeocode = useCallback(async (lat: number, lon: number) => {
    setLoading(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`,
        {
          headers: {
            'User-Agent': 'Mozilla/5.0 ELD-Trip-Planner/1.0 (educational project; contact@eldplanner.example.com)',
            Accept: 'application/json',
          },
        }
      );
      const data = await res.json();
      const addr = data.address || {};
      const city = addr.city || addr.town || addr.village || addr.county || '';
      const state = addr.state || '';
      const name = city && state ? `${city}, ${state}` : data.display_name?.split(',').slice(0, 2).join(',') || `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
      setPlaceName(name);
    } catch {
      setPlaceName(`${lat.toFixed(4)}, ${lon.toFixed(4)}`);
    } finally {
      setLoading(false);
    }
  }, []);

  const handlePick = useCallback((lat: number, lon: number) => {
    setPin({ lat, lon });
    reverseGeocode(lat, lon);
  }, [reverseGeocode]);

  const handleConfirm = () => {
    if (pin && placeName) onConfirm(pin.lat, pin.lon, placeName);
  };

  // Close on backdrop click
  const handleBackdrop = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) onClose();
  };

  const centerLat = pin?.lat ?? 39.5;
  const centerLon = pin?.lon ?? -98.35;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={handleBackdrop}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col" style={{ height: '580px' }}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
            <div>
              <div className="font-bold text-slate-800">Pick {label}</div>
              <div className="text-xs text-slate-400">Click anywhere on the map to set location</div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-500 transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        {/* Map */}
        <div className="flex-1 relative">
          <MapContainer
            center={[centerLat, centerLon]}
            zoom={pin ? 10 : 4}
            style={{ height: '100%', width: '100%' }}
            scrollWheelZoom
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <ClickHandler onPick={handlePick} />
            {pin && (
              <>
                <RecenterMap lat={pin.lat} lon={pin.lon} />
                <Marker position={[pin.lat, pin.lon]} icon={makeIcon(color)} />
              </>
            )}
          </MapContainer>

          {/* Hint overlay when no pin */}
          {!pin && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="bg-white/90 backdrop-blur rounded-xl px-5 py-3 shadow-lg text-center">
                <div className="text-2xl mb-1">👆</div>
                <div className="font-semibold text-slate-700 text-sm">Click the map to drop a pin</div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-slate-100 flex items-center gap-4">
          <div className="flex-1">
            {loading && (
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                </svg>
                Looking up address...
              </div>
            )}
            {!loading && pin && placeName && (
              <div>
                <div className="text-xs text-slate-400 uppercase font-semibold tracking-wide">Selected</div>
                <div className="font-semibold text-slate-800 mt-0.5">{placeName}</div>
                <div className="text-xs text-slate-400">{pin.lat.toFixed(5)}, {pin.lon.toFixed(5)}</div>
              </div>
            )}
            {!loading && !pin && (
              <div className="text-sm text-slate-400">No location selected</div>
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={!pin || !placeName || loading}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Confirm Location
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
