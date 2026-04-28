import type { TripResult, Stop } from '../types/trip';

const STOP_CONFIG: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  pre_trip:      { label: 'Pre-trip Inspection', color: 'text-blue-700',   bg: 'bg-blue-50 border-blue-200',   icon: '🔍' },
  pickup:        { label: 'Pickup',              color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200', icon: '📦' },
  dropoff:       { label: 'Dropoff',             color: 'text-red-700',     bg: 'bg-red-50 border-red-200',     icon: '🏁' },
  fuel:          { label: 'Fuel Stop',           color: 'text-amber-700',   bg: 'bg-amber-50 border-amber-200', icon: '⛽' },
  break:         { label: '30-min Break',        color: 'text-violet-700',  bg: 'bg-violet-50 border-violet-200', icon: '☕' },
  rest:          { label: '10-hr Rest',          color: 'text-indigo-700',  bg: 'bg-indigo-50 border-indigo-200', icon: '🛏️' },
  cycle_restart: { label: '34-hr Restart',       color: 'text-rose-700',    bg: 'bg-rose-50 border-rose-200',   icon: '🔄' },
};

function formatDuration(hours: number): string {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function SummaryCard({ label, value, sub, color }: { label: string; value: string; sub?: string; color: string }) {
  return (
    <div className={`rounded-xl p-4 ${color}`}>
      <div className="text-xs font-semibold uppercase tracking-wide opacity-60 mb-1">{label}</div>
      <div className="text-2xl font-bold">{value}</div>
      {sub && <div className="text-xs opacity-60 mt-0.5">{sub}</div>}
    </div>
  );
}

function StopCard({ stop }: { stop: Stop }) {
  const cfg = STOP_CONFIG[stop.type] || { label: stop.type, color: 'text-slate-700', bg: 'bg-slate-50 border-slate-200', icon: '📍' };
  return (
    <div className={`flex gap-3 p-3 rounded-xl border ${cfg.bg} transition-all`}>
      <div className="text-xl mt-0.5">{cfg.icon}</div>
      <div className="flex-1 min-w-0">
        <div className={`font-semibold text-sm ${cfg.color}`}>{cfg.label}</div>
        {stop.location && <div className="text-xs text-slate-600 mt-0.5 truncate">📍 {stop.location}</div>}
        <div className="text-xs text-slate-500 mt-1">
          {formatDateTime(stop.start)}
          {stop.duration_hours > 0 && (
            <span className="ml-2 font-medium text-slate-600">{formatDuration(stop.duration_hours)}</span>
          )}
        </div>
        {stop.cumulative_miles > 0 && (
          <div className="text-xs text-slate-400 mt-0.5">Mile {stop.cumulative_miles.toFixed(0)}</div>
        )}
      </div>
    </div>
  );
}

interface Props {
  result: TripResult;
}

export default function RouteInfo({ result }: Props) {
  const { summary, stops, locations } = result;

  const totalHours = summary.total_trip_hours;
  const days = Math.floor(totalHours / 24);
  const hrs = Math.round(totalHours % 24);
  const tripDuration = days > 0 ? `${days}d ${hrs}h` : `${hrs}h`;

  const fuelStops = stops.filter(s => s.type === 'fuel').length;
  const restStops = stops.filter(s => s.type === 'rest' || s.type === 'cycle_restart').length;
  const breakStops = stops.filter(s => s.type === 'break').length;

  return (
    <div className="space-y-6">
      {/* Summary grid */}
      <div className="grid grid-cols-2 gap-3">
        <SummaryCard
          label="Total Distance"
          value={`${summary.total_distance_miles.toFixed(0)} mi`}
          color="bg-blue-50 text-blue-900"
        />
        <SummaryCard
          label="Trip Duration"
          value={tripDuration}
          sub={`${summary.num_days} log day${summary.num_days !== 1 ? 's' : ''}`}
          color="bg-violet-50 text-violet-900"
        />
        <SummaryCard
          label="Driving Time"
          value={`${summary.total_driving_hours.toFixed(1)}h`}
          sub="actual behind wheel"
          color="bg-emerald-50 text-emerald-900"
        />
        <SummaryCard
          label="Cycle Remaining"
          value={`${summary.cycle_hours_remaining.toFixed(1)}h`}
          sub="of 70-hr limit"
          color={summary.cycle_hours_remaining < 10
            ? 'bg-red-50 text-red-900'
            : 'bg-amber-50 text-amber-900'}
        />
      </div>

      {/* Route */}
      <div>
        <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wide mb-3">Route</h3>
        <div className="relative pl-6">
          <div className="absolute left-2.5 top-0 bottom-0 w-0.5 bg-slate-200" />
          {[
            { label: 'Start', name: locations.current.short_name, color: '#2563eb' },
            { label: 'Pickup', name: locations.pickup.short_name, color: '#10b981' },
            { label: 'Dropoff', name: locations.dropoff.short_name, color: '#ef4444' },
          ].map((wp, i) => (
            <div key={i} className="relative mb-4">
              <div
                className="absolute -left-4 w-4 h-4 rounded-full border-2 border-white"
                style={{ backgroundColor: wp.color, top: '2px' }}
              />
              <div className="text-xs text-slate-400 uppercase font-semibold">{wp.label}</div>
              <div className="font-semibold text-slate-800">{wp.name}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick stats */}
      {(fuelStops > 0 || restStops > 0 || breakStops > 0) && (
        <div>
          <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wide mb-3">Stops Summary</h3>
          <div className="flex flex-wrap gap-2">
            {fuelStops > 0 && (
              <span className="badge bg-amber-100 text-amber-800">⛽ {fuelStops} fuel stop{fuelStops !== 1 ? 's' : ''}</span>
            )}
            {breakStops > 0 && (
              <span className="badge bg-violet-100 text-violet-800">☕ {breakStops} break{breakStops !== 1 ? 's' : ''}</span>
            )}
            {restStops > 0 && (
              <span className="badge bg-indigo-100 text-indigo-800">🛏️ {restStops} rest period{restStops !== 1 ? 's' : ''}</span>
            )}
          </div>
        </div>
      )}

      {/* Stops timeline */}
      <div>
        <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wide mb-3">Stop Timeline</h3>
        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          {stops.map((stop, i) => (
            <StopCard key={i} stop={stop} />
          ))}
          {stops.length === 0 && (
            <p className="text-sm text-slate-400 text-center py-4">No stops for this trip</p>
          )}
        </div>
      </div>
    </div>
  );
}
