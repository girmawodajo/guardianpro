import React, { useState, useEffect } from 'react';
import { GeofenceZone, KidId, KidProfile } from '../types';
import {
  MapPin,
  X,
  ShieldCheck,
  Home,
  GraduationCap,
  Trees,
  Users,
  Crosshair,
  Navigation,
  LocateFixed,
  AlertTriangle,
} from 'lucide-react';

interface AddGeofenceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddGeofence: (geofence: GeofenceZone) => void;
  onUpdateGeofence?: (geofence: GeofenceZone) => void;
  kids: KidProfile[];
  selectedKidId: string;
  editingGeofence?: GeofenceZone | null;
  initialCoords?: { lat: number; lng: number } | null;
  onRequestPickOnMap?: () => void;
}

export const AddGeofenceModal: React.FC<AddGeofenceModalProps> = ({
  isOpen,
  onClose,
  onAddGeofence,
  onUpdateGeofence,
  kids,
  selectedKidId,
  editingGeofence = null,
  initialCoords = null,
  onRequestPickOnMap,
}) => {
  const selectedKid = kids.find((k) => k.id === selectedKidId) || kids[0];

  const [name, setName] = useState('');
  const [type, setType] = useState<GeofenceZone['type']>('school');
  const [lat, setLat] = useState<number>(37.7749);
  const [lng, setLng] = useState<number>(-122.4194);
  const [radiusMeters, setRadiusMeters] = useState(250);
  const [hysteresisMeters, setHysteresisMeters] = useState(20);
  const [breachAlertSeverity, setBreachAlertSeverity] = useState<'info' | 'warning' | 'critical'>('warning');
  const [notifyOnArrival, setNotifyOnArrival] = useState(true);
  const [notifyOnDeparture, setNotifyOnDeparture] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [assignedKidIds, setAssignedKidIds] = useState<KidId[]>(() => kids.map((k) => k.id));
  const [gpsStatusMsg, setGpsStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setGpsStatusMsg(null);
    if (editingGeofence) {
      setName(editingGeofence.name);
      setType(editingGeofence.type);
      setLat(Number(editingGeofence.lat.toFixed(6)));
      setLng(Number(editingGeofence.lng.toFixed(6)));
      setRadiusMeters(editingGeofence.radiusMeters);
      setHysteresisMeters(
        editingGeofence.hysteresisMeters ?? Math.min(35, Math.max(10, Math.round(editingGeofence.radiusMeters * 0.08)))
      );
      setBreachAlertSeverity(editingGeofence.breachAlertSeverity || 'warning');
      setNotifyOnArrival(editingGeofence.notifyOnArrival);
      setNotifyOnDeparture(editingGeofence.notifyOnDeparture);
      setIsActive(editingGeofence.isActive !== false);
      setAssignedKidIds(editingGeofence.assignedKidIds.length > 0 ? editingGeofence.assignedKidIds : kids.map((k) => k.id));
    } else {
      const baseLat = initialCoords?.lat ?? selectedKid?.currentLocation.lat ?? 37.7749;
      const baseLng = initialCoords?.lng ?? selectedKid?.currentLocation.lng ?? -122.4194;
      setName('');
      setType('school');
      setLat(Number(baseLat.toFixed(6)));
      setLng(Number(baseLng.toFixed(6)));
      setRadiusMeters(250);
      setHysteresisMeters(20);
      setBreachAlertSeverity('warning');
      setNotifyOnArrival(true);
      setNotifyOnDeparture(true);
      setIsActive(true);
      setAssignedKidIds(kids.map((k) => k.id));
      if (initialCoords) {
        setGpsStatusMsg('Coordinates locked from Radar Map click.');
      }
    }
  }, [isOpen, editingGeofence, initialCoords, selectedKid?.currentLocation.lat, selectedKid?.currentLocation.lng, kids]);

  if (!isOpen) return null;

  const toggleKidAssignment = (kidId: KidId) => {
    setAssignedKidIds((prev) => {
      if (prev.includes(kidId)) {
        return prev.length > 1 ? prev.filter((id) => id !== kidId) : prev;
      }
      return [...prev, kidId];
    });
  };

  const handleUseKidGps = () => {
    if (!selectedKid) return;
    setLat(Number(selectedKid.currentLocation.lat.toFixed(6)));
    setLng(Number(selectedKid.currentLocation.lng.toFixed(6)));
    setGpsStatusMsg(`Centered on ${selectedKid.name}'s current GPS lock.`);
  };

  const handleUseBrowserGps = () => {
    if (!navigator.geolocation) {
      setGpsStatusMsg('Browser geolocation is unavailable in this environment.');
      return;
    }
    setGpsStatusMsg('Acquiring precision GNSS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(6)));
        setLng(Number(pos.coords.longitude.toFixed(6)));
        setGpsStatusMsg(`Locked browser GPS (±${Math.round(pos.coords.accuracy || 10)}m).`);
      },
      () => {
        setGpsStatusMsg('Location permission declined or timed out.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (Number.isNaN(lat) || Number.isNaN(lng)) return;

    const payload: GeofenceZone = {
      id: editingGeofence ? editingGeofence.id : `geo-${Date.now()}`,
      name: name.trim(),
      type,
      lat: Math.max(-85, Math.min(85, lat)),
      lng: Math.max(-180, Math.min(180, lng)),
      radiusMeters,
      hysteresisMeters,
      breachAlertSeverity,
      notifyOnArrival,
      notifyOnDeparture,
      isActive,
      assignedKidIds,
    };

    if (editingGeofence && onUpdateGeofence) {
      onUpdateGeofence(payload);
    } else {
      onAddGeofence(payload);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl text-slate-100 my-4">
        <div className="relative px-10 py-4 bg-slate-950 border-b border-slate-800 flex flex-col items-center justify-center text-center gap-1.5">
          <div className="flex items-center justify-center gap-2">
            <div className="p-2 bg-indigo-500/20 text-indigo-400 rounded-xl border border-indigo-500/30 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="font-display font-bold text-base text-white">
              {editingGeofence ? 'Edit Precision Geofence Zone' : 'Create Precision Geofence Zone'}
            </h3>
          </div>
          <p className="text-[11px] text-slate-400">
            Geodesic Haversine perimeter with anti-jitter hysteresis buffering
          </p>
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label="Close geofence modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="text-xs text-slate-300 font-medium block mb-1">Zone Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Lincoln High School, Grandma's House"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs text-slate-300 font-medium block mb-1.5">Zone Category</label>
              <div className="grid grid-cols-5 gap-1.5">
                {[
                  { key: 'school', label: 'School', icon: GraduationCap },
                  { key: 'home', label: 'Home', icon: Home },
                  { key: 'park', label: 'Park', icon: Trees },
                  { key: 'relatives', label: 'Family', icon: Users },
                  { key: 'custom', label: 'Custom', icon: MapPin },
                ].map((cat) => {
                  const Icon = cat.icon;
                  return (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => setType(cat.key as GeofenceZone['type'])}
                      className={`flex flex-col items-center p-2 rounded-xl border text-[11px] font-semibold transition cursor-pointer ${
                        type === cat.key
                          ? 'bg-indigo-600/25 text-indigo-200 border-indigo-500'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <Icon className="w-4 h-4 mb-1" />
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Center Coordinate Picker */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5 text-indigo-400" />
                <span>Geofence Anchor Coordinates</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {onRequestPickOnMap && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onRequestPickOnMap();
                    }}
                    className="px-2 py-1 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/35 text-indigo-300 border border-indigo-500/40 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <MapPin className="w-3 h-3" />
                    <span>Pick on Map</span>
                  </button>
                )}
                {selectedKid && (
                  <button
                    type="button"
                    onClick={handleUseKidGps}
                    className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-emerald-300 border border-emerald-500/35 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Navigation className="w-3 h-3" />
                    <span>{selectedKid.name.split(' ')[0]} GPS</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleUseBrowserGps}
                  className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-cyan-500/35 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <LocateFixed className="w-3 h-3" />
                  <span>My GPS</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] uppercase tracking-wider text-slate-400 block mb-1">Latitude</label>
                <input
                  type="number"
                  step="0.000001"
                  required
                  value={lat}
                  onChange={(e) => setLat(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-wider text-slate-400 block mb-1">Longitude</label>
                <input
                  type="number"
                  step="0.000001"
                  required
                  value={lng}
                  onChange={(e) => setLng(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {gpsStatusMsg && (
              <p className="text-[11px] text-emerald-300 font-medium">{gpsStatusMsg}</p>
            )}
          </div>

          {/* Radius & Hysteresis */}
          <div className="space-y-3">
            <div>
              <div className="flex justify-between items-center mb-1 text-xs text-slate-300">
                <label className="font-medium">Perimeter Radius</label>
                <span className="font-mono text-indigo-300 font-bold">
                  {radiusMeters >= 1000 ? `${(radiusMeters / 1000).toFixed(2)} km` : `${radiusMeters} m`}
                </span>
              </div>
              <input
                type="range"
                min="50"
                max="2000"
                step="25"
                value={radiusMeters}
                onChange={(e) => setRadiusMeters(Number(e.target.value))}
                className="w-full accent-indigo-500 cursor-pointer"
              />
              <div className="flex items-center justify-between gap-1.5 mt-1.5">
                {[100, 250, 500, 1000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRadiusMeters(preset)}
                    className={`flex-1 py-1 rounded-lg text-[10px] font-mono font-semibold border cursor-pointer ${
                      radiusMeters === preset
                        ? 'bg-indigo-600/25 text-indigo-200 border-indigo-500/60'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {preset >= 1000 ? '1 km' : `${preset}m`}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-slate-300 font-medium block mb-1">
                  Anti-Jitter Hysteresis Buffer
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { m: 10, label: '10m Strict' },
                    { m: 20, label: '20m Std' },
                    { m: 35, label: '35m Urban' },
                  ].map((opt) => (
                    <button
                      key={opt.m}
                      type="button"
                      onClick={() => setHysteresisMeters(opt.m)}
                      className={`py-1.5 px-1 rounded-lg border text-[10px] font-semibold cursor-pointer ${
                        hysteresisMeters === opt.m
                          ? 'bg-cyan-600/20 text-cyan-200 border-cyan-500/60'
                          : 'bg-slate-950 text-slate-400 border-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] text-slate-300 font-medium block mb-1 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3 text-amber-400" />
                  <span>Departure Alert Severity</span>
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['info', 'warning', 'critical'] as const).map((sev) => (
                    <button
                      key={sev}
                      type="button"
                      onClick={() => setBreachAlertSeverity(sev)}
                      className={`py-1.5 px-1 rounded-lg border text-[10px] font-semibold capitalize cursor-pointer ${
                        breachAlertSeverity === sev
                          ? sev === 'critical'
                            ? 'bg-rose-600/25 text-rose-200 border-rose-500/60'
                            : sev === 'warning'
                            ? 'bg-amber-600/25 text-amber-200 border-amber-500/60'
                            : 'bg-indigo-600/25 text-indigo-200 border-indigo-500/60'
                          : 'bg-slate-950 text-slate-400 border-slate-800'
                      }`}
                    >
                      {sev}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Assigned Children */}
          <div>
            <label className="text-xs text-slate-300 font-medium block mb-1.5">Monitored Family Devices</label>
            <div className="flex flex-wrap gap-2">
              {kids.map((k) => {
                const assigned = assignedKidIds.includes(k.id);
                return (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => toggleKidAssignment(k.id)}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                      assigned
                        ? 'bg-indigo-600/20 text-white border-indigo-500/60'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <img
                      src={k.avatar}
                      alt={k.name}
                      referrerPolicy="no-referrer"
                      className="w-4 h-4 rounded-full object-cover"
                    />
                    <span>{k.name.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Notification & Active Toggles */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <label className="flex items-center space-x-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={notifyOnArrival}
                onChange={(e) => setNotifyOnArrival(e.target.checked)}
                className="rounded accent-indigo-500"
              />
              <span>Notify immediately when child ARRIVES inside perimeter</span>
            </label>
            <label className="flex items-center space-x-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={notifyOnDeparture}
                onChange={(e) => setNotifyOnDeparture(e.target.checked)}
                className="rounded accent-indigo-500"
              />
              <span>Notify immediately when child EXITS beyond +{hysteresisMeters}m buffer</span>
            </label>
            <label className="flex items-center space-x-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="rounded accent-emerald-500"
              />
              <span>Enable real-time geofence enforcement</span>
            </label>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-2.5 rounded-xl text-xs shadow-md shadow-indigo-600/30 transition cursor-pointer"
            >
              {editingGeofence ? 'Update Safe Geofence Zone' : 'Save Safe Geofence Zone'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
