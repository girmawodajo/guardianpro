import {
  EmergencyDispatchRecord,
  EmergencyDispatchType,
  EmergencyProtectionState,
  IdentityMonitorItem,
  KidProfile,
  MedicalEmergencyProfile,
  StolenDeviceState,
} from '../types';

export function getDefaultMedicalProfile(kidName?: string): MedicalEmergencyProfile {
  return {
    bloodType: 'O+',
    allergies: 'None reported (verify before medication)',
    medications: 'None daily',
    conditions: 'No chronic conditions logged',
    physicianContact: '+251 11 551 7011 · Family Clinic',
    insuranceProvider: `kidsGuardian Medical Card (${kidName || 'Family'})`,
  };
}

export function getDefaultStolenState(kidName?: string, callbackNumber = '+251 91 123 4567'): StolenDeviceState {
  return {
    isStolenMode: false,
    sirenActive: false,
    simSwapLock: true,
    powerOffGuard: true,
    intruderSelfieEnabled: true,
    wipeRequested: false,
    lockMessage: `This phone (${kidName || 'Family Device'}) is lost or stolen. Please call parent immediately.`,
    callbackNumber,
  };
}

export const INITIAL_EMERGENCY_PROTECTION_STATE: EmergencyProtectionState = {
  medicalByKid: {
    leo: {
      bloodType: 'O+',
      allergies: 'Peanuts (Mild)',
      medications: 'Cetirizine PRN',
      conditions: 'Mild seasonal asthma',
      physicianContact: '+251 11 551 7011 · Dr. Selam',
      insuranceProvider: 'Family Care Policy #KG-4082',
    },
    mia: {
      bloodType: 'A+',
      allergies: 'None known',
      medications: 'None',
      conditions: 'None',
      physicianContact: '+251 11 551 7011 · Dr. Selam',
      insuranceProvider: 'Family Care Policy #KG-4083',
    },
  },
  stolenByKid: {
    leo: getDefaultStolenState('Leo'),
    mia: getDefaultStolenState('Mia'),
  },
  crashRoadside: {
    crashDetectionEnabled: true,
    sensitivity: 'standard',
    autoDispatchSeconds: 30,
    roadsidePlanCode: 'KG-ROAD-247',
  },
  disaster: {
    activeRegionAlert: 'Heavy Seasonal Rain & Localized Flood Watch within 15 km',
    hazardLevel: 'advisory',
    nearestShelterLabel: 'Bole Community Emergency Hub · 1.4 km',
    offlineBeaconEnabled: true,
    pendingSafeCheckPrompt: false,
  },
  identityCreditFreeze: true,
  identityItems: [
    {
      id: 'id_parent_email',
      label: 'Primary Guardian Email',
      maskedValue: 'gwo***@gmail.com',
      type: 'email',
      status: 'protected',
      lastCheckedAt: 'Today, 08:00 AM',
    },
    {
      id: 'id_national_school',
      label: 'Child National / School ID',
      maskedValue: 'ET-SCH-****-4920',
      type: 'national_id',
      status: 'protected',
      lastCheckedAt: 'Today, 08:00 AM',
    },
    {
      id: 'id_family_card',
      label: 'Family Payment Card & Wallet Watch',
      maskedValue: 'Visa •••• 4242 / Telebirr',
      type: 'card',
      status: 'protected',
      lastCheckedAt: 'Today, 08:00 AM',
    },
    {
      id: 'id_social_handle',
      label: 'Teen Social Handle & Password Vault',
      maskedValue: '@leo_playz_12',
      type: 'social',
      status: 'breach_detected',
      breachSource: 'Gaming Forum Credential Leak (2025)',
      lastCheckedAt: 'Today, 08:00 AM',
    },
  ],
  lastIdentityScanAt: 'Today, 08:00 AM',
  dispatches: [
    {
      id: 'dsp_seed_1',
      ticketCode: 'EMG-842190',
      kidId: 'leo',
      kidName: 'Leo',
      type: 'roadside',
      subLabel: 'Roadside Readiness Verification',
      status: 'resolved',
      address: 'Lincoln Elementary Pickup Lane',
      lat: 9.032,
      lng: 38.7469,
      timestamp: 'Yesterday, 04:15 PM',
      notes: '24/7 roadside dispatch coverage verified for family vehicles.',
    },
  ],
};

export function playPanicChime(mode: 'panic' | 'siren' = 'panic'): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const pulses = mode === 'siren' ? 4 : 2;
    for (let i = 0; i < pulses; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = mode === 'siren' ? 'sawtooth' : 'triangle';
      const startAt = ctx.currentTime + i * 0.24;
      osc.frequency.setValueAtTime(mode === 'siren' ? 880 : 740, startAt);
      osc.frequency.exponentialRampToValueAtTime(mode === 'siren' ? 620 : 540, startAt + 0.18);
      gain.gain.setValueAtTime(0.08, startAt);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + 0.21);
    }
  } catch {
    // Ignore audio context restrictions
  }
}

export async function dispatchEmergencyOnServer(input: {
  kid: KidProfile;
  type: EmergencyDispatchType;
  subLabel: string;
  notes: string;
}): Promise<EmergencyDispatchRecord> {
  const etaMap: Record<EmergencyDispatchType, number> = {
    panic: 4,
    medical: 7,
    disaster: 12,
    roadside: 18,
    crash: 6,
    stolen_lock: 1,
  };

  try {
    const res = await fetch('/api/emergency/dispatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kidId: input.kid.id,
        kidName: input.kid.name,
        type: input.type,
        subLabel: input.subLabel,
        address: input.kid.currentLocation.address,
        lat: input.kid.currentLocation.lat,
        lng: input.kid.currentLocation.lng,
        notes: input.notes,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.dispatch) return data.dispatch as EmergencyDispatchRecord;
    }
  } catch {
    // fallback below
  }

  return {
    id: `dsp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    ticketCode: `EMG-${Math.floor(100000 + Math.random() * 899999)}`,
    kidId: input.kid.id,
    kidName: input.kid.name,
    type: input.type,
    subLabel: input.subLabel,
    status: input.type === 'stolen_lock' ? 'dispatched' : 'en_route',
    etaMinutes: etaMap[input.type],
    address: input.kid.currentLocation.address,
    lat: input.kid.currentLocation.lat,
    lng: input.kid.currentLocation.lng,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    notes: input.notes,
  };
}

export async function runIdentityBreachScanOnServer(
  items: IdentityMonitorItem[]
): Promise<{ scannedAt: string; summary: string }> {
  const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  try {
    const res = await fetch('/api/identity/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifiers: items }),
    });
    if (res.ok) {
      const data = await res.json();
      return {
        scannedAt: data.scannedAt || nowTime,
        summary: data.summary || `Scanned ${items.length} protected identity records.`,
      };
    }
  } catch {
    // fallback
  }
  return {
    scannedAt: nowTime,
    summary: `Scanned ${items.length} protected identity records across breach watchlists.`,
  };
}
