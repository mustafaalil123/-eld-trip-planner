import { useState } from 'react';
import TripForm from './components/TripForm';
import MapView from './components/MapView';
import ELDLogSheet from './components/ELDLogSheet';
import RouteInfo from './components/RouteInfo';
import { calculateTrip } from './services/api';
import type { TripResult, TripInput } from './types/trip';

type Tab = 'map' | 'logs' | 'schedule';

export default function App() {
  const [result, setResult] = useState<TripResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('map');
  const [activeLogIdx, setActiveLogIdx] = useState(0);

  const handleSubmit = async (input: TripInput) => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const data = await calculateTrip(input);
      setResult(data);
      setActiveTab('map');
      setActiveLogIdx(0);
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.message || 'An error occurred';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-100">
      {/* Top bar */}
      <header className="bg-white border-b border-slate-100 shadow-sm sticky top-0 z-20">
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M1 3h15v13H1z"/><path d="M16 8h4l3 3v5h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>
              </svg>
            </div>
            <div>
              <div className="font-bold text-slate-900 leading-tight">ELD Trip Planner</div>
              <div className="text-[10px] text-slate-400 leading-tight">HOS Compliant · 70hr/8-day Cycle</div>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="hidden sm:inline px-2 py-1 bg-emerald-50 text-emerald-700 rounded-full font-medium border border-emerald-100">
              ✓ FMCSA Compliant
            </span>
            <span className="hidden sm:inline px-2 py-1 bg-blue-50 text-blue-700 rounded-full font-medium border border-blue-100">
              Property Carrier
            </span>
          </div>
        </div>
      </header>

      <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6">

          {/* Left panel */}
          <div className="space-y-4">
            <div className="card">
              <h2 className="font-bold text-slate-800 text-lg mb-1">Plan Your Trip</h2>
              <p className="text-sm text-slate-500 mb-5">Enter your trip details to generate an HOS-compliant schedule and ELD log sheets.</p>
              <TripForm onSubmit={handleSubmit} loading={loading} />
            </div>

            {/* HOS rules reference */}
            <div className="card bg-blue-50 border-blue-100">
              <h3 className="font-semibold text-blue-900 text-sm mb-3 flex items-center gap-2">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                HOS Rules Applied
              </h3>
              <ul className="text-xs text-blue-800 space-y-1.5">
                {[
                  ['11h', 'Max driving per shift'],
                  ['14h', 'On-duty window per shift'],
                  ['8h+', '30-min break required after 8h driving'],
                  ['10h', 'Off-duty rest required between shifts'],
                  ['70h', '8-day cycle limit'],
                  ['1000mi', 'Fueling at least every 1,000 miles'],
                  ['1h', 'Pickup & dropoff activity time each'],
                ].map(([key, val]) => (
                  <li key={key} className="flex gap-2">
                    <span className="font-bold text-blue-700 w-12 shrink-0">{key}</span>
                    <span>{val}</span>
                  </li>
                ))}
              </ul>
            </div>

            {result && (
              <div className="card">
                <RouteInfo result={result} />
              </div>
            )}
          </div>

          {/* Right panel */}
          <div className="space-y-4">
            {/* Error */}
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-700 text-sm flex gap-3">
                <svg className="shrink-0 mt-0.5" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                <div>
                  <div className="font-semibold mb-1">Error calculating route</div>
                  <div>{error}</div>
                </div>
              </div>
            )}

            {/* Loading state */}
            {loading && (
              <div className="card flex flex-col items-center justify-center py-20 gap-5">
                <div className="spinner" />
                <div className="text-center">
                  <div className="font-semibold text-slate-700">Calculating your route...</div>
                  <div className="text-sm text-slate-400 mt-1">Geocoding locations and computing HOS schedule</div>
                </div>
              </div>
            )}

            {/* Empty state */}
            {!result && !loading && !error && (
              <div className="card flex flex-col items-center justify-center py-24 text-center gap-4">
                <div className="w-20 h-20 bg-blue-50 rounded-2xl flex items-center justify-center">
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 3h15v13H1z"/><path d="M16 8h4l3 3v5h-7V8z"/>
                    <circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>
                  </svg>
                </div>
                <div>
                  <div className="font-bold text-slate-800 text-lg">Ready to plan your trip</div>
                  <div className="text-slate-400 text-sm mt-1 max-w-xs">
                    Enter your current location, pickup, and dropoff to get a fully compliant ELD schedule and log sheets.
                  </div>
                </div>
              </div>
            )}

            {/* Results */}
            {result && !loading && (
              <>
                {/* Tab bar */}
                <div className="flex gap-1 bg-white rounded-xl p-1 border border-slate-100 shadow-sm">
                  {[
                    { id: 'map' as Tab, label: 'Route Map', icon: '🗺️' },
                    { id: 'logs' as Tab, label: `ELD Logs (${result.eld_logs.length})`, icon: '📋' },
                    { id: 'schedule' as Tab, label: 'Full Schedule', icon: '📅' },
                  ].map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-all ${
                        activeTab === tab.id
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <span>{tab.icon}</span>
                      <span className="hidden sm:inline">{tab.label}</span>
                    </button>
                  ))}
                </div>

                {/* Map tab */}
                {activeTab === 'map' && (
                  <div className="card p-0 overflow-hidden" style={{ height: '580px' }}>
                    <MapView result={result} />
                  </div>
                )}

                {/* ELD Logs tab */}
                {activeTab === 'logs' && (
                  <div className="space-y-4">
                    {/* Day selector */}
                    {result.eld_logs.length > 1 && (
                      <div className="card py-3">
                        <div className="flex gap-2 flex-wrap">
                          {result.eld_logs.map((log, i) => (
                            <button
                              key={i}
                              onClick={() => setActiveLogIdx(i)}
                              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                                activeLogIdx === i
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                              }`}
                            >
                              Day {i + 1} — {new Date(log.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="card">
                      <ELDLogSheet
                        log={result.eld_logs[activeLogIdx]}
                        driverName="Driver"
                        carrierName="Carrier Co."
                      />
                    </div>

                    {/* Legend */}
                    <div className="card py-3">
                      <div className="flex flex-wrap gap-4 justify-center text-xs">
                        {[
                          { color: '#94a3b8', label: 'Off Duty' },
                          { color: '#7c3aed', label: 'Sleeper Berth' },
                          { color: '#2563eb', label: 'Driving' },
                          { color: '#16a34a', label: 'On Duty (Not Driving)' },
                        ].map(item => (
                          <div key={item.label} className="flex items-center gap-1.5">
                            <div className="w-6 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                            <span className="text-slate-600">{item.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Full schedule tab */}
                {activeTab === 'schedule' && (
                  <div className="card">
                    <h3 className="font-bold text-slate-800 mb-4">Full Trip Schedule</h3>
                    <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
                      {result.schedule.map((ev, i) => {
                        const statusConfig: Record<string, { color: string; bg: string; label: string }> = {
                          DRIVING: { color: 'text-blue-700', bg: 'bg-blue-50 border-blue-100', label: '🚛 Driving' },
                          ON_DUTY_NOT_DRIVING: { color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-100', label: '📋 On Duty' },
                          OFF_DUTY: { color: 'text-slate-600', bg: 'bg-slate-50 border-slate-100', label: '😴 Off Duty' },
                          SLEEPER_BERTH: { color: 'text-violet-700', bg: 'bg-violet-50 border-violet-100', label: '🛏️ Sleeper' },
                        };
                        const cfg = statusConfig[ev.status] || { color: 'text-slate-600', bg: 'bg-slate-50 border-slate-100', label: ev.status };
                        const start = new Date(ev.start);
                        const end = new Date(ev.end);
                        const dur = (end.getTime() - start.getTime()) / 36e5;

                        return (
                          <div key={i} className={`flex gap-3 p-3 rounded-xl border ${cfg.bg}`}>
                            <div className="w-32 shrink-0 text-xs text-slate-500">
                              <div>{start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</div>
                              <div className="font-medium">{start.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</div>
                            </div>
                            <div className="flex-1">
                              <div className={`font-semibold text-sm ${cfg.color}`}>{cfg.label}</div>
                              <div className="text-xs text-slate-600 mt-0.5">{ev.note}</div>
                              {ev.location && <div className="text-xs text-slate-400">📍 {ev.location}</div>}
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-xs font-semibold text-slate-700">{dur.toFixed(1)}h</div>
                              {ev.miles > 0 && <div className="text-xs text-slate-400">{ev.miles} mi</div>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
