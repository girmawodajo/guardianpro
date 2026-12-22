import { GeofenceZone, KidProfile, RouteMovementRecord, SafetyAlert } from '../types';

const EARTH_RADIUS_METERS = 6371000;
const TILE_SIZE = 256;
const MAX_MERCATOR_LAT = 85.05112878;

export function clampLat(lat: number): number {
  return Math.max(-MAX_MERCATOR_LAT, Math.min(MAX_MERCATOR_LAT, lat));
}

export function normalizeLng(lng: number): number {
  let wrapped = ((lng + 180) % 360 + 360) % 360 - 180;
  if (wrapped === -180 && lng > 0) wrapped = 180;
  return wrapped;
}

/**
 * Exact spherical Web Mercator world pixel coordinates for a lat/lng at zoom z.
 */
export function latLngToWorldPx(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const safeLat = clampLat(lat);
  const sinLat = Math.sin((safeLat * Math.PI) / 180);
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const x = ((normalizeLng(lng) + 180) / 360) * scale;
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

/**
 * Inverse Web Mercator world pixels -> lat/lng at zoom z.
 */
export function worldPxToLatLng(worldX: number, worldY: number, zoom: number): { lat: number; lng: number } {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lng = (worldX / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * worldY) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return {
    lat: clampLat(lat),
    lng: normalizeLng(lng),
  };
}

/**
 * Converts geographic coordinates to SVG/viewport pixels given viewport center, zoom, and dimensions.
 */
export function latLngToViewport(
  lat: number,
  lng: number,
  centerLat: number,
  centerLng: number,
  zoom: number,
  width: number,
  height: number
): { x: number; y: number } {
  const worldPt = latLngToWorldPx(lat, lng, zoom);
  const centerPt = latLngToWorldPx(centerLat, centerLng, zoom);
  return {
    x: width / 2 + (worldPt.x - centerPt.x),
    y: height / 2 + (worldPt.y - centerPt.y),
  };
}

/**
 * Converts SVG/viewport pixels back into geographic coordinates (used for map-click geofencing & cursor telemetry).
 */
export function viewportToLatLng(
  vx: number,
  vy: number,
  centerLat: number,
  centerLng: number,
  zoom: number,
  width: number,
  height: number
): { lat: number; lng: number } {
  const centerPt = latLngToWorldPx(centerLat, centerLng, zoom);
  const worldX = centerPt.x + (vx - width / 2);
  const worldY = centerPt.y + (vy - height / 2);
  return worldPxToLatLng(worldX, worldY, zoom);
}

/**
 * Exact ground resolution (meters per pixel) at a given latitude & Web Mercator zoom.
 */
export function metersPerPixelAtLat(lat: number, zoom: number): number {
  const rad = (clampLat(lat) * Math.PI) / 180;
  return (156543.03392 * Math.cos(rad)) / Math.pow(2, zoom);
}

export interface MapTileDescriptor {
  key: string;
  url: string;
  x: number;
  y: number;
  z: number;
  left: number;
  top: number;
}

/**
 * Computes raster map tiles intersecting the current viewport for Esri World Street Map (dark-radar styled) or Esri World Imagery.
 */
export function getMapTiles(
  centerLat: number,
  centerLng: number,
  zoom: number,
  width: number,
  height: number,
  style: 'streets' | 'satellite'
): MapTileDescriptor[] {
  const z = Math.max(2, Math.min(19, Math.round(zoom)));
  const centerWorld = latLngToWorldPx(centerLat, centerLng, z);
  const topLeftWorldX = centerWorld.x - width / 2;
  const topLeftWorldY = centerWorld.y - height / 2;
  const bottomRightWorldX = centerWorld.x + width / 2;
  const bottomRightWorldY = centerWorld.y + height / 2;

  const numTiles = Math.pow(2, z);
  const minTx = Math.floor(topLeftWorldX / TILE_SIZE);
  const maxTx = Math.floor(bottomRightWorldX / TILE_SIZE);
  const minTy = Math.max(0, Math.floor(topLeftWorldY / TILE_SIZE));
  const maxTy = Math.min(numTiles - 1, Math.floor(bottomRightWorldY / TILE_SIZE));

  const tiles: MapTileDescriptor[] = [];
  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      const wrappedTx = ((tx % numTiles) + numTiles) % numTiles;
      const left = tx * TILE_SIZE - topLeftWorldX;
      const top = ty * TILE_SIZE - topLeftWorldY;
      const url =
        style === 'satellite'
          ? `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${ty}/${wrappedTx}`
          : `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${ty}/${wrappedTx}`;

      tiles.push({
        key: `${style}-${z}-${tx}-${ty}`,
        url,
        x: wrappedTx,
        y: ty,
        z,
        left,
        top,
      });
    }
  }
  return tiles;
}

