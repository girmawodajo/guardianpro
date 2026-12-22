import React, { useState, useMemo, useEffect, useRef } from 'react';
import { KidProfile, GeofenceZone, LocationPoint, RouteMovementRecord } from '../types';
import { detectStoppingPoints, StoppingPointFlag } from '../utils/gpsStopDetector';
import {
  latLngToViewport,
  viewportToLatLng,
  latLngToWorldPx,
  worldPxToLatLng,
  metersPerPixelAtLat,
  getMapTiles,
  computeScaleBar,
  computeBoundsZoom,
  getKidGeofenceStatuses,
  getEffectiveHysteresis,
  analyzeDeviceDirection,
  DeviceDirectionInsight,
  formatDistanceMeters,
  classifySignalQuality,
} from '../utils/gpsRadarEngine';
import {
  GoogleWatchMapLayer,
  GoogleMapTypeOption,
  WatchCameraMode,
} from './GoogleWatchMapLayer';
import {
  MapPin,
  Navigation,
  Layers,
  ShieldCheck,
  Zap,
  Battery,
  Route,
  Compass,
  Radio,
  Crosshair,
  Maximize2,
  Minimize2,
  Flag,
  Clock,
  ZoomIn,
  ZoomOut,
  LocateFixed,
  Target,
  Activity,
  Eye,
  ArrowUp,
} from 'lucide-react';

interface InteractiveMapProps {
  kids: KidProfile[];
  geofences: GeofenceZone[];
  selectedKidId: string;
  onSelectKid: (id: string) => void;
  locationHistory: LocationPoint[];
  recordedWaypoints?: RouteMovementRecord[];
  activeWaypoint?: RouteMovementRecord | null;
  onSelectWaypoint?: (record: RouteMovementRecord) => void;
  autoRecordGps?: boolean;
  onToggleAutoRecordGps?: () => void;
  onCaptureAllDevicesGps?: () => void;
  isSimulating: boolean;
  onToggleSimulation: () => void;
  onAddGeofenceClick: () => void;
  onPickGeofenceLocation?: (lat: number, lng: number) => void;
  onEditGeofence?: (geofence: GeofenceZone) => void;
  isPickingGeofence?: boolean;
  onTogglePickGeofence?: (active: boolean) => void;
  focusTarget?: { lat: number; lng: number; zoom?: number; ts: number } | null;
  onUseRealLocation?: () => void;
  usingRealLocation?: boolean;
}

