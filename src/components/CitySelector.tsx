import React, { useState, useEffect, useRef } from 'react';
import { CitySearchResult } from '../types';
import { searchLocations } from '../utils/weatherService';
import { Search, MapPin, Compass, Trash2, Sliders, Sun } from 'lucide-react';

interface CitySelectorProps {
  onSelectCity: (city: { name: string; latitude: number; longitude: number; country?: string }) => void;
  geoStatus: 'idle' | 'locating' | 'success' | 'error';
  geoError: string | null;
  onTriggerGeo: () => void;
  selectedCityName: string;
}

const PRESET_PLACES = [
  { name: 'Tokyo', latitude: 35.6762, longitude: 139.6503, country: 'Japan' },
  { name: 'London', latitude: 51.5074, longitude: -0.1278, country: 'United Kingdom' },
  { name: 'New York', latitude: 40.7128, longitude: -74.0060, country: 'United States' },
  { name: 'Sydney', latitude: -33.8688, longitude: 151.2093, country: 'Australia' },
  { name: 'Cairo', latitude: 30.0444, longitude: 31.2357, country: 'Egypt' },
];

export default function CitySelector({
  onSelectCity,
  geoStatus,
  geoError,
  onTriggerGeo,
  selectedCityName,
}: CitySelectorProps) {
  const [searchInput, setSearchInput] = useState('');
  const [results, setResults] = useState<CitySearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Search logic as typing or on submit
  useEffect(() => {
    if (searchInput.trim().length < 2) {
      setResults([]);
      return;
    }

    const delayDebounceFn = setTimeout(async () => {
      setIsSearching(true);
      try {
        const searchRes = await searchLocations(searchInput);
        setResults(searchRes);
      } catch (err) {
        console.error(err);
      } finally {
        setIsSearching(false);
      }
    }, 450);

    return () => clearTimeout(delayDebounceFn);
  }, [searchInput]);

  // Click outside listener to dismiss dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectResult = (r: CitySearchResult) => {
    onSelectCity({
      name: r.name,
      latitude: r.latitude,
      longitude: r.longitude,
      country: r.country,
    });
    setSearchInput('');
    setResults([]);
    setShowDropdown(false);
  };

  return (
    <div className="relative w-full max-w-xl mx-auto z-50 mb-6" ref={dropdownRef} id="weather-city-selector">
      {/* Search Input and Controls */}
      <div className="flex flex-col sm:flex-row gap-2.5 items-stretch">
        <div className="relative flex-1">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setShowDropdown(true);
            }}
            onFocus={() => setShowDropdown(true)}
            placeholder={`Currently showing: ${selectedCityName}... Search another city`}
            className="w-full text-sm pl-11 pr-10 py-3 bg-zinc-900/90 border border-zinc-800/80 rounded-2xl focus:outline-hidden focus:border-white focus:bg-black text-white placeholder-zinc-500 transition-all shadow-md shadow-black/40"
            id="city-search-box"
          />
          <Search className="absolute left-3.5 top-3.5 w-4.5 h-4.5 text-zinc-500" />
          
          {isSearching && (
            <div className="absolute right-3.5 top-3.5">
              <div className="w-4 h-4 border-2 border-zinc-700 border-t-white rounded-full animate-spin"></div>
            </div>
          )}

          {/* Autocomplete Results Dropdown */}
          {showDropdown && (searchInput.trim().length >= 2 || results.length > 0) && (
            <div className="absolute left-0 right-0 mt-2 bg-zinc-950 border border-zinc-850 rounded-2xl shadow-xl shadow-black/80 max-h-72 overflow-y-auto z-50 divide-y divide-zinc-900 animate-fade-in" id="search-dropdown">
              {results.length === 0 && !isSearching && (
                <div className="p-4 text-xs text-zinc-500 text-center">No locations found. Try another city name.</div>
              )}
              {results.map((r) => (
                <button
                  key={`${r.id}-${r.latitude}-${r.longitude}`}
                  type="button"
                  onClick={() => handleSelectResult(r)}
                  className="w-full text-left px-4 py-3 hover:bg-zinc-900 text-zinc-200 transition-colors flex flex-col cursor-pointer"
                >
                  <span className="text-sm font-semibold text-white">{r.name}</span>
                  <span className="text-xs text-zinc-500 mt-0.5">
                    {r.admin1 ? `${r.admin1}, ` : ''}{r.country || 'Global territory'} 
                    <span className="font-mono text-[10px] text-zinc-600 block sm:inline sm:ml-2">
                       (lat: {r.latitude.toFixed(2)}°, lon: {r.longitude.toFixed(2)}°)
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Sync Geolocation Indicator */}
        <button
          type="button"
          onClick={onTriggerGeo}
          disabled={geoStatus === 'locating'}
          className={`px-4.5 py-3 rounded-2xl text-xs font-semibold border transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md ${
            geoStatus === 'locating'
              ? 'bg-zinc-900 border-zinc-800 text-zinc-400 cursor-not-allowed'
              : geoStatus === 'success'
              ? 'bg-zinc-900/60 border-zinc-800 hover:border-zinc-700 text-zinc-300'
              : 'bg-zinc-900 hover:bg-zinc-850 hover:border-zinc-700 text-zinc-300 border-zinc-805'
          }`}
          id="btn-geolocate-weather"
        >
          <Compass className={`w-4.5 h-4.5 ${geoStatus === 'locating' ? 'animate-spin text-white' : 'text-zinc-400'}`} />
          {geoStatus === 'locating' ? 'GPS Syncing...' : 'Use My GPS'}
        </button>
      </div>

      {/* Geolocation status bubble if error or success */}
      {geoError && (
        <div className="mt-2.5 text-[11px] text-red-400 bg-red-950/20 border border-red-950/40 px-3.5 py-2 rounded-xl flex items-center justify-between" id="geo-error-notify">
          <span>{geoError}</span>
          <button onClick={() => setSearchInput('')} className="text-red-500 hover:text-red-400 underline font-mono text-[10px]">dismiss</button>
        </div>
      )}

      {/* Quick Selection Presets */}
      <div className="flex flex-wrap items-center justify-center gap-2 mt-4" id="weather-presets">
        <span className="text-[11px] text-zinc-500 font-medium font-sans">Quick cities:</span>
        {PRESET_PLACES.map((place) => (
          <button
            key={place.name}
            type="button"
            onClick={() => onSelectCity(place)}
            className={`text-xs px-3 py-1.5 rounded-full border border-zinc-900/80 bg-zinc-950 hover:bg-zinc-900 text-zinc-400 hover:text-white transition-all cursor-pointer ${
              selectedCityName.toLowerCase() === place.name.toLowerCase() 
                ? 'border-white text-white font-medium bg-zinc-900' 
                : ''
            }`}
          >
            {place.name}
          </button>
        ))}
      </div>
    </div>
  );
}
