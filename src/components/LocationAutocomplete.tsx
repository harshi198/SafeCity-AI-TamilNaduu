import React, { useEffect, useRef, useState } from 'react';
import { MapPin, RefreshCw } from 'lucide-react';
import {
  LocationSuggestion,
  searchLocationSuggestions,
} from '../services/routingService';

interface LocationAutocompleteProps {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  onSelectSuggestion: (suggestion: LocationSuggestion) => void;
}

export function LocationAutocomplete({
  id,
  label,
  value,
  placeholder,
  onChange,
  onSelectSuggestion,
}: LocationAutocompleteProps) {
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const skipNextFetchRef = useRef(false);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }
    const trimmed = value.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      setOpen(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      const results = await searchLocationSuggestions(trimmed);
      if (cancelled) return;
      setSuggestions(results);
      setLoading(false);
      setOpen(results.length > 0);
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [value]);

  return (
    <div ref={containerRef} className="relative space-y-1">
      <label htmlFor={id} className="text-xs font-medium text-slate-600">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type="text"
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          onFocus={() => {
            if (suggestions.length > 0) setOpen(true);
          }}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-3 py-2.5 pr-8 text-sm border border-slate-300 rounded-md bg-white focus:outline-2 focus:outline-civic-blue"
        />
        {loading && (
          <RefreshCw className="w-3.5 h-3.5 text-slate-400 animate-spin absolute right-2.5 top-1/2 -translate-y-1/2" />
        )}
      </div>

      {open && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute z-40 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-md shadow-lg max-h-60 overflow-auto divide-y divide-slate-100"
        >
          {suggestions.map((sug) => (
            <li key={sug.placeId}>
              <button
                type="button"
                onClick={() => {
                  skipNextFetchRef.current = true;
                  onChange(sug.shortName);
                  onSelectSuggestion(sug);
                  setOpen(false);
                }}
                className="w-full text-left px-3 py-2.5 hover:bg-slate-50 transition-colors cursor-pointer flex items-start gap-2"
              >
                <MapPin className="w-3.5 h-3.5 text-civic-blue shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-civic-navy truncate">
                    {sug.shortName}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">{sug.label}</p>
                  <p
                    className={`text-[10px] font-medium mt-0.5 ${
                      sug.withinPilotCoverage ? 'text-risk-low' : 'text-risk-medium'
                    }`}
                  >
                    {sug.withinPilotCoverage
                      ? 'Within 5-district pilot area'
                      : 'Outside pilot area (routing only)'}
                  </p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
