import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  Circle,
  ColorScheme,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { GeofenceZone, KidProfile, RouteMovementRecord } from '../types';
import { StoppingPointFlag } from '../utils/gpsStopDetector';
import {
  analyzeDeviceDirection,
  DeviceDirectionInsight,
  formatDistanceMeters,
  getEffectiveHysteresis,
  getKidGeofenceStatuses,
} from '../utils/gpsRadarEngine';
import { Battery, Compass, Flag, Navigation, Route as RouteIcon, ShieldCheck, X } from 'lucide-react';

export type GoogleMapTypeOption = 'roadmap' | 'satellite' | 'hybrid' | 'terrain';
export type WatchCameraMode = 'follow_selected' | 'watch_all' | 'free';

interface GoogleWatchMapLayerProps {
  apiKey: string;
  kids: KidProfile[];
  geofences: GeofenceZone[];
  selectedKidId: string;
  onSelectKid: (id: string) => void;
  trailsByKid: Record<string, RouteMovementRecord[]>;
  recordedWaypoints: RouteMovementRecord[];
  stoppingFlags: StoppingPointFlag[];
  activeWaypoint?: RouteMovementRecord | null;
  onSelectWaypoint?: (record: RouteMovementRecord) => void;
  showGeofences: boolean;
  showHistoryPath: boolean;
  showStopFlags: boolean;
  googleMapType: GoogleMapTypeOption;
  watchCameraMode: WatchCameraMode;
  onWatchCameraModeChange: (mode: WatchCameraMode) => void;
  isPickingGeofence?: boolean;
  onPickGeofenceLocation?: (lat: number, lng: number) => void;
  onEditGeofence?: (geofence: GeofenceZone) => void;
  focusTarget?: { lat: number; lng: number; zoom?: number; ts: number } | null;
  zoomControlSignal?: { delta: number; ts: number } | null;
  fitAllSignal?: number;
  routeRequestSignal?: { kidId: string; ts: number } | null;
  onApiUnavailable?: () => void;
}

interface DirectionalPolylineProps {
  path: google.maps.LatLngLiteral[];
  strokeColor: string;
  strokeOpacity?: number;
  strokeWeight?: number;
  dashed?: boolean;
  arrowMode?: 'repeat' | 'tip' | 'none';
  arrowColor?: string;
  arrowScale?: number;
  zIndex?: number;
}

const DirectionalPolyline: React.FC<DirectionalPolylineProps> = ({
  path,
  strokeColor,
  strokeOpacity = 0.85,
  strokeWeight = 3,
  dashed = false,
  arrowMode = 'none',
  arrowColor,
  arrowScale = 3,
  zIndex = 10,
}) => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const polyRef = useRef<google.maps.Polyline | null>(null);

  useEffect(() => {
    if (!map || !mapsLib || path.length < 2) return;

    const icons: google.maps.IconSequence[] = [];
    if (dashed) {
      icons.push({
        icon: {
          path: 'M 0,-1 0,1',
          strokeOpacity: strokeOpacity,
          strokeColor,
          scale: Math.max(2, strokeWeight),
        },
        offset: '0',
        repeat: '14px',
      });
    }

    if (arrowMode === 'repeat') {
      icons.push({
        icon: {
          path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
          scale: arrowScale,
          strokeColor: arrowColor || strokeColor,
          fillColor: arrowColor || strokeColor,
          fillOpacity: 1,
          strokeWeight: 1.5,
        },
        offset: '36px',
        repeat: '72px',
      });
    } else if (arrowMode === 'tip') {
      icons.push({
        icon: {
          path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
          scale: arrowScale,
          strokeColor: arrowColor || strokeColor,
          fillColor: arrowColor || strokeColor,
          fillOpacity: 1,
          strokeWeight: 1.5,
        },
        offset: '100%',
      });
    }

    const poly = new mapsLib.Polyline({
      path,
      geodesic: true,
      strokeColor,
      strokeOpacity: dashed ? 0 : strokeOpacity,
      strokeWeight,
      icons: icons.length > 0 ? icons : undefined,
      zIndex,
      map,
    });

    polyRef.current = poly;
    return () => {
      poly.setMap(null);
      polyRef.current = null;
    };
  }, [map, mapsLib, path, strokeColor, strokeOpacity, strokeWeight, dashed, arrowMode, arrowColor, arrowScale, zIndex]);

  return null;
};