/**
 * Computes a clean round metric scale bar width and label for the current latitude & zoom.
 */
export function computeScaleBar(lat: number, zoom: number, maxPx = 128): { widthPx: number; label: string; meters: number } {
  const mpp = Math.max(0.05, metersPerPixelAtLat(lat, zoom));
  const candidates = [25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000, 25000, 50000];
  let chosen = candidates[0];
  for (const c of candidates) {
    if (c / mpp <= maxPx) {
      chosen = c;
    } else {
      break;
    }
  }
  const widthPx = Math.max(32, Math.round(chosen / mpp));
  const label = chosen >= 1000 ? `${chosen / 1000} km` : `${chosen} m`;
  return { widthPx, label, meters: chosen };
}

/**
 * Estimates optimal Web Mercator zoom level to fit a bounding box inside viewport.
 */
export function computeBoundsZoom(
  points: Array<{ lat: number; lng: number }>,
  width: number,
  height: number,
  paddingPx = 90
): { centerLat: number; centerLng: number; zoom: number } {
  if (points.length === 0) {
    return { centerLat: 37.772, centerLng: -122.422, zoom: 14 };
  }
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const centerLat = (minLat + maxLat) / 2;
  const centerLng = (minLng + maxLng) / 2;

  if (Math.abs(maxLat - minLat) < 0.0005 && Math.abs(maxLng - minLng) < 0.0005) {
    return { centerLat, centerLng, zoom: 16 };
  }

  const availW = Math.max(120, width - paddingPx * 2);
  const availH = Math.max(120, height - paddingPx * 2);

  for (let z = 18; z >= 10; z -= 0.5) {
    const p1 = latLngToWorldPx(maxLat, minLng, z);
    const p2 = latLngToWorldPx(minLat, maxLng, z);
    const dx = Math.abs(p2.x - p1.x);
    const dy = Math.abs(p2.y - p1.y);
    if (dx <= availW && dy <= availH) {
      return { centerLat, centerLng, zoom: Math.round(z) };
    }
  }
  return { centerLat, centerLng, zoom: 10 };
}

/**
 * Exact WGS-84 Haversine distance in meters.
 */
export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

/**
 * True initial geodesic bearing in degrees (0 = N, 90 = E, 180 = S, 270 = W).
 */
export function bearingDegrees(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const dLambda = ((lng2 - lng1) * Math.PI) / 180;
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  const deg = (Math.atan2(y, x) * 180) / Math.PI;
  return (deg + 360) % 360;
}

export function compassLabel(deg?: number): string {
  if (deg === undefined || Number.isNaN(deg)) return 'N/A';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(((deg % 360) / 45)) % 8];
}

export function compassFullLabel(deg?: number): string {
  if (deg === undefined || Number.isNaN(deg)) return 'Unknown';
  const dirs = ['North', 'Northeast', 'East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest'];
  return dirs[Math.round(((deg % 360) / 45)) % 8];
}

export function formatDistanceMeters(meters: number): string {
  const abs = Math.abs(meters);
  if (abs < 1000) return `${Math.round(abs)} m`;
  return `${(abs / 1000).toFixed(2)} km`;
}

