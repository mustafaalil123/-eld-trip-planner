import axios from 'axios';
import type { TripInput, TripResult } from '../types/trip';

const BASE_URL = import.meta.env.VITE_API_URL || '';

const api = axios.create({ baseURL: BASE_URL });

export async function calculateTrip(input: TripInput): Promise<TripResult> {
  const { data } = await api.post<TripResult>('/api/trip/calculate/', input);
  return data;
}

export async function geocodeLocation(q: string): Promise<{ lat: number; lon: number; display_name: string; short_name: string }> {
  const { data } = await api.get('/api/trip/geocode/', { params: { q } });
  return data;
}
