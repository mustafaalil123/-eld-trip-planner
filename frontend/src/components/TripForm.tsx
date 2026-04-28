import React, { useState, useRef, useEffect, useCallback } from 'react';
import { geocodeLocation } from '../services/api';
import type { TripInput } from '../types/trip';

interface Props {
  onSubmit: (input: TripInput) => void;
  loading: boolean;
}

interface Suggestion {
  display_name: string;
  short_name: string;
}

function LocationInput({
  label,
  value,
  onChange,
  placeholder,
  icon,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  icon: React.ReactNode;
}) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const timer = useRef<number | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const fetchSuggestions = useCallback(async (q: string) => {
    if (q.length < 3) { setSuggestions([]); return; }
    try {
      const result = await geocodeLocation(q);
      setSuggestions([{ display_name: result.display_name, short_name: result.short_name }]);
      setOpen(true);
    } catch { setSuggestions([]); }
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value;
    onChange(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = window.setTimeout(() => fetchSuggestions(v), 500);
  };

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
    <div className="relative" ref={wrapperRef}>
      <label className="label">{label}</label>
      <div className="relative">
        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">{icon}</div>
        <input
          className="input-field pl-10"
          value={value}
          onChange={handleChange}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          placeholder={placeholder}
          autoComplete="off"
        />
      </div>
      {open && suggestions.length > 0 && (
        <div className="autocomplete-dropdown">
          {suggestions.map((s, i) => (
            <div
              key={i}
              className="autocomplete-item"
              onMouseDown={() => { onChange(s.short_name); setOpen(false); setSuggestions([]); }}
            >
              <div className="font-medium">{s.short_name}</div>
              <div className="text-xs text-slate-400 truncate">{s.display_name}</div>
            </div>
          ))}
        </div>
      )}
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

  const set = (field: keyof TripInput) => (value: string | number) =>
    setForm(prev => ({ ...prev, [field]: value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.current_location || !form.pickup_location || !form.dropoff_location) return;
    onSubmit(form);
  };

  const isValid = form.current_location && form.pickup_location && form.dropoff_location;

  // SVG icons
  const PinIcon = (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
    </svg>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <LocationInput
        label="Current Location"
        value={form.current_location}
        onChange={v => set('current_location')(v)}
        placeholder="e.g. Chicago, IL"
        icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="8" fill="#3b82f6"/><circle cx="12" cy="12" r="3" fill="white"/></svg>}
      />
      <LocationInput
        label="Pickup Location"
        value={form.pickup_location}
        onChange={v => set('pickup_location')(v)}
        placeholder="e.g. Indianapolis, IN"
        icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>}
      />
      <LocationInput
        label="Dropoff Location"
        value={form.dropoff_location}
        onChange={v => set('dropoff_location')(v)}
        placeholder="e.g. Columbus, OH"
        icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>}
      />

      <div>
        <label className="label">Current Cycle Used (Hours)</label>
        <div className="flex items-center gap-3">
          <input
            type="range"
            min="0"
            max="70"
            step="0.5"
            value={form.current_cycle_used}
            onChange={e => set('current_cycle_used')(parseFloat(e.target.value))}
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
          <span>0h</span>
          <span className="text-amber-600">40h</span>
          <span className="text-red-600">70h limit</span>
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
  );
}