/**
 * Projects a destination point along a geodesic bearing (degrees) by distanceMeters.
 */
export function projectPointAtBearing(
  lat: number,
  lng: number,
  bearingDeg: number,
  distanceMeters: number
): { lat: number; lng: number } {
  const phi1 = (lat * Math.PI) / 180;
  const lambda1 = (lng * Math.PI) / 180;
  const theta = (bearingDeg * Math.PI) / 180;
  const delta = distanceMeters / EARTH_RADIUS_METERS;

  const sinPhi2 = Math.sin(phi1) * Math.cos(delta) + Math.cos(phi1) * Math.sin(delta) * Math.cos(theta);
  const phi2 = Math.asin(Math.max(-1, Math.min(1, sinPhi2)));
  const y = Math.sin(theta) * Math.sin(delta) * Math.cos(phi1);
  const x = Math.cos(delta) - Math.sin(phi1) * Math.sin(phi2);
  const lambda2 = lambda1 + Math.atan2(y, x);

  return {
    lat: clampLat((phi2 * 180) / Math.PI),
    lng: normalizeLng((lambda2 * 180) / Math.PI),
  };
}

export interface DeviceDirectionInsight {
  headingDeg: number;
  compass: string;
  cardinalFull: string;
  speedKmH: number;
  isMoving: boolean;
  forwardTarget: { lat: number; lng: number };
  towardZoneName?: string;
  towardZoneDistanceMeters?: number;
  summaryText: string;
}

/**
 * Computes each device's live movement direction, forward projection coordinate, and target safe zone alignment.
 */
export function analyzeDeviceDirection(
  kid: KidProfile,
  geofences: GeofenceZone[],
  kidWaypoints: RouteMovementRecord[] = []
): DeviceDirectionInsight {
  let headingDeg = kid.currentLocation.headingDeg;
  if (headingDeg === undefined || Number.isNaN(headingDeg)) {
    const latestWithHeading = kidWaypoints.find((w) => w.headingDeg !== undefined);
    if (latestWithHeading?.headingDeg !== undefined) {
      headingDeg = latestWithHeading.headingDeg;
    } else if (kidWaypoints.length >= 2) {
      const prev = kidWaypoints[1];
      const curr = kidWaypoints[0];
      headingDeg = Math.round(bearingDegrees(prev.lat, prev.lng, curr.lat, curr.lng));
    } else {
      headingDeg = 0;
    }
  }
  headingDeg = ((Math.round(headingDeg) % 360) + 360) % 360;

  const speedKmH = kid.currentLocation.speedKmH ?? kidWaypoints[0]?.speedKmH ?? 0;
  const isMoving = speedKmH >= 0.6;
  const compass = compassLabel(headingDeg);
  const cardinalFull = compassFullLabel(headingDeg);

  // Project forward ray proportional to speed (90m when slow/stationary, up to 320m when driving)
  const projectionMeters = Math.max(95, Math.min(320, Math.round(95 + speedKmH * 14)));
  const forwardTarget = projectPointAtBearing(
    kid.currentLocation.lat,
    kid.currentLocation.lng,
    headingDeg,
    projectionMeters
  );

  let towardZoneName: string | undefined;
  let towardZoneDistanceMeters: number | undefined;
  let bestScore = Infinity;

  for (const gf of geofences) {
    if (gf.isActive === false) continue;
    const dist = haversineMeters(kid.currentLocation.lat, kid.currentLocation.lng, gf.lat, gf.lng);
    if (dist <= 35) continue;
    const brgToZone = bearingDegrees(kid.currentLocation.lat, kid.currentLocation.lng, gf.lat, gf.lng);
    const diff = Math.abs(((brgToZone - headingDeg + 540) % 360) - 180);
    if (diff <= 50 && dist < bestScore) {
      bestScore = dist;
      towardZoneName = gf.name;
      towardZoneDistanceMeters = Math.round(dist);
    }
  }

  const summaryText = isMoving
    ? towardZoneName && towardZoneDistanceMeters !== undefined
      ? `Heading ${compass} (${headingDeg}°) toward ${towardZoneName} · ${formatDistanceMeters(towardZoneDistanceMeters)}`
      : `Heading ${cardinalFull} (${headingDeg}°) at ${speedKmH.toFixed(1)} km/h`
    : `Stationary · Facing ${compass} (${headingDeg}°)`;

  return {
    headingDeg,
    compass,
    cardinalFull,
    speedKmH,
    isMoving,
    forwardTarget,
    towardZoneName,
    towardZoneDistanceMeters,
    summaryText,
  };
}

