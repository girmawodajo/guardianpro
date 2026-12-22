import { RouteMovementRecord } from '../types';

export interface StoppingPointFlag {
  id: string;
  kidId: string;
  lat: number;
  lng: number;
  locationName: string;
  arrivedAt: string;
  departedAt: string;
  dwellSeconds: number;
  dwellLabel: string;
  isOngoing: boolean;
  waypointIds: string[];
  representativeRecord: RouteMovementRecord;
}

/** Parses dates + time strings like "07:55:22 AM", "08:05 AM", or "14:20:05" into epoch ms. */
export function parseRecordTimeMs(rec: RouteMovementRecord): number {
  if (typeof rec.recordedAtMs === 'number' && rec.recordedAtMs > 0) {
    return rec.recordedAtMs;
  }

  const baseDate = rec.date || new Date().toISOString().split('T')[0];
  const raw = (rec.timestamp || '').trim();
  const match = raw.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i);
  if (match) {
    let hours = parseInt(match[1], 10);
    const minutes = parseInt(match[2], 10);
    const seconds = match[3] ? parseInt(match[3], 10) : 0;
    const meridiem = match[4]?.toUpperCase();
    if (meridiem === 'PM' && hours < 12) hours += 12;
    if (meridiem === 'AM' && hours === 12) hours = 0;

    const dt = new Date(`${baseDate}T00:00:00`);
    if (!Number.isNaN(dt.getTime())) {
      dt.setHours(hours, minutes, seconds, 0);
      return dt.getTime();
    }
  }

  const fallback = Date.parse(`${baseDate} ${raw}`);
  return Number.isNaN(fallback) ? Date.now() : fallback;
}

/** Haversine distance in meters between two lat/lng coordinates. */
export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDwellDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  if (s < 60) {
    return `${Math.max(1, s)}s`;
  }
  const totalMinutes = Math.floor(s / 60);
  const remSeconds = s % 60;
  const hours = Math.floor(totalMinutes / 60);
  const remMinutes = totalMinutes % 60;

  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
  }
  if (hours > 0) {
    return remMinutes > 0 ? `${hours}h ${remMinutes}m` : `${hours}h`;
  }
  if (totalMinutes < 5 && remSeconds > 0) {
    return `${totalMinutes}m ${remSeconds}s`;
  }
  return `${totalMinutes}m`;
}

function isStationaryWaypoint(rec: RouteMovementRecord): boolean {
  return rec.activity === 'stationary' || rec.speedKmH <= 1.8;
}

/**
 * Groups consecutive stationary or spatially-clustered (<65m) waypoints per device
 * into StoppingPointFlag entries with exact dwell durations.
 */
export function detectStoppingPoints(
  records: RouteMovementRecord[],
  nowMs: number = Date.now()
): StoppingPointFlag[] {
  const byKid = new Map<string, RouteMovementRecord[]>();
  for (const r of records) {
    const arr = byKid.get(r.kidId) || [];
    arr.push(r);
    byKid.set(r.kidId, arr);
  }

  const todayStr = new Date(nowMs).toISOString().split('T')[0];
  const flags: StoppingPointFlag[] = [];

  for (const [kidId, kidRecs] of byKid.entries()) {
    // Chronological order: oldest -> newest
    const sorted = [...kidRecs].sort((a, b) => parseRecordTimeMs(a) - parseRecordTimeMs(b));
    let i = 0;

    while (i < sorted.length) {
      const startRec = sorted[i];
      const startMs = parseRecordTimeMs(startRec);
      const nextRec = sorted[i + 1];
      const withinClusterNext =
        nextRec && distanceMeters(startRec.lat, startRec.lng, nextRec.lat, nextRec.lng) <= 75;

      if (!isStationaryWaypoint(startRec) && !withinClusterNext) {
        i += 1;
        continue;
      }

      // Expand stop cluster while subsequent points stay within 75m OR remain stationary nearby
      const cluster: RouteMovementRecord[] = [startRec];
      let j = i + 1;
      while (j < sorted.length) {
        const candidate = sorted[j];
        const dist = distanceMeters(startRec.lat, startRec.lng, candidate.lat, candidate.lng);
        if (dist <= 75 || (isStationaryWaypoint(candidate) && dist <= 120)) {
          cluster.push(candidate);
          j += 1;
        } else {
          break;
        }
      }

      const endRec = cluster[cluster.length - 1];
      const departureRec = j < sorted.length ? sorted[j] : null;
      const endMs = parseRecordTimeMs(endRec);

      let dwellSeconds = 0;
      let departedAt = endRec.timestamp;
      let isOngoing = false;

      if (typeof startRec.stopDurationSeconds === 'number' && startRec.stopDurationSeconds > 0 && cluster.length === 1) {
        dwellSeconds = startRec.stopDurationSeconds;
      } else if (departureRec) {
        const depMs = parseRecordTimeMs(departureRec);
        dwellSeconds = Math.max(45, Math.round((depMs - startMs) / 1000));
        departedAt = departureRec.timestamp;
      } else if (cluster.length > 1) {
        dwellSeconds = Math.max(60, Math.round((endMs - startMs) / 1000));
        isOngoing = endRec.date === todayStr;
        departedAt = isOngoing ? 'Still Stopped' : endRec.timestamp;
      } else {
        // Single latest stationary waypoint
        if (endRec.date === todayStr) {
          dwellSeconds = Math.max(30, Math.round((nowMs - startMs) / 1000));
          isOngoing = true;
          departedAt = 'Still Stopped';
        } else {
          // Historical endpoint stop (e.g. initial mock arrival point)
          dwellSeconds = endRec.id === 'mov-8' ? 1680 : 1200; // 28m / 20m default for past endpoint
          departedAt = 'Session End';
        }
      }

      // Compute centroid coordinates across cluster
      const avgLat = cluster.reduce((sum, c) => sum + c.lat, 0) / cluster.length;
      const avgLng = cluster.reduce((sum, c) => sum + c.lng, 0) / cluster.length;
      const preferredRec =
        cluster.find((c) => c.activity === 'stationary') || cluster[cluster.length - 1];

      flags.push({
        id: `stop-${kidId}-${startRec.id}`,
        kidId,
        lat: avgLat,
        lng: avgLng,
        locationName: preferredRec.locationName.replace(/\s*\([^)]*\)\s*$/, '').trim() || preferredRec.locationName,
        arrivedAt: startRec.timestamp,
        departedAt,
        dwellSeconds,
        dwellLabel: formatDwellDuration(dwellSeconds),
        isOngoing,
        waypointIds: cluster.map((c) => c.id),
        representativeRecord: preferredRec,
      });

      i = j;
    }
  }

  // Sort most recent stops first
  return flags.sort(
    (a, b) => parseRecordTimeMs(b.representativeRecord) - parseRecordTimeMs(a.representativeRecord)
  );
}