export const InteractiveMap: React.FC<InteractiveMapProps> = ({
  kids,
  geofences,
  selectedKidId,
  onSelectKid,
  recordedWaypoints = [],
  activeWaypoint,
  onSelectWaypoint,
  autoRecordGps = true,
  onToggleAutoRecordGps,
  onCaptureAllDevicesGps,
  isSimulating,
  onToggleSimulation,
  onAddGeofenceClick,
  onPickGeofenceLocation,
  onEditGeofence,
  isPickingGeofence = false,
  onTogglePickGeofence,
  focusTarget,
  onUseRealLocation,
  usingRealLocation,
}) => {
  const selectedKid = kids.find((k) => k.id === selectedKidId) || kids[0];

  const [mapsApiKey, setMapsApiKey] = useState<string>(
    () => (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || ''
  );
  const [googleMapUnavailable, setGoogleMapUnavailable] = useState(false);
  const [mapEngine, setMapEngine] = useState<'google' | 'radar'>(() =>
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY ? 'google' : 'radar'
  );
  const [googleMapType, setGoogleMapType] = useState<GoogleMapTypeOption>('roadmap');
  const [mapStyle, setMapStyle] = useState<'streets' | 'satellite'>('streets');
  const [isFullWatch, setIsFullWatch] = useState(false);
  const [watchCameraMode, setWatchCameraMode] = useState<WatchCameraMode>('follow_selected');
  const [zoomControlSignal, setZoomControlSignal] = useState<{ delta: number; ts: number } | null>(null);
  const [fitAllSignal, setFitAllSignal] = useState<number>(0);
  const [routeRequestSignal, setRouteRequestSignal] = useState<{ kidId: string; ts: number } | null>(null);

  const [showGeofences, setShowGeofences] = useState(true);
  const [showHistoryPath, setShowHistoryPath] = useState(true);
  const [showStopFlags, setShowStopFlags] = useState(true);
  const [showAllDeviceTrails, setShowAllDeviceTrails] = useState(true);
  const [followSelected, setFollowSelected] = useState(true);
  const [radarSweepEnabled, setRadarSweepEnabled] = useState(true);
  const [selectedStopFlag, setSelectedStopFlag] = useState<StoppingPointFlag | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [failedTiles, setFailedTiles] = useState<Record<string, boolean>>({});

  // Resolve Google Maps API key from backend config if not exposed via VITE_ prefix
  useEffect(() => {
    if (mapsApiKey) return;
    let cancelled = false;
    fetch('/api/maps/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.apiKey) {
          setMapsApiKey(String(data.apiKey));
          setMapEngine('google');
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [mapsApiKey]);

  // Allow Esc key to exit Full Watch fullscreen command mode
  useEffect(() => {
    if (!isFullWatch) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullWatch(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullWatch]);

  const useGoogleMapActive = Boolean(mapsApiKey) && !googleMapUnavailable && mapEngine === 'google';

  // Web Mercator viewport state (for Radar Map fallback mode)
  const mapViewportRef = useRef<HTMLDivElement | null>(null);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 800, h: 480 });
  const [center, setCenter] = useState<{ lat: number; lng: number }>(() => ({
    lat: selectedKid?.currentLocation.lat ?? 37.772,
    lng: selectedKid?.currentLocation.lng ?? -122.422,
  }));
  const [zoom, setZoom] = useState<number>(15);
  const [hoverCoord, setHoverCoord] = useState<{ lat: number; lng: number } | null>(null);

  // Dragging refs
  const dragStateRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    startCenter: { lat: number; lng: number };
  } | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 10000);
    return () => clearInterval(t);
  }, []);

  // Measure responsive canvas container so tiles & SVG projection stay 1:1
  useEffect(() => {
    const el = mapViewportRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(320, Math.round(entry.contentRect.width));
        const h = Math.max(280, Math.round(entry.contentRect.height));
        setViewportSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [isFullWatch]);

  // Follow selected child OR fit all devices on Radar fallback
  useEffect(() => {
    if (watchCameraMode === 'watch_all' && kids.length > 0) {
      const fitted = computeBoundsZoom(
        kids.map((k) => ({ lat: k.currentLocation.lat, lng: k.currentLocation.lng })),
        viewportSize.w,
        viewportSize.h,
        90
      );
      setCenter({ lat: fitted.centerLat, lng: fitted.centerLng });
      setZoom(fitted.zoom);
      return;
    }
    if ((followSelected || watchCameraMode === 'follow_selected') && selectedKid) {
      setCenter({
        lat: selectedKid.currentLocation.lat,
        lng: selectedKid.currentLocation.lng,
      });
    }
  }, [
    followSelected,
    watchCameraMode,
    kids,
    selectedKidId,
    selectedKid?.currentLocation.lat,
    selectedKid?.currentLocation.lng,
    viewportSize.w,
    viewportSize.h,
  ]);

  // Focus on externally requested waypoint or geofence
  useEffect(() => {
    if (!focusTarget) return;
    setFollowSelected(false);
    setWatchCameraMode('free');
    setCenter({ lat: focusTarget.lat, lng: focusTarget.lng });
    if (focusTarget.zoom) setZoom(focusTarget.zoom);
  }, [focusTarget]);

  // Also center on active waypoint when selected from timeline
  useEffect(() => {
    if (!activeWaypoint) return;
    setFollowSelected(false);
    setWatchCameraMode('free');
    setCenter({ lat: activeWaypoint.lat, lng: activeWaypoint.lng });
  }, [activeWaypoint?.id]);

  // Filter recorded GPS waypoints either for all devices or only selected device
  const visibleWaypoints = useMemo(() => {
    const base = showAllDeviceTrails
      ? recordedWaypoints
      : recordedWaypoints.filter((r) => r.kidId === selectedKidId);
    return [...base].reverse();
  }, [recordedWaypoints, showAllDeviceTrails, selectedKidId]);

  const stoppingFlags = useMemo(() => {
    const scoped = showAllDeviceTrails
      ? recordedWaypoints
      : recordedWaypoints.filter((r) => r.kidId === selectedKidId);
    return detectStoppingPoints(scoped, nowMs);
  }, [recordedWaypoints, showAllDeviceTrails, selectedKidId, nowMs]);

  const selectedKidWaypoints = useMemo(() => {
    return recordedWaypoints.filter((r) => r.kidId === selectedKidId);
  }, [recordedWaypoints, selectedKidId]);

  const latestSelectedRecord = selectedKidWaypoints[0];

  const directionByKid = useMemo(() => {
    const map: Record<string, DeviceDirectionInsight> = {};
    for (const k of kids) {
      const kWaypoints = recordedWaypoints.filter((w) => w.kidId === k.id);
      map[k.id] = analyzeDeviceDirection(k, geofences, kWaypoints);
    }
    return map;
  }, [kids, geofences, recordedWaypoints]);

  const selectedDirection =
    directionByKid[selectedKid?.id] ||
    (selectedKid ? analyzeDeviceDirection(selectedKid, geofences, selectedKidWaypoints) : null);

  const selectedKidAccuracy = useMemo(() => {
    if (!selectedKid) return 8;
    if (selectedKid.currentLocation.accuracyMeters) return selectedKid.currentLocation.accuracyMeters;
    if (!selectedKid.isOnline) return selectedKid.offlineTracking?.accuracyMeters || 24;
    return latestSelectedRecord?.accuracyMeters || 6;
  }, [selectedKid, latestSelectedRecord]);

  const selectedSignalQuality =
    latestSelectedRecord?.signalQuality || classifySignalQuality(selectedKidAccuracy, selectedKid?.isOnline ?? true);

  const selectedGeofenceStatuses = useMemo(
    () => (selectedKid ? getKidGeofenceStatuses(selectedKid, geofences) : []),
    [selectedKid, geofences]
  );

  const primaryZoneStatus = useMemo(() => {
    const insideAssigned = selectedGeofenceStatuses.find((s) => s.isAssigned && s.isActive && s.isInside);
    if (insideAssigned) return insideAssigned;
    return selectedGeofenceStatuses.find((s) => s.isAssigned && s.isActive) || selectedGeofenceStatuses[0] || null;
  }, [selectedGeofenceStatuses]);

  const mpp = useMemo(() => metersPerPixelAtLat(center.lat, zoom), [center.lat, zoom]);
  const scaleBar = useMemo(() => computeScaleBar(center.lat, zoom, 128), [center.lat, zoom]);

  const mapTiles = useMemo(
    () => getMapTiles(center.lat, center.lng, zoom, viewportSize.w, viewportSize.h, mapStyle),
    [center.lat, center.lng, zoom, viewportSize.w, viewportSize.h, mapStyle]
  );

  const getPx = (lat: number, lng: number) =>
    latLngToViewport(lat, lng, center.lat, center.lng, zoom, viewportSize.w, viewportSize.h);

  const handleFitAll = () => {
    setFollowSelected(false);
    setWatchCameraMode('watch_all');
    setFitAllSignal((n) => n + 1);
    const pts: Array<{ lat: number; lng: number }> = [
      ...kids.map((k) => ({ lat: k.currentLocation.lat, lng: k.currentLocation.lng })),
      ...geofences.map((g) => ({ lat: g.lat, lng: g.lng })),
      ...visibleWaypoints.slice(-30).map((w) => ({ lat: w.lat, lng: w.lng })),
    ];
    const fitted = computeBoundsZoom(pts, viewportSize.w, viewportSize.h, 80);
    setCenter({ lat: fitted.centerLat, lng: fitted.centerLng });
    setZoom(fitted.zoom);
  };

  const handleRecenterSelected = () => {
    if (!selectedKid) return;
    setFollowSelected(true);
    setWatchCameraMode('follow_selected');
    setCenter({ lat: selectedKid.currentLocation.lat, lng: selectedKid.currentLocation.lng });
    setZoom((z) => Math.max(15, z));
  };

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 1 : -1;
    setZoom((prev) => Math.max(11, Math.min(19, prev + delta)));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Do not hijack clicks on floating overlay buttons
    if ((e.target as HTMLElement).closest('button')) return;
    dragStateRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      startCenter: { ...center },
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = mapViewportRef.current?.getBoundingClientRect();
    if (rect) {
      const vx = e.clientX - rect.left;
      const vy = e.clientY - rect.top;
      setHoverCoord(viewportToLatLng(vx, vy, center.lat, center.lng, zoom, viewportSize.w, viewportSize.h));
    }

    const drag = dragStateRef.current;
    if (!drag?.active) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      drag.moved = true;
      setFollowSelected(false);
    }

    if (drag.moved) {
      const startWorld = latLngToWorldPx(drag.startCenter.lat, drag.startCenter.lng, zoom);
      const nextGeo = worldPxToLatLng(startWorld.x - dx, startWorld.y - dy, zoom);
      setCenter(nextGeo);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    dragStateRef.current = null;
    if (!drag || drag.moved) return;

    if (isPickingGeofence && onPickGeofenceLocation && mapViewportRef.current) {
      const rect = mapViewportRef.current.getBoundingClientRect();
      const vx = e.clientX - rect.left;
      const vy = e.clientY - rect.top;
      const picked = viewportToLatLng(vx, vy, center.lat, center.lng, zoom, viewportSize.w, viewportSize.h);
      onPickGeofenceLocation(Number(picked.lat.toFixed(6)), Number(picked.lng.toFixed(6)));
    }
  };

  const getActivityColor = (activity: RouteMovementRecord['activity']) => {
    switch (activity) {
      case 'walking':
        return '#34d399';
      case 'driving':
        return '#fbbf24';
      case 'cycling':
        return '#38bdf8';
      default:
        return '#94a3b8';
    }
  };

  // Group chronological trails per kid
  const trailsByKid = useMemo(() => {
    const map: Record<string, RouteMovementRecord[]> = {};
    for (const wp of visibleWaypoints) {
      if (!map[wp.kidId]) map[wp.kidId] = [];
      map[wp.kidId].push(wp);
    }
    return map;
  }, [visibleWaypoints]);

  // Selected kid's SVG coordinates for Radar Sweep center
  const selectedKidPx = selectedKid
    ? getPx(selectedKid.currentLocation.lat, selectedKid.currentLocation.lng)
    : { x: viewportSize.w / 2, y: viewportSize.h / 2 };

  return (
    <div
      className={
        isFullWatch
          ? 'fixed inset-0 z-50 bg-slate-950 flex flex-col overflow-hidden'
          : 'bg-slate-900/95 rounded-2xl border border-slate-800 shadow-2xl overflow-hidden flex flex-col'
      }
    >
      {/* Top Map & Watch Access Toolbar */}
      <div className="p-3 sm:p-4 bg-slate-950/95 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-emerald-400 font-semibold text-xs px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
            <Radio className={`w-3.5 h-3.5 ${isSimulating || usingRealLocation || autoRecordGps ? 'animate-pulse' : ''}`} />
            <span>{useGoogleMapActive ? 'GOOGLE LIVE WATCH' : 'GPS RADAR'}</span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {kids.map((kid) => {
              const dir = directionByKid[kid.id];
              return (
                <button
                  key={kid.id}
                  type="button"
                  onClick={() => {
                    onSelectKid(kid.id);
                    setFollowSelected(true);
                    setWatchCameraMode('follow_selected');
                  }}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    selectedKidId === kid.id
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                      : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <img
                    src={kid.avatar}
                    alt={kid.name}
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 rounded-full object-cover"
                  />
                  <span>{kid.name.split(' ')[0]}</span>
                  {dir && (
                    <span className="text-[10px] font-mono text-cyan-200 flex items-center gap-0.5">
                      <ArrowUp
                        className="w-2.5 h-2.5"
                        style={{ transform: `rotate(${dir.headingDeg}deg)` }}
                      />
                      {dir.compass}
                    </span>
                  )}
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${kid.isOnline ? 'bg-emerald-400' : 'bg-amber-400'}`}
                    title={kid.isOnline ? 'GPS Online' : 'Offline Mesh'}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Watch All Devices vs Lock Selected */}
          <button
            type="button"
            onClick={() => {
              if (watchCameraMode === 'watch_all') {
                handleRecenterSelected();
              } else {
                handleFitAll();
              }
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all border cursor-pointer ${
              watchCameraMode === 'watch_all'
                ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50'
                : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700'
            }`}
            title="Watch all devices simultaneously on map"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{watchCameraMode === 'watch_all' ? 'Watching All' : 'Watch All'}</span>
          </button>

          {onUseRealLocation && (
            <button
              type="button"
              onClick={onUseRealLocation}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all border cursor-pointer ${
                usingRealLocation
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
              title="Lock live hardware GPS coordinates with continuous watchPosition"
            >
              <Crosshair className={`w-3.5 h-3.5 ${usingRealLocation ? 'animate-spin' : ''}`} />
              <span>{usingRealLocation ? 'Live Watch ON' : 'Hardware Watch'}</span>
            </button>
          )}

          {onToggleAutoRecordGps && (
            <button
              type="button"
              onClick={onToggleAutoRecordGps}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all border cursor-pointer ${
                autoRecordGps
                  ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
                  : 'bg-slate-800/80 text-slate-400 border-slate-700 hover:bg-slate-700'
              }`}
              title="Continuously log Kalman-filtered GPS coordinates"
            >
              <Radio className={`w-3.5 h-3.5 ${autoRecordGps ? 'animate-pulse text-emerald-400' : ''}`} />
              <span>{autoRecordGps ? 'Auto-Log ON' : 'Auto-Log'}</span>
            </button>
          )}

          {onCaptureAllDevicesGps && (
            <button
              type="button"
              onClick={onCaptureAllDevicesGps}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/35 transition cursor-pointer"
              title="Pin all devices right now"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Pin All</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleSimulation}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              isSimulating
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
            }`}
          >
            <Zap className={`w-3.5 h-3.5 ${isSimulating ? 'animate-bounce' : ''}`} />
            <span>{isSimulating ? 'Simulating' : 'Simulate'}</span>
          </button>

          {/* Map Engine & Google Map Layer Switcher */}
          <div className="flex items-center bg-slate-800/80 rounded-lg p-0.5 border border-slate-700">
            {mapsApiKey && !googleMapUnavailable ? (
              <>
                {(
                  [
                    { id: 'roadmap', label: 'Google Map' },
                    { id: 'satellite', label: 'Satellite' },
                    { id: 'hybrid', label: 'Hybrid' },
                    { id: 'terrain', label: 'Terrain' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setMapEngine('google');
                      setGoogleMapType(opt.id);
                    }}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium transition cursor-pointer ${
                      mapEngine === 'google' && googleMapType === opt.id
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setMapEngine('radar')}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition cursor-pointer ${
                    mapEngine === 'radar' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Radar
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setMapStyle('streets')}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition cursor-pointer ${
                    mapStyle === 'streets' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Radar Map
                </button>
                <button
                  type="button"
                  onClick={() => setMapStyle('satellite')}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition cursor-pointer ${
                    mapStyle === 'satellite' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Satellite
                </button>
              </>
            )}
          </div>

          {/* Full Watch Fullscreen Command Button */}
          <button
            type="button"
            onClick={() => setIsFullWatch((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
              isFullWatch
                ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-400/50'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-400/50'
            }`}
            title={isFullWatch ? 'Exit Full Watch Mode (Esc)' : 'Open Full Watch Command View on Map'}
          >
            {isFullWatch ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{isFullWatch ? 'Exit Full Watch' : 'Full Watch'}</span>
          </button>
        </div>
      </div>

      {/* Live Precision Telemetry & Direction of Travel HUD Strip */}
      {selectedKid && selectedDirection && (
        <div className="px-3 sm:px-4 py-2 bg-slate-900/95 border-b border-slate-800/90 grid grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
          <div className="flex items-center gap-2 bg-slate-950/70 border border-slate-800/80 rounded-lg px-2.5 py-1.5 min-w-0">
            <LocateFixed className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <span className="text-slate-400 block leading-none text-[10px]">Target Coordinates</span>
              <span className="font-mono font-semibold text-slate-100 truncate block mt-0.5">
                {selectedKid.currentLocation.lat.toFixed(5)}°, {selectedKid.currentLocation.lng.toFixed(5)}°
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-slate-950/70 border border-slate-800/80 rounded-lg px-2.5 py-1.5 min-w-0">
            <Activity className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <span className="text-slate-400 block leading-none text-[10px]">Kalman Accuracy &amp; Signal</span>
              <span className="font-mono font-semibold text-emerald-300 truncate block mt-0.5">
                ±{selectedKidAccuracy} m · {selectedSignalQuality}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-slate-950/70 border border-cyan-500/30 rounded-lg px-2.5 py-1.5 min-w-0">
            <div className="w-6 h-6 rounded-full bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center shrink-0">
              <ArrowUp
                className="w-3.5 h-3.5 text-cyan-300 transition-transform duration-300"
                style={{ transform: `rotate(${selectedDirection.headingDeg}deg)` }}
              />
            </div>
            <div className="min-w-0">
              <span className="text-slate-400 block leading-none text-[10px]">Device Direction &amp; Velocity</span>
              <span
                className="font-semibold text-cyan-200 truncate block mt-0.5"
                title={selectedDirection.summaryText}
              >
                {selectedDirection.summaryText}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-slate-950/70 border border-slate-800/80 rounded-lg px-2.5 py-1.5 min-w-0">
            <ShieldCheck
              className={`w-3.5 h-3.5 shrink-0 ${
                primaryZoneStatus?.isInside ? 'text-emerald-400' : 'text-amber-400'
              }`}
            />
            <div className="min-w-0">
              <span className="text-slate-400 block leading-none text-[10px]">Geofence Perimeter Lock</span>
              <span
                className={`font-semibold truncate block mt-0.5 ${
                  primaryZoneStatus?.isInside ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {primaryZoneStatus
                  ? primaryZoneStatus.isInside
                    ? `Inside ${primaryZoneStatus.geofence.name} (${formatDistanceMeters(
                        Math.abs(primaryZoneStatus.signedEdgeMeters)
                      )} margin)`
                    : `${formatDistanceMeters(primaryZoneStatus.signedEdgeMeters)} from ${
                        primaryZoneStatus.geofence.name
                      }`
                  : 'No assigned zones'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Main Interactive Map Container (Google Maps Live Watch OR Tactical Radar Fallback) */}
      <div
        ref={mapViewportRef}
        onWheel={useGoogleMapActive ? undefined : handleWheelZoom}
        onPointerDown={useGoogleMapActive ? undefined : handlePointerDown}
        onPointerMove={useGoogleMapActive ? undefined : handlePointerMove}
        onPointerUp={useGoogleMapActive ? undefined : handlePointerUp}
        onPointerLeave={
          useGoogleMapActive
            ? undefined
            : () => {
                dragStateRef.current = null;
                setHoverCoord(null);
              }
        }
        className={`relative w-full ${
          isFullWatch ? 'flex-1 min-h-0' : 'h-[400px] sm:h-[500px]'
        } overflow-hidden select-none touch-none ${
          isPickingGeofence
            ? 'cursor-crosshair'
            : dragStateRef.current?.moved
            ? 'cursor-grabbing'
            : 'cursor-grab'
        }`}
        style={{ backgroundColor: mapStyle === 'satellite' ? '#060a14' : '#070c17' }}
      >
        {useGoogleMapActive ? (
          <GoogleWatchMapLayer
            apiKey={mapsApiKey}
            kids={kids}
            geofences={geofences}
            selectedKidId={selectedKidId}
            onSelectKid={onSelectKid}
            trailsByKid={trailsByKid}
            recordedWaypoints={recordedWaypoints}
            stoppingFlags={stoppingFlags}
            activeWaypoint={activeWaypoint}
            onSelectWaypoint={onSelectWaypoint}
            showGeofences={showGeofences}
            showHistoryPath={showHistoryPath}
            showStopFlags={showStopFlags}
            googleMapType={googleMapType}
            watchCameraMode={watchCameraMode}
            onWatchCameraModeChange={(m) => {
              setWatchCameraMode(m);
              setFollowSelected(m === 'follow_selected');
            }}
            isPickingGeofence={isPickingGeofence}
            onPickGeofenceLocation={onPickGeofenceLocation}
            onEditGeofence={onEditGeofence}
            focusTarget={focusTarget}
            zoomControlSignal={zoomControlSignal}
            fitAllSignal={fitAllSignal}
            routeRequestSignal={routeRequestSignal}
            onApiUnavailable={() => {
              setGoogleMapUnavailable(true);
              setMapEngine('radar');
            }}
          />
        ) : (
          <>
            {/* Raster Web Mercator Tile Layer */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              {mapTiles.map((tile) =>
                failedTiles[tile.key] ? null : (
                  <img
                    key={tile.key}
                    src={tile.url}
                    alt=""
                    referrerPolicy="no-referrer"
                    draggable={false}
                    onError={() => setFailedTiles((prev) => ({ ...prev, [tile.key]: true }))}
                    style={{
                      position: 'absolute',
                      left: `${tile.left}px`,
                      top: `${tile.top}px`,
                      width: '256px',
                      height: '256px',
                      opacity: mapStyle === 'satellite' ? 0.65 : 0.78,
                      filter:
                        mapStyle === 'satellite'
                          ? 'contrast(1.08) saturate(0.88)'
                          : 'invert(0.92) hue-rotate(180deg) brightness(0.92) contrast(1.08) saturate(0.6)',
                    }}
                  />
                )
              )}
              {/* Tactical contrast veil */}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    mapStyle === 'satellite'
                      ? 'radial-gradient(circle at center, rgba(6,10,20,0.22) 0%, rgba(4,8,16,0.58) 100%)'
                      : 'radial-gradient(circle at center, rgba(7,12,23,0.18) 0%, rgba(5,9,18,0.48) 100%)',
                }}
              />
            </div>
          </>
        )}

        {/* Pick Geofence Mode Banner */}
        {isPickingGeofence && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 bg-indigo-600/95 text-white px-4 py-2 rounded-xl border border-indigo-300/60 shadow-xl flex items-center gap-3 text-xs font-semibold">
            <Crosshair className="w-4 h-4 animate-pulse shrink-0" />
            <span>
              Click anywhere on the Radar to set Geofence Center
              {hoverCoord ? ` (${hoverCoord.lat.toFixed(5)}°, ${hoverCoord.lng.toFixed(5)}°)` : ''}
            </span>
            {onTogglePickGeofence && (
              <button
                type="button"
                onClick={() => onTogglePickGeofence(false)}
                className="px-2 py-0.5 rounded bg-slate-950/60 hover:bg-slate-950 text-[11px] cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        )}

        {/* Active Selected Waypoint Telemetry Card */}
        {activeWaypoint && !isPickingGeofence && (
          <div className="absolute top-3 left-3 z-20 bg-slate-950/92 backdrop-blur-md border border-indigo-500/40 rounded-xl px-3.5 py-2.5 text-xs shadow-xl max-w-[270px]">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="font-semibold text-indigo-300 flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5" />
                <span>Waypoint Lock</span>
              </span>
              <span className="text-[10px] font-mono text-slate-400">{activeWaypoint.timestamp}</span>
            </div>
            <p className="text-white font-semibold truncate">{activeWaypoint.locationName}</p>
            <div className="flex items-center gap-3 mt-1 text-[11px] font-mono tabular-nums text-slate-300">
              <span>{activeWaypoint.speedKmH} km/h</span>
              <span>±{activeWaypoint.accuracyMeters}m</span>
              <span>{activeWaypoint.batteryLevel}% Bat</span>
            </div>
          </div>
        )}

        {/* Selected Stopping Point Dwell Tooltip */}
        {selectedStopFlag && !isPickingGeofence && (
          <div className="absolute top-3 right-3 z-30 bg-slate-950/95 backdrop-blur-md border border-rose-500/45 rounded-xl px-3.5 py-2.5 text-xs shadow-xl max-w-[270px]">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="font-semibold text-rose-300 flex items-center gap-1.5">
                <Flag className="w-3.5 h-3.5" />
                <span>Stop Dwell Point</span>
              </span>
              <button
                type="button"
                onClick={() => setSelectedStopFlag(null)}
                className="text-[10px] text-slate-400 hover:text-white cursor-pointer"
              >
                Dismiss
              </button>
            </div>
            <p className="text-white font-semibold truncate">{selectedStopFlag.locationName}</p>
            <div className="flex flex-wrap items-center gap-2.5 mt-1 text-[11px] font-mono tabular-nums text-slate-300">
              <span className="text-rose-300 font-bold flex items-center gap-1">
                <Clock className="w-3 h-3" />
                Stayed {selectedStopFlag.dwellLabel}
              </span>
              <span>
                {selectedStopFlag.arrivedTime} – {selectedStopFlag.departedTime}
              </span>
            </div>
          </div>
        )}

        {/* Top-Right Zoom & Radar Control Rail */}
        <div className="absolute top-3 right-3 z-20 flex flex-col gap-1.5">
          {selectedStopFlag ? null : (
            <>
              <button
                type="button"
                onClick={() => {
                  if (useGoogleMapActive) {
                    setZoomControlSignal({ delta: 1, ts: Date.now() });
                  } else {
                    setZoom((z) => Math.min(19, z + 1));
                  }
                }}
                className="w-8 h-8 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center backdrop-blur-md cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (useGoogleMapActive) {
                    setZoomControlSignal({ delta: -1, ts: Date.now() });
                  } else {
                    setZoom((z) => Math.max(11, z - 1));
                  }
                }}
                className="w-8 h-8 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center backdrop-blur-md cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleRecenterSelected}
                className={`w-8 h-8 rounded-lg border flex items-center justify-center backdrop-blur-md cursor-pointer ${
                  followSelected || watchCameraMode === 'follow_selected'
                    ? 'bg-indigo-600/90 text-white border-indigo-400/60'
                    : 'bg-slate-900/90 hover:bg-slate-800 text-slate-300 border-slate-700'
                }`}
                title="Follow & center on selected child"
              >
                <Target className="w-4 h-4" />
              </button>
              {!useGoogleMapActive && (
                <button
                  type="button"
                  onClick={() => setRadarSweepEnabled((v) => !v)}
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center backdrop-blur-md cursor-pointer ${
                    radarSweepEnabled
                      ? 'bg-cyan-600/25 text-cyan-300 border-cyan-500/50'
                      : 'bg-slate-900/90 text-slate-400 border-slate-700'
                  }`}
                  title="Toggle tactical radar sweep"
                >
                  <Radio className="w-4 h-4" />
                </button>
              )}
            </>
          )}
        </div>

        {/* Interactive SVG Geospatial Overlay (shown in Radar Map fallback mode) */}
        {!useGoogleMapActive && (
        <svg viewBox={`0 0 ${viewportSize.w} ${viewportSize.h}`} className="w-full h-full relative z-10">
          <defs>
            <pattern id="radar-grid-fine" width="48" height="48" patternUnits="userSpaceOnUse">
              <path d="M 48 0 L 0 0 0 48" fill="none" stroke="rgba(148, 163, 184, 0.08)" strokeWidth="1" />
            </pattern>
            <linearGradient id="radar-sweep-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
            </linearGradient>
            <marker
              id="trail-arrow-head"
              viewBox="0 0 10 10"
              refX="6"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#22d3ee" />
            </marker>
          </defs>

          {/* Subtle Fallback & Tactical Grid */}
          <rect width={viewportSize.w} height={viewportSize.h} fill="url(#radar-grid-fine)" />

          {/* Geodesic Distance Rings Centered on Selected Kid (100m, 250m, 500m) */}
          {radarSweepEnabled && selectedKid && (
            <g className="pointer-events-none">
              {[100, 250, 500].map((ringM) => {
                const ringR = ringM / mpp;
                if (ringR < 16 || ringR > Math.max(viewportSize.w, viewportSize.h)) return null;
                return (
                  <g key={`ring-${ringM}`}>
                    <circle
                      cx={selectedKidPx.x}
                      cy={selectedKidPx.y}
                      r={ringR}
                      fill="none"
                      stroke="rgba(34, 211, 238, 0.18)"
                      strokeWidth="1"
                      strokeDasharray="3 5"
                    />
                    <text
                      x={selectedKidPx.x + 4}
                      y={selectedKidPx.y - ringR + 10}
                      fill="rgba(103, 232, 249, 0.6)"
                      fontSize="9"
                      fontFamily="monospace"
                    >
                      {ringM}m
                    </text>
                  </g>
                );
              })}

              {/* Rotating Radar Sweep Wedge */}
              <g transform={`translate(${selectedKidPx.x}, ${selectedKidPx.y})`}>
                <g>
                  <animateTransform
                    attributeName="transform"
                    type="rotate"
                    from="0 0 0"
                    to="360 0 0"
                    dur="6s"
                    repeatCount="indefinite"
                  />
                  <path
                    d={`M 0 0 L ${Math.min(220, 250 / mpp)} -42 A ${Math.min(220, 250 / mpp)} ${Math.min(
                      220,
                      250 / mpp
                    )} 0 0 1 ${Math.min(220, 250 / mpp)} 42 Z`}
                    fill="url(#radar-sweep-grad)"
                    opacity="0.45"
                  />
                  <line
                    x1="0"
                    y1="0"
                    x2={Math.min(220, 250 / mpp)}
                    y2="0"
                    stroke="rgba(34, 211, 238, 0.45)"
                    strokeWidth="1.2"
                  />
                </g>
              </g>
            </g>
          )}

          {/* True-Scale Geofence Perimeters + Hysteresis Rings */}
          {showGeofences &&
            geofences.map((gf) => {
              const pt = getPx(gf.lat, gf.lng);
              const rPx = Math.max(8, gf.radiusMeters / mpp);
              const hysteresisM = getEffectiveHysteresis(gf);
              const bufferRPx = (gf.radiusMeters + hysteresisM) / mpp;
              const isPaused = gf.isActive === false;

              const statusForSelected = selectedGeofenceStatuses.find((s) => s.geofence.id === gf.id);
              const isSelectedInside = Boolean(statusForSelected?.isInside);
              const isInBuffer = Boolean(statusForSelected?.inHysteresisBand);
              const isAssignedToSelected = Boolean(statusForSelected?.isAssigned);

              const strokeColor = isPaused
                ? '#64748b'
                : isSelectedInside
                ? '#10b981'
                : isInBuffer
                ? '#f59e0b'
                : gf.type === 'home'
                ? '#6366f1'
                : gf.type === 'school'
                ? '#38bdf8'
                : '#a855f7';

              const fillColor = isPaused
                ? 'rgba(100, 116, 139, 0.06)'
                : isSelectedInside
                ? 'rgba(16, 185, 129, 0.14)'
                : isInBuffer
                ? 'rgba(245, 158, 11, 0.14)'
                : gf.type === 'home'
                ? 'rgba(99, 102, 241, 0.10)'
                : gf.type === 'school'
                ? 'rgba(56, 189, 248, 0.10)'
                : 'rgba(168, 85, 247, 0.10)';

              return (
                <g
                  key={gf.id}
                  onClick={(e) => {
                    if (isPickingGeofence) return;
                    e.stopPropagation();
                    onEditGeofence?.(gf);
                  }}
                  className={onEditGeofence && !isPickingGeofence ? 'cursor-pointer' : ''}
                >
                  {/* Hysteresis Anti-Jitter Outer Ring */}
                  {!isPaused && bufferRPx - rPx >= 2 && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={bufferRPx}
                      fill="none"
                      stroke={strokeColor}
                      strokeOpacity="0.35"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                  )}

                  {/* Primary True-Scale Geofence Perimeter */}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={rPx}
                    fill={fillColor}
                    stroke={strokeColor}
                    strokeWidth={isSelectedInside ? '2.2' : '1.6'}
                    strokeDasharray={isPaused ? '4 4' : '6 3'}
                  />

                  {/* Center Anchor Pin */}
                  <circle cx={pt.x} cy={pt.y} r="4" fill={strokeColor} stroke="#0f172a" strokeWidth="1.5" />

                  {/* Geofence Badge */}
                  <g transform={`translate(${pt.x}, ${pt.y - rPx - 10})`}>
                    <rect
                      x="-74"
                      y="-11"
                      width="148"
                      height="20"
                      rx="6"
                      fill="rgba(15, 23, 42, 0.92)"
                      stroke={strokeColor}
                      strokeOpacity="0.65"
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="2"
                      textAnchor="middle"
                      fill="#f8fafc"
                      fontSize="9.5"
                      fontWeight="600"
                    >
                      {gf.name.slice(0, 16)} · {gf.radiusMeters}m{' '}
                      {isPaused ? '· OFF' : isAssignedToSelected && isSelectedInside ? '· IN' : ''}
                    </text>
                  </g>
                </g>
              );
            })}

          {/* Full Recorded GPS Route Trails Per Device */}
          {showHistoryPath &&
            (Object.entries(trailsByKid) as Array<[string, RouteMovementRecord[]]>).map(([kidId, kidRecords]) => {
              if (kidRecords.length === 0) return null;
              const isSelected = kidId === selectedKidId;
              const trailPts = kidRecords.map((pt) => getPx(pt.lat, pt.lng));
              const polylineStr = trailPts.map((p) => `${p.x},${p.y}`).join(' ');
              const kidObj = kids.find((k) => k.id === kidId);
              const strokeCol = isSelected ? '#818cf8' : kidObj?.isOnline ? '#22d3ee' : '#fbbf24';

              return (
                <g key={`trail-${kidId}`} opacity={isSelected ? 1 : 0.7}>
                  {trailPts.length > 1 && (
                    <polyline
                      fill="none"
                      stroke={strokeCol}
                      strokeWidth={isSelected ? '3' : '2'}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray={isSelected ? 'none' : '4 4'}
                      markerMid="url(#trail-arrow-head)"
                      markerEnd="url(#trail-arrow-head)"
                      points={polylineStr}
                    />
                  )}
                  {kidRecords.map((pt, idx) => {
                    const coord = trailPts[idx];
                    const isWaypointActive = activeWaypoint?.id === pt.id;
                    const color = getActivityColor(pt.activity);
                    return (
                      <g
                        key={pt.id}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectKid(kidId);
                          onSelectWaypoint?.(pt);
                        }}
                      >
                        {isWaypointActive && (
                          <circle
                            cx={coord.x}
                            cy={coord.y}
                            r="12"
                            fill="rgba(129, 140, 248, 0.25)"
                            stroke="#a5b4fc"
                            strokeWidth="2"
                          />
                        )}
                        <circle
                          cx={coord.x}
                          cy={coord.y}
                          r={isWaypointActive ? '5.5' : isSelected ? '3.8' : '2.8'}
                          fill={color}
                          stroke="#0f172a"
                          strokeWidth="1.2"
                        />
                      </g>
                    );
                  })}
                </g>
              );
            })}

          {/* Stopping Point Dwell Flags */}
          {showStopFlags &&
            stoppingFlags.map((flag) => {
              const coord = getPx(flag.lat, flag.lng);
              const isFlagSelected = selectedStopFlag?.id === flag.id;
              return (
                <g
                  key={flag.id}
                  transform={`translate(${coord.x}, ${coord.y})`}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectKid(flag.kidId);
                    setSelectedStopFlag(isFlagSelected ? null : flag);
                  }}
                >
                  {flag.isCurrentlyStopped && (
                    <circle
                      cx="0"
                      cy="0"
                      r="14"
                      fill="rgba(244, 63, 94, 0.16)"
                      stroke="rgba(244, 63, 94, 0.55)"
                      strokeWidth="1.2"
                      strokeDasharray="3 2"
                    />
                  )}
                  <circle
                    cx="0"
                    cy="0"
                    r={isFlagSelected ? '7' : '5.5'}
                    fill="#f43f5e"
                    stroke="#0f172a"
                    strokeWidth="1.6"
                  />
                  <line x1="0" y1="0" x2="0" y2="-22" stroke="#fda4af" strokeWidth="1.8" />
                  <path d="M 0 -22 L 15 -17 L 0 -12 Z" fill="#f43f5e" stroke="#ffe4e6" strokeWidth="0.6" />
                  <g transform="translate(0, -34)">
                    <rect
                      x="-42"
                      y="-9"
                      width="84"
                      height="17"
                      rx="5"
                      fill={isFlagSelected ? '#881337' : 'rgba(15, 23, 42, 0.94)'}
                      stroke="#f43f5e"
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="2.5"
                      textAnchor="middle"
                      fill="#ffe4e6"
                      fontSize="9"
                      fontWeight="700"
                    >
                      STOP · {flag.dwellLabel}
                    </text>
                  </g>
                </g>
              );
            })}

          {/* Forward Direction Vector Rays for Every Device */}
          {kids.map((kid) => {
            const dir = directionByKid[kid.id];
            if (!dir) return null;
            const start = getPx(kid.currentLocation.lat, kid.currentLocation.lng);
            const end = getPx(dir.forwardTarget.lat, dir.forwardTarget.lng);
            return (
              <line
                key={`radar-ray-${kid.id}`}
                x1={start.x}
                y1={start.y}
                x2={end.x}
                y2={end.y}
                stroke={kid.isOnline ? '#22d3ee' : '#fbbf24'}
                strokeWidth={kid.id === selectedKidId ? '2.5' : '1.8'}
                strokeDasharray="6 4"
                markerEnd="url(#trail-arrow-head)"
                opacity={dir.isMoving ? 0.9 : 0.5}
              />
            );
          })}

          {/* Child Device Live Radar Markers + Accuracy Uncertainty Halos + Heading Vectors */}
          {kids.map((kid) => {
            const pos = getPx(kid.currentLocation.lat, kid.currentLocation.lng);
            const isSelected = kid.id === selectedKidId;
            const accMeters =
              kid.currentLocation.accuracyMeters ||
              (kid.isOnline ? 6 : kid.offlineTracking?.accuracyMeters || 24);
            const accRadiusPx = Math.max(18, Math.min(120, accMeters / mpp));
            const dir = directionByKid[kid.id];
            const heading = dir?.headingDeg ?? kid.currentLocation.headingDeg ?? 0;

            return (
              <g
                key={kid.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                onClick={(e) => {
                  if (isPickingGeofence) return;
                  e.stopPropagation();
                  onSelectKid(kid.id);
                }}
                className="cursor-pointer"
              >
                {/* True-Scale GNSS Uncertainty Halo */}
                <circle
                  cx="0"
                  cy="0"
                  r={accRadiusPx}
                  fill={kid.isOnline ? 'rgba(56, 189, 248, 0.08)' : 'rgba(245, 158, 11, 0.10)'}
                  stroke={kid.isOnline ? 'rgba(56, 189, 248, 0.4)' : 'rgba(245, 158, 11, 0.45)'}
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />

                {/* Directional Heading Vector Cone */}
                <g transform={`rotate(${heading})`}>
                  <path d="M 0 -20 L -7 -36 L 0 -31 L 7 -36 Z" fill="#22d3ee" opacity="0.95" />
                </g>

                {isSelected && (
                  <circle cx="0" cy="0" r="26" fill="none" stroke="#818cf8" strokeWidth="1.8" opacity="0.55">
                    <animate attributeName="r" from="18" to="34" dur="2.2s" repeatCount="indefinite" />
                    <animate attributeName="opacity" from="0.7" to="0" dur="2.2s" repeatCount="indefinite" />
                  </circle>
                )}

                <circle
                  cx="0"
                  cy="0"
                  r={isSelected ? '18' : '14'}
                  fill={isSelected ? '#4f46e5' : '#1e293b'}
                  stroke={isSelected ? '#a5b4fc' : '#64748b'}
                  strokeWidth="2.4"
                />

                <foreignObject
                  x={isSelected ? '-14' : '-11'}
                  y={isSelected ? '-14' : '-11'}
                  width={isSelected ? '28' : '22'}
                  height={isSelected ? '28' : '22'}
                >
                  <img
                    src={kid.avatar}
                    alt={kid.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover pointer-events-none border border-white/80"
                  />
                </foreignObject>

                {/* Live Online/Offline Status Dot */}
                <circle
                  cx={isSelected ? 13 : 10}
                  cy={isSelected ? -13 : -10}
                  r="4"
                  fill={kid.isOnline ? '#10b981' : '#f59e0b'}
                  stroke="#0f172a"
                  strokeWidth="1.5"
                />

                <g transform="translate(0, 23)">
                  <rect
                    x="-54"
                    y="0"
                    width="108"
                    height="18"
                    rx="6"
                    fill={isSelected ? '#312e81' : '#0f172a'}
                    stroke={isSelected ? '#6366f1' : '#334155'}
                    strokeWidth="1"
                  />
                  <text x="0" y="12" textAnchor="middle" fill="#ffffff" fontSize="9.2" fontWeight="600">
                    {kid.name.split(' ')[0]} · {dir?.compass || 'N'} {heading}° · {(dir?.speedKmH ?? 0).toFixed(1)}k
                  </text>
                </g>
              </g>
            );
          })}
        </svg>
        )}

        {/* Bottom-Left Metric Scale Bar & Selected Child Summary */}
        <div className="absolute bottom-3 left-3 z-20 flex flex-col gap-2 max-w-xs">
          {/* Dynamic Web Mercator Scale Bar */}
          <div className="inline-flex items-center gap-2 bg-slate-950/90 backdrop-blur-md px-2.5 py-1 rounded-lg border border-slate-700/80 text-[10px] font-mono text-slate-300 w-fit">
            <div className="flex flex-col items-start">
              <div
                className="h-1.5 border-x border-b border-cyan-400"
                style={{ width: `${scaleBar.widthPx}px` }}
              />
            </div>
            <span className="font-semibold text-cyan-300">{scaleBar.label}</span>
            <span className="text-slate-500">Z{Math.round(zoom)}</span>
          </div>

          {selectedKid && (
            <div className="hidden sm:block bg-slate-900/95 backdrop-blur-md p-3 rounded-xl border border-slate-700/80">
              <div className="flex items-center gap-2.5">
                <img
                  src={selectedKid.avatar}
                  alt={selectedKid.name}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover ring-1 ring-indigo-400/60 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h4 className="font-display font-bold text-white text-xs truncate">
                      {selectedKid.name}
                    </h4>
                    {selectedKid.isOnline ? (
                      <span className="text-[10px] font-medium text-emerald-400 shrink-0">· GPS Live</span>
                    ) : (
                      <span className="text-[10px] font-medium text-amber-300 shrink-0">
                        · Offline Mesh (±{selectedKidAccuracy}m)
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5 truncate">
                    <MapPin className="w-3 h-3 text-indigo-400 shrink-0" />
                    <span className="truncate">{selectedKid.currentLocation.address}</span>
                  </p>
                </div>
              </div>

              <div className="mt-2 pt-2 border-t border-slate-800 flex items-center justify-between gap-3 text-[10px] text-slate-300 font-mono tabular-nums">
                <div className="flex items-center gap-1">
                  <Battery className="w-3 h-3 text-emerald-400" />
                  <span>{selectedKid.batteryLevel}%</span>
                </div>
                <span className="text-slate-400 truncate">{selectedKid.currentLocation.lastUpdated}</span>
              </div>
            </div>
          )}
        </div>

        {/* Bottom-Right Map Action Controls */}
        <div className="absolute bottom-3 right-3 z-20 flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5">
            {onTogglePickGeofence && (
              <button
                type="button"
                onClick={() => onTogglePickGeofence(!isPickingGeofence)}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all border cursor-pointer whitespace-nowrap ${
                  isPickingGeofence
                    ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                    : 'bg-slate-900/90 hover:bg-slate-800 text-cyan-300 border-cyan-500/40'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>{isPickingGeofence ? 'Tap Map Center...' : 'Pick Zone on Map'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onAddGeofenceClick}
              className="flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-2 rounded-xl text-xs font-semibold transition-all border border-indigo-400/30 cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Add Safe Zone</span>
            </button>
          </div>

          <div className="flex flex-wrap justify-end gap-1.5">
            <button
              type="button"
              onClick={handleFitAll}
              className="px-2.5 py-1.5 rounded-lg border text-[11px] font-medium backdrop-blur-md flex items-center gap-1.5 transition cursor-pointer bg-slate-900/85 hover:bg-slate-800 text-emerald-300 border-emerald-500/40"
              title="Zoom map to fit all family devices, zones, and trails"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Fit All</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAllDeviceTrails(!showAllDeviceTrails)}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium backdrop-blur-md flex items-center gap-1.5 transition cursor-pointer ${
                showAllDeviceTrails
                  ? 'bg-slate-800/90 text-cyan-300 border-cyan-500/40'
                  : 'bg-slate-900/85 text-slate-400 border-slate-700'
              }`}
            >
              <Route className="w-3.5 h-3.5" />
              <span>{showAllDeviceTrails ? 'All Devices' : 'Selected'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowGeofences(!showGeofences)}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium backdrop-blur-md flex items-center gap-1.5 transition cursor-pointer ${
                showGeofences
                  ? 'bg-slate-800/90 text-indigo-300 border-indigo-500/40'
                  : 'bg-slate-900/85 text-slate-400 border-slate-700'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="tabular-nums">Zones ({geofences.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setShowStopFlags(!showStopFlags)}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium backdrop-blur-md flex items-center gap-1.5 transition cursor-pointer ${
                showStopFlags
                  ? 'bg-rose-950/75 text-rose-200 border-rose-500/45'
                  : 'bg-slate-900/85 text-slate-400 border-slate-700'
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              <span className="tabular-nums">Stops ({stoppingFlags.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setShowHistoryPath(!showHistoryPath)}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium backdrop-blur-md flex items-center gap-1.5 transition cursor-pointer ${
                showHistoryPath
                  ? 'bg-slate-800/90 text-indigo-300 border-indigo-500/40'
                  : 'bg-slate-900/85 text-slate-400 border-slate-700'
              }`}
            >
              <Route className="w-3.5 h-3.5" />
              <span>Trail ({visibleWaypoints.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Live Multi-Device Watch & Travel Direction Strip */}
      <div className="p-3 bg-slate-950/95 border-t border-slate-800 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2 font-semibold text-slate-200">
            <Compass className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>Live Watch Telemetry &amp; Device Travel Direction ({kids.length} devices)</span>
          </div>
          <span className="text-[10px] text-slate-400">
            {useGoogleMapActive
              ? 'Powered by Google Maps Platform · Map & Route tracking active'
              : 'Real-time Web Mercator Radar · Vector heading projection active'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
          {kids.map((kid) => {
            const dir = directionByKid[kid.id] || analyzeDeviceDirection(kid, geofences, []);
            const isSel = kid.id === selectedKidId;
            return (
              <div
                key={`watch-card-${kid.id}`}
                onClick={() => {
                  onSelectKid(kid.id);
                  setFollowSelected(true);
                  setWatchCameraMode('follow_selected');
                }}
                className={`p-2.5 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2.5 ${
                  isSel
                    ? 'bg-indigo-950/45 border-cyan-500/50'
                    : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative shrink-0">
                    <img
                      src={kid.avatar}
                      alt={kid.name}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover border border-indigo-400/60"
                    />
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-slate-950 ${
                        kid.isOnline ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-white truncate">{kid.name}</span>
                      <span className="text-[10px] font-mono text-emerald-300">{kid.batteryLevel}%</span>
                    </div>
                    <div className="flex items-center gap-1 text-[11px] text-cyan-300 font-medium truncate">
                      <ArrowUp
                        className="w-3 h-3 shrink-0 transition-transform duration-300"
                        style={{ transform: `rotate(${dir.headingDeg}deg)` }}
                      />
                      <span className="truncate">{dir.summaryText}</span>
                    </div>
                    <p className="text-[10px] text-slate-400 truncate">{kid.currentLocation.address}</p>
                  </div>
                </div>

                {useGoogleMapActive && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectKid(kid.id);
                      setRouteRequestSignal({ kidId: kid.id, ts: Date.now() });
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-200 border border-emerald-500/40 text-[10px] font-semibold shrink-0 flex items-center gap-1 cursor-pointer"
                    title="Compute Google Maps road directions to this device"
                  >
                    <Route className="w-3 h-3" />
                    <span>Route</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