export function classifySignalQuality(
  accuracyMeters: number,
  isOnline: boolean
): NonNullable<RouteMovementRecord['signalQuality']> {
  if (!isOnline) return accuracyMeters <= 25 ? 'Wi-Fi/BLE Assist' : 'Coarse Cell';
  if (accuracyMeters <= 8) return 'RTK/GNSS High';
  if (accuracyMeters <= 28) return 'Standard GPS';
  if (accuracyMeters <= 75) return 'Wi-Fi/BLE Assist';
  return 'Coarse Cell';
}

export interface GpsKalmanState {
  lat: number;
  lng: number;
  variance: number;
  lastTimestampMs: number;
}

export interface FilteredGpsFix {
  lat: number;
  lng: number;
  accuracyMeters: number;
  speedKmH: number;
  headingDeg?: number;
  signalQuality: NonNullable<RouteMovementRecord['signalQuality']>;
  isFilteredOutlier: boolean;
  nextState: GpsKalmanState;
}

/**
 * Accuracy-weighted Kalman GPS smoothing + coarse teleportation outlier rejection.
 */
export function filterGpsFix(
  prevState: GpsKalmanState | undefined,
  rawLat: number,
  rawLng: number,
  rawAccuracyMeters: number,
  timestampMs: number,
  isOnline: boolean,
  hardwareSpeedMps?: number | null,
  hardwareHeadingDeg?: number | null
): FilteredGpsFix {
  const clampedAcc = Math.max(3, Math.min(500, Math.round(rawAccuracyMeters || (isOnline ? 8 : 24))));
  const measVar = clampedAcc * clampedAcc;

  if (!prevState) {
    return {
      lat: rawLat,
      lng: rawLng,
      accuracyMeters: clampedAcc,
      speedKmH:
        typeof hardwareSpeedMps === 'number' && hardwareSpeedMps > 0
          ? Number((hardwareSpeedMps * 3.6).toFixed(1))
          : 0,
      headingDeg:
        typeof hardwareHeadingDeg === 'number' && !Number.isNaN(hardwareHeadingDeg)
          ? Math.round(hardwareHeadingDeg)
          : undefined,
      signalQuality: classifySignalQuality(clampedAcc, isOnline),
      isFilteredOutlier: false,
      nextState: {
        lat: rawLat,
        lng: rawLng,
        variance: measVar,
        lastTimestampMs: timestampMs,
      },
    };
  }

  const dtSec = Math.max(0.5, (timestampMs - prevState.lastTimestampMs) / 1000);
  const rawJumpMeters = haversineMeters(prevState.lat, prevState.lng, rawLat, rawLng);
  const impliedSpeedKmH = (rawJumpMeters / dtSec) * 3.6;

  // Reject sudden coarse cell/Wi-Fi spikes (>120m error claiming >160 km/h jump)
  if (clampedAcc > 120 && impliedSpeedKmH > 160 && rawJumpMeters > 180) {
    return {
      lat: prevState.lat,
      lng: prevState.lng,
      accuracyMeters: Math.round(Math.sqrt(prevState.variance)),
      speedKmH: 0,
      signalQuality: 'Coarse Cell',
      isFilteredOutlier: true,
      nextState: {
        ...prevState,
        lastTimestampMs: timestampMs,
      },
    };
  }

  // Process noise grows conservatively assuming pedestrian/city speed (~3 m/s sigma)
  const qSigmaMetersPerSec = isOnline ? 3.5 : 1.5;
  const predictedVariance = prevState.variance + dtSec * (qSigmaMetersPerSec * qSigmaMetersPerSec);
  const kalmanGain = predictedVariance / (predictedVariance + measVar);

  const filteredLat = prevState.lat + kalmanGain * (rawLat - prevState.lat);
  const filteredLng = prevState.lng + kalmanGain * (rawLng - prevState.lng);
  const filteredVariance = Math.max(9, (1 - kalmanGain) * predictedVariance);
  const filteredAcc = Math.max(3, Math.round(Math.sqrt(filteredVariance)));

  const dispMeters = haversineMeters(prevState.lat, prevState.lng, filteredLat, filteredLng);
  const computedSpeedKmH = dispMeters < 1.2 ? 0 : Number(((dispMeters / dtSec) * 3.6).toFixed(1));
  const speedKmH =
    typeof hardwareSpeedMps === 'number' && hardwareSpeedMps > 0.3
      ? Number((hardwareSpeedMps * 3.6).toFixed(1))
      : computedSpeedKmH;

  let headingDeg: number | undefined;
  if (typeof hardwareHeadingDeg === 'number' && !Number.isNaN(hardwareHeadingDeg)) {
    headingDeg = Math.round((hardwareHeadingDeg + 360) % 360);
  } else if (dispMeters >= 2.0) {
    headingDeg = Math.round(bearingDegrees(prevState.lat, prevState.lng, filteredLat, filteredLng));
  }

  return {
    lat: filteredLat,
    lng: filteredLng,
    accuracyMeters: filteredAcc,
    speedKmH,
    headingDeg,
    signalQuality: classifySignalQuality(filteredAcc, isOnline),
    isFilteredOutlier: false,
    nextState: {
      lat: filteredLat,
      lng: filteredLng,
      variance: filteredVariance,
      lastTimestampMs: timestampMs,
    },
  };
}