interface DeviceWatchMarkerProps {
  kid: KidProfile;
  isSelected: boolean;
  direction: DeviceDirectionInsight;
  isInfoOpen: boolean;
  onSelect: () => void;
  onCloseInfo: () => void;
  onRequestRouteToKid: (kidId: string) => void;
  routeLoadingKidId: string | null;
}

const DeviceWatchMarker: React.FC<DeviceWatchMarkerProps> = ({
  kid,
  isSelected,
  direction,
  isInfoOpen,
  onSelect,
  onCloseInfo,
  onRequestRouteToKid,
  routeLoadingKidId,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const isRouting = routeLoadingKidId === kid.id;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: kid.currentLocation.lat, lng: kid.currentLocation.lng }}
        onClick={onSelect}
        zIndex={isSelected ? 100 : 50}
        title={`${kid.name} · ${direction.summaryText}`}
      >
        <div className="relative flex flex-col items-center select-none cursor-pointer group">
          {/* Rotating Directional Cone & Compass Arrowhead */}
          <div
            className="relative flex items-center justify-center"
            style={{ width: isSelected ? 54 : 46, height: isSelected ? 54 : 46 }}
          >
            {/* Outer Pulse Ring on Selected Device */}
            {isSelected && (
              <span className="absolute inset-0 rounded-full border-2 border-cyan-400/75 animate-ping" />
            )}

            {/* Rotating Heading Cone + Arrow */}
            <svg
              viewBox="0 0 64 64"
              className="absolute inset-0 w-full h-full pointer-events-none transition-transform duration-500 ease-out"
              style={{ transform: `rotate(${direction.headingDeg}deg)` }}
            >
              <defs>
                <linearGradient id={`cone-${kid.id}`} x1="50%" y1="0%" x2="50%" y2="100%">
                  <stop offset="0%" stopColor={kid.isOnline ? '#22d3ee' : '#fbbf24'} stopOpacity="0.65" />
                  <stop offset="100%" stopColor={kid.isOnline ? '#22d3ee' : '#fbbf24'} stopOpacity="0" />
                </linearGradient>
              </defs>
              {/* Forward Directional Cone */}
              <path d="M 32 2 L 45 28 L 19 28 Z" fill={`url(#cone-${kid.id})`} />
              {/* Sharp Forward Arrowhead */}
              <path
                d="M 32 1 L 38 12 L 32 9 L 26 12 Z"
                fill={kid.isOnline ? '#22d3ee' : '#fbbf24'}
                stroke="#020617"
                strokeWidth="1.2"
              />
            </svg>

            {/* Avatar Circle */}
            <div
              className={`relative rounded-full overflow-hidden border-2 shadow-xl transition-transform group-hover:scale-105 ${
                isSelected
                  ? 'w-9 h-9 border-indigo-400 ring-2 ring-cyan-400/60'
                  : 'w-8 h-8 border-slate-300 ring-1 ring-slate-900'
              }`}
            >
              <img
                src={kid.avatar}
                alt={kid.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            {/* Online/Offline Status Dot */}
            <span
              className={`absolute bottom-1 right-1 w-3 h-3 rounded-full border-2 border-slate-950 ${
                kid.isOnline ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
          </div>

          {/* Live Name + Direction Badge */}
          <div
            className={`mt-0.5 px-2 py-0.5 rounded-lg text-[10px] font-semibold shadow-lg border backdrop-blur-md whitespace-nowrap flex items-center gap-1 ${
              isSelected
                ? 'bg-indigo-950/95 text-white border-cyan-400/70'
                : 'bg-slate-950/92 text-slate-100 border-slate-700/90'
            }`}
          >
            <span>{kid.name.split(' ')[0]}</span>
            <span className="text-cyan-300 font-mono font-bold">
              {direction.compass} {direction.headingDeg}°
            </span>
            {direction.isMoving && (
              <span className="text-emerald-300 font-mono">{direction.speedKmH.toFixed(1)}km/h</span>
            )}
          </div>
        </div>
      </AdvancedMarker>

      {isInfoOpen && marker && (
        <InfoWindow anchor={marker} onCloseClick={onCloseInfo} maxWidth={290}>
          <div className="p-1 text-slate-900 space-y-2 min-w-[230px]">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
              <div className="flex items-center gap-2">
                <img
                  src={kid.avatar}
                  alt={kid.name}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border border-indigo-500"
                />
                <div>
                  <p className="font-bold text-xs text-slate-900 leading-tight">{kid.name}</p>
                  <p className="text-[10px] text-slate-500">{kid.deviceModel}</p>
                </div>
              </div>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                  kid.isOnline ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                }`}
              >
                {kid.isOnline ? 'LIVE WATCH' : 'MESH'}
              </span>
            </div>

            <div className="bg-slate-100 rounded-lg p-2 space-y-1 text-[11px]">
              <div className="flex items-center gap-1.5 font-semibold text-indigo-700">
                <Compass
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ transform: `rotate(${direction.headingDeg}deg)` }}
                />
                <span>{direction.summaryText}</span>
              </div>
              <p className="text-slate-600 text-[10px] truncate">{kid.currentLocation.address}</p>
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-600 pt-0.5">
                <span>
                  {kid.currentLocation.lat.toFixed(5)}°, {kid.currentLocation.lng.toFixed(5)}°
                </span>
                <span className="flex items-center gap-0.5 text-emerald-700 font-semibold">
                  <Battery className="w-3 h-3" />
                  {kid.batteryLevel}%
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={isRouting}
              onClick={() => onRequestRouteToKid(kid.id)}
              className="w-full py-1.5 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RouteIcon className="w-3.5 h-3.5" />
              <span>{isRouting ? 'Computing Road Route...' : 'Show Road Route to Device'}</span>
            </button>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface ActiveRoadRouteState {
  kidId: string;
  kidName: string;
  path: google.maps.LatLngLiteral[];
  distanceText: string;
  durationText: string;
}

