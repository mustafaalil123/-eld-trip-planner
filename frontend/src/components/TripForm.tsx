import React, { useState, useRef, useEffect, useCallback } from 'react';
import LocationPickerModal from './LocationPickerModal';
import type { TripInput } from '../types/trip';

interface Props {
  onSubmit: (input: TripInput) => void;
  loading: boolean;
}

type LocationField = 'current_location' | 'pickup_location' | 'dropoff_location';

const FIELD_CONFIG: Record<LocationField, { label: string; placeholder: string; color: string }> = {
  current_location: { label: 'Current Location',  placeholder: 'e.g. Chicago, IL',       color: '#2563eb' },
  pickup_location:  { label: 'Pickup Location',   placeholder: 'e.g. Indianapolis, IN',  color: '#10b981' },
  dropoff_location: { label: 'Dropoff Location',  placeholder: 'e.g. Columbus, OH',      color: '#ef4444' },
};

interface Suggestion {
  display_name: string;
  short_name: string;
  type: string;
}

async function searchLocations(query: string): Promise<Suggestion[]> {
  if (query.trim().length < 2) return [];
  try {
    const params = new URLSearchParams({
      q: query,
      format: 'json',
      limit: '6',
      addressdetails: '1',
      featuretype: 'city',
    });
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 ELD-Trip-Planner/1.0 (educational; contact@eldplanner.example.com)',
        Accept: 'application/json',
      },
    });
    const data = await res.json();
    return (data as any[]).map((r: any) => {
      const addr = r.address || {};
      const city = addr.city || addr.town || addr.village || addr.county || r.name || '';
      const state = addr.state || addr.country || '';
      const short = city && state ? `${city}, ${state}` : r.display_name.split(',').slice(0, 2).join(',').trim();
      return {
        display_name: r.display_name,
        short_name: short,
        type: r.type || r.class || '',
      };
    });
  } catch {
    return [];
  }
}

function LocationIcon({ type }: { type: string }) {
  const icons: Record<string, string> = {
    city: '🏙️', town: '🏘️', village: '🏡', county: '🗺️',
    state: '🗾', country: '🌍', administrative: '📍',
  };
  return <span className="text-base">{icons[type] || '📍'}</span>;
}