export interface KidGeofenceStatusItem {
  geofence: GeofenceZone;
  isAssigned: boolean;
  isActive: boolean;
  distanceToCenterMeters: number;
  signedEdgeMeters: number; // negative = inside by Xm, positive = outside by Xm
  hysteresisMeters: number;
  isInside: boolean;
  inHysteresisBand: boolean;
}

export function getEffectiveHysteresis(gf: GeofenceZone): number {
  return gf.hysteresisMeters ?? Math.min(35, Math.max(10, Math.round(gf.radiusMeters * 0.08)));
}

/**
 * Evaluates live geodesic proximity and containment for one child across all geofences.
 */
export function getKidGeofenceStatuses(kid: KidProfile, geofences: GeofenceZone[]): KidGeofenceStatusItem[] {
  return geofences
    .map((gf) => {
      const dist = haversineMeters(kid.currentLocation.lat, kid.currentLocation.lng, gf.lat, gf.lng);
      const signedEdgeMeters = dist - gf.radiusMeters;
      const hysteresisMeters = getEffectiveHysteresis(gf);
      const isInside = dist <= gf.radiusMeters;
      const inHysteresisBand = dist > gf.radiusMeters && dist <= gf.radiusMeters + hysteresisMeters;
      return {
        geofence: gf,
        isAssigned: gf.assignedKidIds.includes(kid.id),
        isActive: gf.isActive !== false,
        distanceToCenterMeters: dist,
        signedEdgeMeters,
        hysteresisMeters,
        isInside,
        inHysteresisBand,
      };
    })
    .sort((a, b) => {
      if (a.isInside !== b.isInside) return a.isInside ? -1 : 1;
      return a.distanceToCenterMeters - b.distanceToCenterMeters;
    });
}

export interface GeofenceEvaluationOutput {
  updatedKids: KidProfile[];
  triggeredAlerts: SafetyAlert[];
}