const GoogleWatchMapInner: React.FC<Omit<GoogleWatchMapLayerProps, 'apiKey'>> = ({
  kids,
  geofences,
  selectedKidId,
  onSelectKid,
  trailsByKid,
  recordedWaypoints,
  stoppingFlags,
  activeWaypoint,
  onSelectWaypoint,
  showGeofences,
  showHistoryPath,
  showStopFlags,
  googleMapType,
  watchCameraMode,
  onWatchCameraModeChange,
  isPickingGeofence,
  onPickGeofenceLocation,
  onEditGeofence,
  focusTarget,
  zoomControlSignal,
  fitAllSignal,
  routeRequestSignal,
  onApiUnavailable,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const apiStatus = useApiLoadingStatus();

  const [openInfoKidId, setOpenInfoKidId] = useState<string | null>(null);
  const [routeLoadingKidId, setRouteLoadingKidId] = useState<string | null>(null);
  const [activeRoadRoute, setActiveRoadRoute] = useState<ActiveRoadRouteState | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  const selectedKid = kids.find((k) => k.id === selectedKidId) || kids[0];

  // Notify parent if Maps JS API fails to authenticate or load
  useEffect(() => {
    if (apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE) {
      onApiUnavailable?.();
    }
  }, [apiStatus, onApiUnavailable]);

  // Compute movement direction insights per device
  const directionByKid = useMemo(() => {
    const out: Record<string, DeviceDirectionInsight> = {};
    for (const k of kids) {
      const kWaypoints = recordedWaypoints.filter((w) => w.kidId === k.id);
      out[k.id] = analyzeDeviceDirection(k, geofences, kWaypoints);
    }
    return out;
  }, [kids, geofences, recordedWaypoints]);

  // Geofence containment statuses for selected kid
  const selectedGeofenceStatuses = useMemo(
    () => (selectedKid ? getKidGeofenceStatuses(selectedKid, geofences) : []),
    [selectedKid, geofences]
  );

  // Follow selected child OR fit all devices continuously in Watch All mode
  useEffect(() => {
    if (!map) return;
    if (watchCameraMode === 'watch_all' && kids.length > 0) {
      const bounds = new google.maps.LatLngBounds();
      for (const k of kids) {
        bounds.extend({ lat: k.currentLocation.lat, lng: k.currentLocation.lng });
      }
      map.fitBounds(bounds, { top: 75, right: 60, bottom: 90, left: 60 });
    } else if (watchCameraMode === 'follow_selected' && selectedKid) {
      map.panTo({ lat: selectedKid.currentLocation.lat, lng: selectedKid.currentLocation.lng });
    }
  }, [
    map,
    watchCameraMode,
    kids,
    selectedKid?.id,
    selectedKid?.currentLocation.lat,
    selectedKid?.currentLocation.lng,
  ]);

  // External focus target (e.g., clicking a Geofence card or timeline waypoint)
  useEffect(() => {
    if (!map || !focusTarget) return;
    map.panTo({ lat: focusTarget.lat, lng: focusTarget.lng });
    if (focusTarget.zoom) map.setZoom(focusTarget.zoom);
  }, [map, focusTarget]);

  // Active waypoint selection
  useEffect(() => {
    if (!map || !activeWaypoint) return;
    map.panTo({ lat: activeWaypoint.lat, lng: activeWaypoint.lng });
  }, [map, activeWaypoint?.id]);

  // External +/- zoom signals from parent toolbar
  useEffect(() => {
    if (!map || !zoomControlSignal) return;
    const current = map.getZoom() ?? 15;
    map.setZoom(Math.max(3, Math.min(20, current + zoomControlSignal.delta)));
  }, [map, zoomControlSignal]);

  // Fit-All signal from parent toolbar
  useEffect(() => {
    if (!map || !fitAllSignal) return;
    const bounds = new google.maps.LatLngBounds();
    let count = 0;
    for (const k of kids) {
      bounds.extend({ lat: k.currentLocation.lat, lng: k.currentLocation.lng });
      count++;
    }
    for (const g of geofences) {
      bounds.extend({ lat: g.lat, lng: g.lng });
      count++;
    }
    if (count > 0) {
      map.fitBounds(bounds, { top: 75, right: 60, bottom: 90, left: 60 });
    }
  }, [map, fitAllSignal]);

  // Compute road route to a device using Google Maps JS SDK Route.computeRoutes (non-legacy)
  const computeRouteToKid = useCallback(
    async (kidId: string) => {
      const targetKid = kids.find((k) => k.id === kidId);
      if (!targetKid) return;
      if (!routesLib || !map) {
        setRouteError('Google Routes library is still initializing.');
        return;
      }

      const homeZone = geofences.find((g) => g.type === 'home') || geofences[0];
      const origin = homeZone
        ? { lat: homeZone.lat, lng: homeZone.lng }
        : {
            lat: targetKid.currentLocation.lat - 0.008,
            lng: targetKid.currentLocation.lng - 0.008,
          };
      const destination = {
        lat: targetKid.currentLocation.lat,
        lng: targetKid.currentLocation.lng,
      };

      setRouteLoadingKidId(kidId);
      setRouteError(null);

      try {
        const res = await routesLib.Route.computeRoutes({
          origin,
          destination,
          travelMode: google.maps.TravelMode.DRIVING,
          fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'localizedValues'],
        });

        const primary = res.routes?.[0];
        if (!primary || !primary.path || primary.path.length === 0) {
          setRouteError('No drivable route found between Home and this device.');
          return;
        }

        const pathCoords: google.maps.LatLngLiteral[] = primary.path.map((pt) => ({
          lat: pt.lat,
          lng: pt.lng,
        }));

        const distanceText =
          primary.localizedValues?.distance ||
          (primary.distanceMeters ? formatDistanceMeters(primary.distanceMeters) : 'Computed');
        const mins = primary.durationMillis ? Math.max(1, Math.round(primary.durationMillis / 60000)) : null;
        const durationText =
          primary.localizedValues?.duration || (mins !== null ? `${mins} min` : 'Live ETA');

        setActiveRoadRoute({
          kidId: targetKid.id,
          kidName: targetKid.name,
          path: pathCoords,
          distanceText,
          durationText,
        });

        onWatchCameraModeChange('free');
        if (primary.viewport) {
          map.fitBounds(primary.viewport, { top: 75, right: 60, bottom: 90, left: 60 });
        }
      } catch (err) {
        setRouteError(
          err instanceof Error
            ? `Unable to load route data: ${err.message}`
            : 'Unable to load route data. Please check network or API quota.'
        );
      } finally {
        setRouteLoadingKidId(null);
      }
    },
    [kids, geofences, routesLib, map, onWatchCameraModeChange]
  );

  useEffect(() => {
    if (!routeRequestSignal) return;
    void computeRouteToKid(routeRequestSignal.kidId);
  }, [routeRequestSignal?.ts]);

  return (
    <div className="relative w-full h-full">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        defaultCenter={{
          lat: selectedKid?.currentLocation.lat ?? 37.772,
          lng: selectedKid?.currentLocation.lng ?? -122.422,
        }}
        defaultZoom={15}
        mapTypeId={googleMapType}
        colorScheme={googleMapType === 'roadmap' ? ColorScheme.DARK : undefined}
        gestureHandling="greedy"
        disableDefaultUI={true}
        clickableIcons={false}
        onDragstart={() => {
          if (watchCameraMode !== 'free') {
            onWatchCameraModeChange('free');
          }
        }}
        onClick={(ev) => {
          if (isPickingGeofence && onPickGeofenceLocation && ev.detail.latLng) {
            onPickGeofenceLocation(
              Number(ev.detail.latLng.lat.toFixed(6)),
              Number(ev.detail.latLng.lng.toFixed(6))
            );
          }
        }}
        className="w-full h-full"
        style={{ width: '100%', height: '100%' }}
      >
        {/* Safe Geofence Perimeters & Hysteresis Buffers */}
        {showGeofences &&
          geofences.map((gf) => {
            const isPaused = gf.isActive === false;
            const status = selectedGeofenceStatuses.find((s) => s.geofence.id === gf.id);
            const isInside = Boolean(status?.isInside);
            const color = isPaused
              ? '#64748b'
              : isInside
              ? '#10b981'
              : gf.type === 'home'
              ? '#6366f1'
              : gf.type === 'school'
              ? '#38bdf8'
              : '#a855f7';

            const hysteresisM = getEffectiveHysteresis(gf);

            return (
              <React.Fragment key={gf.id}>
                <Circle
                  center={{ lat: gf.lat, lng: gf.lng }}
                  radius={gf.radiusMeters}
                  strokeColor={color}
                  strokeOpacity={isPaused ? 0.4 : 0.85}
                  strokeWeight={isInside ? 2.5 : 1.8}
                  fillColor={color}
                  fillOpacity={isPaused ? 0.05 : isInside ? 0.16 : 0.1}
                  clickable={!isPickingGeofence}
                  onClick={() => {
                    if (!isPickingGeofence) onEditGeofence?.(gf);
                  }}
                />
                {!isPaused && (
                  <Circle
                    center={{ lat: gf.lat, lng: gf.lng }}
                    radius={gf.radiusMeters + hysteresisM}
                    strokeColor={color}
                    strokeOpacity={0.28}
                    strokeWeight={1}
                    fillOpacity={0}
                    clickable={false}
                  />
                )}
                <AdvancedMarker
                  position={{ lat: gf.lat, lng: gf.lng }}
                  onClick={() => {
                    if (!isPickingGeofence) onEditGeofence?.(gf);
                  }}
                  zIndex={15}
                >
                  <div className="px-2 py-0.5 rounded-md bg-slate-950/90 border border-slate-700/90 text-[10px] font-semibold text-slate-100 shadow-md flex items-center gap-1 cursor-pointer">
                    <ShieldCheck className="w-3 h-3 text-emerald-400 shrink-0" />
                    <span>
                      {gf.name} · {gf.radiusMeters}m
                    </span>
                  </div>
                </AdvancedMarker>
              </React.Fragment>
            );
          })}

        {/* Historical Breadcrumb Trails with Directional Flow Arrows */}
        {showHistoryPath &&
          (Object.entries(trailsByKid) as Array<[string, RouteMovementRecord[]]>).map(([kidId, records]) => {
            if (records.length < 2) return null;
            const isSelected = kidId === selectedKidId;
            const kidObj = kids.find((k) => k.id === kidId);
            const path = records.map((r) => ({ lat: r.lat, lng: r.lng }));
            const strokeColor = isSelected ? '#818cf8' : kidObj?.isOnline ? '#22d3ee' : '#fbbf24';

            return (
              <React.Fragment key={`gtrail-${kidId}`}>
                <DirectionalPolyline
                  path={path}
                  strokeColor={strokeColor}
                  strokeOpacity={isSelected ? 0.9 : 0.65}
                  strokeWeight={isSelected ? 3.5 : 2.5}
                  arrowMode="repeat"
                  arrowColor={isSelected ? '#a5b4fc' : '#22d3ee'}
                  arrowScale={isSelected ? 3.2 : 2.6}
                  zIndex={isSelected ? 25 : 18}
                />
                {records.slice(-12).map((pt) => {
                  const isWpActive = activeWaypoint?.id === pt.id;
                  return (
                    <AdvancedMarker
                      key={`gwp-${pt.id}`}
                      position={{ lat: pt.lat, lng: pt.lng }}
                      onClick={() => {
                        onSelectKid(kidId);
                        onSelectWaypoint?.(pt);
                      }}
                      zIndex={isWpActive ? 45 : 22}
                    >
                      <div
                        className={`rounded-full border border-slate-950 cursor-pointer transition-transform hover:scale-125 ${
                          isWpActive
                            ? 'w-3.5 h-3.5 bg-indigo-400 ring-2 ring-white'
                            : 'w-2 h-2 bg-cyan-300/90'
                        }`}
                        title={`${pt.locationName} · ${pt.timestamp}`}
                      />
                    </AdvancedMarker>
                  );
                })}
              </React.Fragment>
            );
          })}

        {/* Forward Travel Direction Vector Rays for Every Device */}
        {kids.map((kid) => {
          const dir = directionByKid[kid.id];
          if (!dir) return null;
          const color = kid.isOnline ? '#22d3ee' : '#fbbf24';
          return (
            <DirectionalPolyline
              key={`dir-ray-${kid.id}`}
              path={[
                { lat: kid.currentLocation.lat, lng: kid.currentLocation.lng },
                dir.forwardTarget,
              ]}
              strokeColor={color}
              strokeOpacity={dir.isMoving ? 0.95 : 0.55}
              strokeWeight={kid.id === selectedKidId ? 3 : 2.2}
              dashed={true}
              arrowMode="tip"
              arrowColor={color}
              arrowScale={4}
              zIndex={40}
            />
          );
        })}

        {/* Computed Google Routes API Road Path */}
        {activeRoadRoute && activeRoadRoute.path.length >= 2 && (
          <DirectionalPolyline
            path={activeRoadRoute.path}
            strokeColor="#10b981"
            strokeOpacity={0.95}
            strokeWeight={5}
            arrowMode="repeat"
            arrowColor="#ecfdf5"
            arrowScale={3.4}
            zIndex={60}
          />
        )}

        {/* Stopping Dwell Flags */}
        {showStopFlags &&
          stoppingFlags.map((flag) => (
            <AdvancedMarker
              key={`gstop-${flag.id}`}
              position={{ lat: flag.lat, lng: flag.lng }}
              zIndex={35}
              title={`Stopped at ${flag.locationName} (${flag.dwellLabel})`}
            >
              <div className="px-2 py-0.5 rounded-md bg-rose-950/95 border border-rose-500 text-rose-100 text-[10px] font-bold shadow-lg flex items-center gap-1">
                <Flag className="w-3 h-3 text-rose-400" />
                <span>STOP · {flag.dwellLabel}</span>
              </div>
            </AdvancedMarker>
          ))}

        {/* Child Device Live Watch & Direction Markers */}
        {kids.map((kid) => {
          const dir = directionByKid[kid.id] || analyzeDeviceDirection(kid, geofences, []);
          return (
            <DeviceWatchMarker
              key={kid.id}
              kid={kid}
              isSelected={kid.id === selectedKidId}
              direction={dir}
              isInfoOpen={openInfoKidId === kid.id}
              onSelect={() => {
                onSelectKid(kid.id);
                setOpenInfoKidId((prev) => (prev === kid.id ? null : kid.id));
              }}
              onCloseInfo={() => setOpenInfoKidId(null)}
              onRequestRouteToKid={(id) => void computeRouteToKid(id)}
              routeLoadingKidId={routeLoadingKidId}
            />
          );
        })}
      </GoogleMap>

      {/* Active Road Route Summary Banner */}
      {activeRoadRoute && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 bg-emerald-950/95 border border-emerald-400/60 text-emerald-100 px-3.5 py-2 rounded-xl shadow-2xl flex items-center gap-3 text-xs backdrop-blur-md">
          <Navigation className="w-4 h-4 text-emerald-400 shrink-0" />
          <div>
            <span className="font-bold text-white">Route to {activeRoadRoute.kidName}:</span>{' '}
            <span className="font-mono text-emerald-300 font-semibold">
              {activeRoadRoute.distanceText} · {activeRoadRoute.durationText}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveRoadRoute(null)}
            className="p-1 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-300 cursor-pointer"
            aria-label="Clear road route"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {routeError && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 bg-amber-950/95 border border-amber-500/50 text-amber-100 px-3.5 py-2 rounded-xl shadow-xl text-xs flex items-center gap-2">
          <span>{routeError}</span>
          <button
            type="button"
            onClick={() => setRouteError(null)}
            className="text-amber-300 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

export const GoogleWatchMapLayer: React.FC<GoogleWatchMapLayerProps> = ({ apiKey, ...rest }) => {
  if (!apiKey) return null;

  return (
    <APIProvider apiKey={apiKey} libraries={['marker', 'routes', 'geometry']}>
      <GoogleWatchMapInner {...rest} />
    </APIProvider>
  );
};