function LocationInput({
  field,
  value,
  onChange,
  onOpenPicker,
}: {
  field: LocationField;
  value: string;
  onChange: (v: string) => void;
  onOpenPicker: () => void;
}) {
  const cfg = FIELD_CONFIG[field];
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const timerRef = useRef<number | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const doSearch = useCallback(async (q: string) => {
    setSearching(true);
    const results = await searchLocations(q);
    setSuggestions(results);
    setOpen(results.length > 0);
    setActiveIdx(-1);
    setSearching(false);
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value;
    onChange(v);
    setActiveIdx(-1);
    if (timerRef.current) clearTimeout(timerRef.current);
    if (v.trim().length >= 2) {
      setSearching(true);
      setOpen(true);
      setSuggestions([]);
      timerRef.current = window.setTimeout(() => doSearch(v), 400);
    } else {
      setSuggestions([]);
      setOpen(false);
      setSearching(false);
    }
  };

  const handleSelect = (s: Suggestion) => {
    onChange(s.short_name);
    setSuggestions([]);
    setOpen(false);
    inputRef.current?.blur();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx(i => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx(i => Math.max(i - 1, -1));
    } else if (e.key === 'Enter' && activeIdx >= 0) {
      e.preventDefault();
      handleSelect(suggestions[activeIdx]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div ref={wrapperRef}>
      <label className="label">{cfg.label}</label>
      <div className="flex gap-2">
        {/* Input with dot + search icon */}
        <div className="relative flex-1">
          <div
            className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-2 border-white shadow-sm z-10"
            style={{ backgroundColor: cfg.color }}
          />
          <input
            ref={inputRef}
            className="input-field pl-8 pr-9"
            value={value}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onFocus={() => suggestions.length > 0 && setOpen(true)}
            placeholder={cfg.placeholder}
            autoComplete="off"
            spellCheck={false}
          />
          {/* Searching spinner / clear button */}
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            {searching ? (
              <svg className="animate-spin h-4 w-4 text-slate-400" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
            ) : value ? (
              <button
                type="button"
                onClick={() => { onChange(''); setSuggestions([]); setOpen(false); inputRef.current?.focus(); }}
                className="text-slate-300 hover:text-slate-500 transition-colors"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
            )}
          </div>

          {/* Suggestions dropdown */}
          {open && (
            <div className="absolute z-50 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
              {searching && suggestions.length === 0 && (
                <div className="px-4 py-3 text-sm text-slate-400 flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                  </svg>
                  Searching locations...
                </div>
              )}
              {suggestions.map((s, i) => (
                <button
                  key={i}
                  type="button"
                  onMouseDown={() => handleSelect(s)}
                  className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors border-b border-slate-50 last:border-0 ${
                    i === activeIdx ? 'bg-blue-50' : 'hover:bg-slate-50'
                  }`}
                >
                  <LocationIcon type={s.type} />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm text-slate-800 truncate">{s.short_name}</div>
                    <div className="text-xs text-slate-400 truncate mt-0.5">{s.display_name}</div>
                  </div>
                  {i === activeIdx && (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                  )}
                </button>
              ))}
              {!searching && suggestions.length === 0 && value.length >= 2 && (
                <div className="px-4 py-3 text-sm text-slate-400">
                  No results for "<span className="font-medium text-slate-600">{value}</span>". Try a different name.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Map picker button */}
        <button
          type="button"
          onClick={onOpenPicker}
          title={`Pick ${cfg.label} on map`}
          className="flex items-center justify-center w-12 h-12 rounded-xl border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-300 text-slate-400 hover:text-blue-600 transition-all shrink-0"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
            <circle cx="12" cy="10" r="3"/>
          </svg>
        </button>
      </div>
    </div>
  );
}

export default function TripForm({ onSubmit, loading }: Props) {
  const [form, setForm] = useState<TripInput>({
    current_location: '',
    pickup_location: '',
    dropoff_location: '',
    current_cycle_used: 0,
  });
  const [pickerOpen, setPickerOpen] = useState<LocationField | null>(null);

  const setField = (field: keyof TripInput) => (value: string | number) =>
    setForm(prev => ({ ...prev, [field]: value }));

  const handlePickerConfirm = (_lat: number, _lon: number, name: string) => {
    if (pickerOpen) setField(pickerOpen)(name);
    setPickerOpen(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.current_location || !form.pickup_location || !form.dropoff_location) return;
    onSubmit(form);
  };

  const isValid = form.current_location && form.pickup_location && form.dropoff_location;

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-5">
        {(['current_location', 'pickup_location', 'dropoff_location'] as LocationField[]).map(field => (
          <LocationInput
            key={field}
            field={field}
            value={form[field] as string}
            onChange={v => setField(field)(v)}
            onOpenPicker={() => setPickerOpen(field)}
          />
        ))}

        <div className="flex items-center gap-2 px-3 py-2.5 bg-blue-50 rounded-xl border border-blue-100">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
          </svg>
          <span className="text-xs text-blue-700">
            Type to search locations <strong>or</strong> click the <strong>pin icon</strong> to pick on a map
          </span>
        </div>

        {/* Cycle hours */}
        <div>
          <label className="label">Current Cycle Used (Hours)</label>
          <div className="flex items-center gap-3">
            <input
              type="range" min="0" max="70" step="0.5"
              value={form.current_cycle_used}
              onChange={e => setField('current_cycle_used')(parseFloat(e.target.value))}
              className="flex-1 accent-blue-600"
            />
            <div className="w-28 text-center">
              <span className={`text-lg font-bold ${form.current_cycle_used > 60 ? 'text-red-600' : form.current_cycle_used > 40 ? 'text-amber-600' : 'text-blue-600'}`}>
                {form.current_cycle_used}h
              </span>
              <span className="text-xs text-slate-500 block">of 70h used</span>
            </div>
          </div>
          <div className="mt-2 h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${form.current_cycle_used > 60 ? 'bg-red-500' : form.current_cycle_used > 40 ? 'bg-amber-500' : 'bg-blue-500'}`}
              style={{ width: `${(form.current_cycle_used / 70) * 100}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-slate-400 mt-1">
            <span>0h</span><span className="text-amber-600">40h</span><span className="text-red-600">70h limit</span>
          </div>
        </div>

        <button type="submit" className="btn-primary w-full" disabled={loading || !isValid}>
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
              Calculating Route...
            </span>
          ) : (
            <span className="flex items-center justify-center gap-2">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="3 11 22 2 13 21 11 13 3 11"/>
              </svg>
              Plan My Trip
            </span>
          )}
        </button>

        {!isValid && (
          <p className="text-xs text-slate-400 text-center">Fill in all three locations to continue</p>
        )}
      </form>

      {pickerOpen && (
        <LocationPickerModal
          label={FIELD_CONFIG[pickerOpen].label}
          color={FIELD_CONFIG[pickerOpen].color}
          onConfirm={handlePickerConfirm}
          onClose={() => setPickerOpen(null)}
        />
      )}
    </>
  );
}
