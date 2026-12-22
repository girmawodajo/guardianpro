import React, { useState, useEffect, useMemo } from 'react';
import { RouteMovementRecord, KidProfile } from '../types';
import { detectStoppingPoints, StoppingPointFlag } from '../utils/gpsStopDetector';
import {
  History,
  Play,
  Pause,
  RotateCcw,
  Download,
  MapPin,
  Navigation,
  Footprints,
  Car,
  Activity,
  Filter,
  Clock,
  ShieldCheck,
  Zap,
  Trash2,
  Radio,
  Crosshair,
  Flag,
} from 'lucide-react';

interface RouteHistoryPanelProps {
  records: RouteMovementRecord[];
  kids: KidProfile[];
  selectedKidId: string;
  onSelectKid: (id: string) => void;
  selectedRecordId?: string | null;
  onSelectRecord?: (record: RouteMovementRecord) => void;
  autoRecordGps?: boolean;
  onToggleAutoRecordGps?: () => void;
  onCaptureAllDevicesGps?: () => void;
  onClearHistory?: (kidId?: string) => void;
  isSimulating: boolean;
  onToggleSimulation: () => void;
}

export const RouteHistoryPanel: React.FC<RouteHistoryPanelProps> = ({
  records,
  kids,
  selectedKidId,
  onSelectKid,
  selectedRecordId,
  onSelectRecord,
  autoRecordGps = true,
  onToggleAutoRecordGps,
  onCaptureAllDevicesGps,
  onClearHistory,
  isSimulating,
  onToggleSimulation,
}) => {
  const [deviceScope, setDeviceScope] = useState<'selected' | 'all'>('selected');
  const [activeActivityFilter, setActiveActivityFilter] = useState<string>('all');
  const [playbackIndex, setPlaybackIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 10000);
    return () => clearInterval(t);
  }, []);

  const selectedKid = kids.find((k) => k.id === selectedKidId) || kids[0];

  const baseDeviceRecords = useMemo(
    () => records.filter((r) => (deviceScope === 'all' ? true : r.kidId === selectedKidId)),
    [records, deviceScope, selectedKidId]
  );

  const stoppingFlags = useMemo(
    () => detectStoppingPoints(baseDeviceRecords, nowMs),
    [baseDeviceRecords, nowMs]
  );

  const stopByWaypointId = useMemo(() => {
    const map = new Map<string, StoppingPointFlag>();
    for (const flag of stoppingFlags) {
      for (const wpId of flag.waypointIds) {
        map.set(wpId, flag);
      }
    }
    return map;
  }, [stoppingFlags]);

  const scopedRecords = baseDeviceRecords.filter((r) =>
    activeActivityFilter === 'all' ? true : r.activity === activeActivityFilter
  );

  // Sync playbackIndex when user clicks a pin directly on InteractiveMap
  useEffect(() => {
    if (!selectedRecordId) return;
    const foundIdx = scopedRecords.findIndex((r) => r.id === selectedRecordId);
    if (foundIdx >= 0 && foundIdx !== playbackIndex) {
      setPlaybackIndex(foundIdx);
    }
  }, [selectedRecordId, scopedRecords, playbackIndex]);

  useEffect(() => {
    if (playbackIndex >= scopedRecords.length && scopedRecords.length > 0) {
      setPlaybackIndex(0);
    }
  }, [scopedRecords.length, playbackIndex]);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    if (isPlaying && scopedRecords.length > 0) {
      timer = setInterval(() => {
        setPlaybackIndex((prev) => {
          const next = prev + 1;
          if (next >= scopedRecords.length) {
            setIsPlaying(false);
            return prev;
          }
          const rec = scopedRecords[next];
          if (rec && onSelectRecord) onSelectRecord(rec);
          return next;
        });
      }, 1400 / playbackSpeed);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isPlaying, scopedRecords, playbackSpeed, onSelectRecord]);

  const totalPoints = scopedRecords.length;
  const currentRecord = scopedRecords[playbackIndex] || scopedRecords[0];

  const peakSpeed = scopedRecords.reduce((max, r) => Math.max(max, r.speedKmH), 0);
  const avgSpeed =
    scopedRecords.length > 0
      ? (scopedRecords.reduce((sum, r) => sum + r.speedKmH, 0) / scopedRecords.length).toFixed(1)
      : '0.0';

  const handleSelectRow = (rec: RouteMovementRecord, idx: number) => {
    setPlaybackIndex(idx);
    if (rec.kidId !== selectedKidId) {
      onSelectKid(rec.kidId);
    }
    onSelectRecord?.(rec);
  };

  const handleExportCsv = () => {
    if (scopedRecords.length === 0) return;
    const headers = 'ID,Device_Owner,Timestamp,Date,Latitude,Longitude,Speed_kmh,Activity,Location_Name,Battery,Accuracy_m\n';
    const rows = scopedRecords
      .map((r) => {
        const owner = kids.find((k) => k.id === r.kidId)?.name || r.kidId;
        return `"${r.id}","${owner}","${r.timestamp}","${r.date}",${r.lat},${r.lng},${r.speedKmH},"${r.activity}","${r.locationName.replace(/"/g, '""')}",${r.batteryLevel}%,${r.accuracyMeters}`;
      })
      .join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const prefix = deviceScope === 'all' ? 'all_devices' : selectedKid.name.toLowerCase().replace(/\s+/g, '_');
    link.setAttribute('download', `${prefix}_gps_activity_log.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getActivityLabel = (act: string) => {
    switch (act) {
      case 'walking':
        return (
          <span className="text-emerald-400 text-xs font-medium flex items-center gap-1.5">
            <Footprints className="w-3.5 h-3.5 shrink-0" />
            <span>Walking</span>
          </span>
        );
      case 'driving':
        return (
          <span className="text-amber-400 text-xs font-medium flex items-center gap-1.5">
            <Car className="w-3.5 h-3.5 shrink-0" />
            <span>Transit</span>
          </span>
        );
      case 'cycling':
        return (
          <span className="text-indigo-400 text-xs font-medium flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 shrink-0" />
            <span>Cycling</span>
          </span>
        );
      default:
        return (
          <span className="text-slate-400 text-xs font-medium flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span>Stationary</span>
          </span>
        );
    }
  };

  return (
    <div className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-6 text-slate-100">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center border border-indigo-500/30 shrink-0">
            <History className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display font-bold text-base sm:text-lg text-white">
                GPS Activity Recorder &amp; Route Map Log
              </h3>
              <span
                className={`text-xs font-medium font-mono ${
                  isSimulating || autoRecordGps ? 'text-emerald-400' : 'text-slate-400'
                }`}
              >
                · {isSimulating ? 'Recording Live' : autoRecordGps ? 'Auto-Recording Active' : 'Paused'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Click any row or scrub the timeline to pinpoint recorded GPS waypoints directly on the map
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onToggleAutoRecordGps && (
            <button
              type="button"
              onClick={onToggleAutoRecordGps}
              className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition whitespace-nowrap cursor-pointer ${
                autoRecordGps
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-950/80 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              <Radio className="w-3.5 h-3.5 shrink-0" />
              <span>{autoRecordGps ? 'Auto-Record ON' : 'Auto-Record OFF'}</span>
            </button>
          )}

          {onCaptureAllDevicesGps && (
            <button
              type="button"
              onClick={onCaptureAllDevicesGps}
              className="px-3 py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/35 text-indigo-200 border border-indigo-500/40 text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5 shrink-0" />
              <span>Record All Now</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleSimulation}
            className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition whitespace-nowrap cursor-pointer ${
              isSimulating
                ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                : 'bg-slate-950/80 hover:bg-slate-800 text-amber-300 border-amber-500/30'
            }`}
          >
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span>{isSimulating ? 'Stop Walk' : 'Simulate Walk'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={scopedRecords.length === 0}
            className="px-3 py-2 rounded-xl bg-slate-950/80 hover:bg-slate-800 text-slate-200 border border-slate-700/80 text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span>CSV</span>
          </button>

          {onClearHistory && scopedRecords.length > 0 && (
            <button
              type="button"
              onClick={() => onClearHistory(deviceScope === 'all' ? undefined : selectedKidId)}
              className="p-2 rounded-xl bg-slate-950/80 hover:bg-rose-950/60 text-slate-400 hover:text-rose-300 border border-slate-800 hover:border-rose-500/40 transition cursor-pointer"
              title={deviceScope === 'all' ? 'Clear all GPS logs' : `Clear ${selectedKid.name}'s GPS log`}
              aria-label="Clear GPS logs"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Summary Telemetry Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-950/75 p-4 rounded-xl border border-slate-800/80">
          <span className="text-xs text-slate-400 block">Recorded GPS Activities</span>
          <span className="font-display text-xl font-bold text-white font-mono tabular-nums mt-1 block">
            {totalPoints}
          </span>
        </div>
        <div className="bg-slate-950/75 p-4 rounded-xl border border-slate-800/80">
          <span className="text-xs text-slate-400 block">Flagged Stopping Places</span>
          <span className="font-display text-xl font-bold text-rose-300 font-mono tabular-nums mt-1 flex items-center gap-1.5">
            <Flag className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{stoppingFlags.length}</span>
          </span>
        </div>
        <div className="bg-slate-950/75 p-4 rounded-xl border border-slate-800/80">
          <span className="text-xs text-slate-400 block">Peak / Avg Speed</span>
          <span className="font-display text-xl font-bold text-amber-300 font-mono tabular-nums mt-1 block">
            {peakSpeed.toFixed(1)} <span className="text-xs text-slate-400 font-normal">/ {avgSpeed} km/h</span>
          </span>
        </div>
        <div className="bg-slate-950/75 p-4 rounded-xl border border-slate-800/80">
          <span className="text-xs text-slate-400 block">Selected Device Battery</span>
          <span className="font-display text-xl font-bold text-emerald-400 font-mono tabular-nums mt-1 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{selectedKid.batteryLevel}%</span>
          </span>
        </div>
      </div>

      {/* Flagged Stopping Places & Dwell Duration Cards */}
      {stoppingFlags.length > 0 && (
        <div className="bg-slate-950/75 p-4 rounded-xl border border-slate-800/80 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display font-bold text-xs uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
              <Flag className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>Flagged Stopping Points &amp; Dwell Durations ({stoppingFlags.length})</span>
            </h4>
            <span className="text-[11px] text-slate-400">
              Click any stop flag to pinpoint it on the map
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {stoppingFlags.slice(0, 9).map((stop) => {
              const ownerName = kids.find((k) => k.id === stop.kidId)?.name.split(' ')[0] || stop.kidId;
              const isSelected = Boolean(selectedRecordId && stop.waypointIds.includes(selectedRecordId));
              return (
                <button
                  key={stop.id}
                  type="button"
                  onClick={() => {
                    if (stop.kidId !== selectedKidId) onSelectKid(stop.kidId);
                    onSelectRecord?.(stop.representativeRecord);
                  }}
                  className={`text-left p-3 rounded-xl border transition cursor-pointer flex items-start justify-between gap-2.5 ${
                    isSelected
                      ? 'bg-rose-950/35 border-rose-500/50'
                      : 'bg-slate-900/75 border-slate-800 hover:border-rose-500/40'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="px-1.5 py-0.5 leading-none rounded bg-slate-800 text-indigo-300 text-[10px] font-semibold shrink-0">
                        {ownerName}
                      </span>
                      <span className="text-xs font-bold text-white truncate">{stop.locationName}</span>
                    </div>
                    <p className="text-[11px] font-mono text-slate-400 tabular-nums">
                      {stop.arrivedAt} → {stop.departedAt}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-1 rounded-lg font-mono text-[11px] font-bold tabular-nums shrink-0 border ${
                      stop.isOngoing
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        : 'bg-rose-500/15 text-rose-200 border-rose-500/35'
                    }`}
                  >
                    {stop.dwellLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Route Playback Bar Synced with Map */}
      {scopedRecords.length > 0 && (
        <div className="bg-slate-950/75 p-4 rounded-xl border border-slate-800/80 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display font-bold text-white flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-indigo-400" />
                <span>Map Timeline Replay</span>
              </span>
              {currentRecord && (
                <span className="text-slate-400 font-mono tabular-nums text-[11px]">
                  · Waypoint {playbackIndex + 1} of {scopedRecords.length} · {currentRecord.timestamp}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying(!isPlaying)}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Replay on Map'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPlaybackIndex(0);
                  if (scopedRecords[0]) onSelectRecord?.(scopedRecords[0]);
                }}
                className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 cursor-pointer"
                title="Reset Playback to Latest"
                aria-label="Reset playback"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <div className="flex bg-slate-900 p-0.5 rounded-lg border border-slate-800 text-[11px] font-mono tabular-nums">
                {[1, 2, 5].map((speed) => (
                  <button
                    key={speed}
                    type="button"
                    onClick={() => setPlaybackSpeed(speed)}
                    className={`px-2 py-0.5 rounded-md cursor-pointer ${
                      playbackSpeed === speed ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {speed}x
                  </button>
                ))}
              </div>
            </div>
          </div>

          <input
            type="range"
            min="0"
            max={Math.max(0, scopedRecords.length - 1)}
            value={playbackIndex}
            onChange={(e) => {
              const idx = Number(e.target.value);
              setPlaybackIndex(idx);
              if (scopedRecords[idx]) {
                onSelectRecord?.(scopedRecords[idx]);
              }
            }}
            className="w-full accent-indigo-500 cursor-pointer"
          />

          {currentRecord && (
            <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between text-xs gap-2">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-indigo-400 shrink-0" />
                <div>
                  <span className="font-semibold text-white block">
                    {kids.find((k) => k.id === currentRecord.kidId)?.name || currentRecord.kidId} —{' '}
                    {currentRecord.locationName}
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                    {currentRecord.lat.toFixed(4)}, {currentRecord.lng.toFixed(4)} · ±{currentRecord.accuracyMeters}m
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4 font-mono tabular-nums">
                {getActivityLabel(currentRecord.activity)}
                <span className="text-amber-300 font-semibold text-xs">{currentRecord.speedKmH} km/h</span>
                <span className="text-slate-400 text-xs">{currentRecord.timestamp}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Chronological Movement Table */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-display font-bold text-sm text-slate-200 flex items-center gap-2">
              <Footprints className="w-4 h-4 text-emerald-400" />
              <span>Recorded GPS Activity Log</span>
            </h4>

            <div className="inline-flex bg-slate-950 p-0.5 rounded-lg border border-slate-800 text-[11px]">
              <button
                type="button"
                onClick={() => setDeviceScope('selected')}
                className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                  deviceScope === 'selected' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {selectedKid.name.split(' ')[0]} Only
              </button>
              <button
                type="button"
                onClick={() => setDeviceScope('all')}
                className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                  deviceScope === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                All Devices ({records.length})
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-400 mr-1 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" />
              <span>Mode:</span>
            </span>
            {['all', 'walking', 'driving', 'stationary'].map((act) => (
              <button
                key={act}
                type="button"
                onClick={() => setActiveActivityFilter(act)}
                className={`px-2.5 py-1 rounded-lg capitalize font-medium transition cursor-pointer ${
                  activeActivityFilter === act
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-950/80 hover:bg-slate-800 text-slate-400 border border-slate-800'
                }`}
              >
                {act}
              </button>
            ))}
          </div>
        </div>

        {scopedRecords.length === 0 ? (
          <div className="bg-slate-950/70 p-8 rounded-xl border border-slate-800 text-center text-slate-400">
            <Navigation className="w-8 h-8 text-slate-600 mx-auto mb-2" />
            <p className="text-xs font-medium text-slate-300">No recorded GPS activities match this filter.</p>
            <p className="text-xs text-slate-500 mt-1">
              Click &ldquo;Record All Now&rdquo; or &ldquo;Simulate Walk&rdquo; to capture GPS waypoints on the map.
            </p>
          </div>
        ) : (
          <div className="bg-slate-950/75 rounded-xl border border-slate-800/80 overflow-hidden">
            <div className="hidden sm:grid grid-cols-12 px-4 py-2.5 border-b border-slate-800/80 text-[11px] font-semibold text-slate-400 bg-slate-900/50">
              <div className="col-span-6">Device · Location &amp; Coordinates</div>
              <div className="col-span-2">Activity</div>
              <div className="col-span-2 text-right">Velocity</div>
              <div className="col-span-2 text-right">Time</div>
            </div>
            <div className="max-h-[300px] overflow-y-auto divide-y divide-slate-800/70 text-xs">
              {scopedRecords.map((rec, idx) => {
                const isSelectedRow = playbackIndex === idx || selectedRecordId === rec.id;
                const ownerName = kids.find((k) => k.id === rec.kidId)?.name.split(' ')[0] || rec.kidId;
                const stopFlag = stopByWaypointId.get(rec.id);
                return (
                  <div
                    key={rec.id}
                    onClick={() => handleSelectRow(rec, idx)}
                    className={`px-4 py-3 grid grid-cols-1 sm:grid-cols-12 items-center gap-2 transition cursor-pointer ${
                      isSelectedRow
                        ? 'bg-indigo-600/15 ring-1 ring-inset ring-indigo-500/40'
                        : 'hover:bg-slate-900/70'
                    }`}
                  >
                    <div className="sm:col-span-6 flex items-center gap-3 min-w-0">
                      <span className="font-mono text-[11px] text-slate-500 w-5 text-right tabular-nums shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-1.5 py-0.5 leading-none rounded bg-slate-800 text-indigo-300 text-[10px] font-semibold shrink-0">
                            {ownerName}
                          </span>
                          {stopFlag && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 leading-none rounded bg-rose-500/20 text-rose-200 border border-rose-500/35 text-[10px] font-mono font-bold shrink-0">
                              <Flag className="w-2.5 h-2.5 text-rose-400" />
                              <span>{stopFlag.dwellLabel}</span>
                            </span>
                          )}
                          <h5 className="font-semibold text-slate-200 text-xs truncate">{rec.locationName}</h5>
                        </div>
                        <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                          {rec.lat.toFixed(4)}, {rec.lng.toFixed(4)} · ±{rec.accuracyMeters}m · {rec.batteryLevel}%
                        </span>
                      </div>
                    </div>

                    <div className="sm:col-span-2">{getActivityLabel(rec.activity)}</div>

                    <div className="sm:col-span-2 sm:text-right font-mono text-xs text-amber-300 font-semibold tabular-nums">
                      {rec.speedKmH} km/h
                    </div>

                    <div className="sm:col-span-2 sm:text-right font-mono text-[11px] text-slate-400 tabular-nums">
                      {rec.timestamp}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