/**
 * Evaluates all kids against all active assigned geofences with hysteresis debouncing.
 * Updates `kid.currentLocation.status` and emits Arrival / Departure alerts only on genuine boundary crossings.
 */
export function evaluateKidGeofences(
  kids: KidProfile[],
  geofences: GeofenceZone[],
  occupancyMap: Map<string, 'inside' | 'outside'>,
  emitAlerts = true
): GeofenceEvaluationOutput {
  const triggeredAlerts: SafetyAlert[] = [];
  const nowStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  const updatedKids = kids.map((kid) => {
    let matchedHome = false;
    let matchedSchool = false;
    let matchedPark = false;
    let matchedCustom = false;

    for (const gf of geofences) {
      if (gf.isActive === false) continue;
      if (!gf.assignedKidIds.includes(kid.id)) continue;

      const key = `${kid.id}::${gf.id}`;
      const dist = haversineMeters(kid.currentLocation.lat, kid.currentLocation.lng, gf.lat, gf.lng);
      const buffer = getEffectiveHysteresis(gf);
      const prevState = occupancyMap.get(key);

      let nextState: 'inside' | 'outside';
      if (!prevState) {
        // Seed initial state silently on first evaluation
        nextState = dist <= gf.radiusMeters ? 'inside' : 'outside';
        occupancyMap.set(key, nextState);
      } else if (prevState === 'outside') {
        nextState = dist <= gf.radiusMeters ? 'inside' : 'outside';
      } else {
        // Must clear radius + hysteresis buffer to exit
        nextState = dist >= gf.radiusMeters + buffer ? 'outside' : 'inside';
      }

      if (prevState && nextState !== prevState) {
        occupancyMap.set(key, nextState);
        if (emitAlerts) {
          if (nextState === 'inside' && gf.notifyOnArrival) {
            triggeredAlerts.push({
              id: `geo-arr-${Date.now()}-${kid.id}-${gf.id}`,
              kidId: kid.id,
              kidName: kid.name,
              severity: 'info',
              title: `Arrived inside ${gf.name}`,
              description: `${kid.name} crossed inside the ${gf.radiusMeters}m perimeter of ${gf.name} (distance ${Math.round(dist)}m from center).`,
              timestamp: nowStr,
              read: false,
              category: 'location',
              locationCoordinates: { lat: kid.currentLocation.lat, lng: kid.currentLocation.lng },
            });
          } else if (nextState === 'outside' && gf.notifyOnDeparture) {
            triggeredAlerts.push({
              id: `geo-dep-${Date.now()}-${kid.id}-${gf.id}`,
              kidId: kid.id,
              kidName: kid.name,
              severity: gf.breachAlertSeverity || (gf.type === 'home' || gf.type === 'school' ? 'warning' : 'info'),
              title: `Left Safe Zone: ${gf.name}`,
              description: `${kid.name} exited ${gf.name} beyond the +${buffer}m hysteresis buffer (${Math.round(dist)}m from center).`,
              timestamp: nowStr,
              read: false,
              category: 'location',
              locationCoordinates: { lat: kid.currentLocation.lat, lng: kid.currentLocation.lng },
            });
          }
        }
      }

      if (nextState === 'inside') {
        if (gf.type === 'home') matchedHome = true;
        else if (gf.type === 'school') matchedSchool = true;
        else if (gf.type === 'park') matchedPark = true;
        else matchedCustom = true;
      }
    }

    const derivedStatus: KidProfile['currentLocation']['status'] = matchedSchool
      ? 'at_school'
      : matchedHome
      ? 'at_home'
      : matchedPark
      ? 'at_park'
      : matchedCustom
      ? 'at_park'
      : 'in_transit';

    if (derivedStatus === kid.currentLocation.status) {
      return kid;
    }

    return {
      ...kid,
      currentLocation: {
        ...kid.currentLocation,
        status: derivedStatus,
      },
    };
  });

  return { updatedKids, triggeredAlerts };
}
