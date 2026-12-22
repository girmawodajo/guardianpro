import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { KidProfile } from '../types';
import {
  buildChildApkDirectUrl,
  buildChildDownloadPortalUrl,
  buildPairingShareMessage,
  ChildContactType,
  createInitialsAvatarDataUri,
  createPairingOnServer,
  generateDeviceConnectionKey,
  regeneratePairingOnServer,
  validateChildContact,
} from '../utils/devicePairing';
import { downloadApkWithValidation } from '../utils/clientApkGenerator';
import {
  Check,
  Copy,
  Download,
  KeyRound,
  Mail,
  Phone,
  QrCode,
  RefreshCw,
  Send,
  Share2,
  Smartphone,
  UserPlus,
  X,
} from 'lucide-react';

interface AddChildModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddChild: (kid: KidProfile) => void;
  onRegenerateKey?: (kidId: string, newKey: string) => void;
  onOpenChildPairing?: (pairingKey: string) => void;
}

const COUNTRY_CODES = [
  { code: '+251', label: '+251 (ET)' },
  { code: '+1', label: '+1 (US/CA)' },
  { code: '+44', label: '+44 (UK)' },
  { code: '+971', label: '+971 (UAE)' },
  { code: '+254', label: '+254 (KE)' },
  { code: '+49', label: '+49 (DE)' },
];

const DEVICE_PRESETS = [
  'Android Phone',
  'Samsung Galaxy A54',
  'Tecno Spark / Camon',
  'iPhone 14',
  'iPad Air',
  'Galaxy Tab A9',
];

export const AddChildModal: React.FC<AddChildModalProps> = ({
  isOpen,
  onClose,
  onAddChild,
  onRegenerateKey,
  onOpenChildPairing,
}) => {
  const [step, setStep] = useState<'form' | 'key_ready'>('form');
  const [name, setName] = useState('');
  const [age, setAge] = useState(11);
  const [deviceModel, setDeviceModel] = useState('Android Phone');
  const [contactType, setContactType] = useState<ChildContactType>('phone');
  const [countryCode, setCountryCode] = useState('+251');
  const [phoneInput, setPhoneInput] = useState('');
  const [gmailInput, setGmailInput] = useState('');
  const [pairingKey, setPairingKey] = useState(() => generateDeviceConnectionKey());
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [createdKid, setCreatedKid] = useState<KidProfile | null>(null);
  const [qrMode, setQrMode] = useState<'portal' | 'apk'>('portal');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedType, setCopiedType] = useState<'key' | 'link' | 'invite' | null>(null);
  const [sentNotice, setSentNotice] = useState<string | null>(null);
  const [isDownloadingApk, setIsDownloadingApk] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setStep('form');
      setName('');
      setAge(11);
      setDeviceModel('Android Phone');
      setContactType('phone');
      setCountryCode('+251');
      setPhoneInput('');
      setGmailInput('');
      setPairingKey(generateDeviceConnectionKey());
      setFormError(null);
      setCreatedKid(null);
      setQrMode('portal');
      setQrDataUrl('');
      setCopiedType(null);
      setSentNotice(null);
      setIsDownloadingApk(false);
    }
  }, [isOpen]);

  const activeKey = createdKid?.pairingKey || pairingKey;
  const activeKidId = createdKid?.id || 'child';
  const portalDownloadUrl = buildChildDownloadPortalUrl(activeKidId, activeKey);
  const directApkUrl = buildChildApkDirectUrl(activeKey);
  const activeDownloadUrl = qrMode === 'apk' ? directApkUrl : portalDownloadUrl;

  useEffect(() => {
    if (!isOpen || step !== 'key_ready' || !createdKid) return;
    let cancelled = false;
    QRCode.toDataURL(activeDownloadUrl, {
      width: 240,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url: string) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, step, createdKid, activeDownloadUrl]);

  if (!isOpen) return null;

  const handleGeneratePreviewKey = () => {
    setPairingKey(generateDeviceConnectionKey());
  };

  const handleAppendGmailDomain = () => {
    const base = gmailInput.trim().replace(/@.*$/, '');
    if (base) {
      setGmailInput(`${base}@gmail.com`);
      setFormError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('Please enter your child’s name.');
      return;
    }

    const rawContact = contactType === 'phone' ? phoneInput : gmailInput;
    const validation = validateChildContact(contactType, countryCode, rawContact);
    if (!validation.valid) {
      setFormError(validation.error || 'Please provide a valid phone number or Gmail address.');
      return;
    }

    setIsSaving(true);
    const cleanSlug = trimmedName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const newId = `${cleanSlug || 'child'}-${Date.now().toString(36)}`;
    const nowIso = new Date().toISOString();

    await createPairingOnServer({
      kidId: newId,
      kidName: trimmedName,
      contactType,
      contactValue: validation.normalizedValue,
      deviceModel: deviceModel.trim() || 'Android Phone',
      pairingKey,
    });

    const newKid: KidProfile = {
      id: newId,
      name: trimmedName,
      age: Number(age),
      avatar: createInitialsAvatarDataUri(trimmedName),
      deviceModel: deviceModel.trim() || 'Android Phone',
      contactType,
      contactValue: validation.normalizedValue,
      pairingKey,
      pairingStatus: 'pending',
      pairingKeyGeneratedAt: nowIso,
      batteryLevel: 96,
      isOnline: false,
      isDeviceLocked: false,
      isInternetPaused: false,
      currentLocation: {
        address: 'Awaiting initial device GPS sync',
        lat: 9.0192,
        lng: 38.7525,
        status: 'at_home',
        lastUpdated: 'Pending pairing',
      },
      screenTime: {
        usedMinutes: 0,
        dailyLimitMinutes: age < 12 ? 120 : 180,
        weekdayLimitMinutes: age < 12 ? 120 : 180,
        weekendLimitMinutes: age < 12 ? 180 : 240,
        exemptEducationalFromTotal: true,
        windDownMinutesBeforeBed: 15,
        categories: [
          { category: 'Educational', usedMinutes: 0, limitMinutes: 120, iconName: 'GraduationCap', color: '#10b981' },
          { category: 'Gaming', usedMinutes: 0, limitMinutes: 45, iconName: 'Gamepad2', color: '#f59e0b' },
          { category: 'Video Streaming', usedMinutes: 0, limitMinutes: 45, iconName: 'Video', color: '#6366f1' },
          { category: 'Social & Chat', usedMinutes: 0, limitMinutes: 15, iconName: 'MessageSquare', color: '#ec4899' },
        ],
      },
      schedules: [
        {
          id: `sch-${Date.now()}`,
          name: 'Bedtime Downtime',
          startTime: '20:30',
          endTime: '07:00',
          days: ['Mon', 'Tue', 'Wed', 'Thu', 'Sun'],
          isActive: true,
          type: 'bedtime',
        },
      ],
      contentFilters: {
        strictnessLevel: 'strict',
        safeSearchEnforced: true,
        youtubeRestrictedMode: true,
        blockedCategories: [
          { id: 'cat-adult', name: 'Adult Content', description: 'Blocks explicit media', isBlocked: true },
          { id: 'cat-gambling', name: 'Gambling', description: 'Blocks betting', isBlocked: true },
          { id: 'cat-violence', name: 'Gore & Violence', description: 'Blocks graphic violence', isBlocked: true },
        ],
        customBlockedWebsites: ['omegle.com'],
        customAllowedWebsites: ['khanacademy.org', 'duolingo.com'],
      },
      installedApps: [
        { id: 'app-duo', name: 'Duolingo', icon: 'Languages', category: 'education', status: 'allowed', usedMinutesToday: 0 },
        { id: 'app-khan', name: 'Khan Academy', icon: 'BookOpen', category: 'education', status: 'allowed', usedMinutesToday: 0 },
        { id: 'app-roblox', name: 'Roblox', icon: 'Gamepad2', category: 'games', status: 'time_limited', dailyLimitMinutes: 45, usedMinutesToday: 0 },
      ],
    };

    onAddChild(newKid);
    setCreatedKid(newKid);
    setIsSaving(false);
    setStep('key_ready');
  };

  const handleCopyText = async (type: 'key' | 'link' | 'invite') => {
    if (!createdKid) return;
    const text =
      type === 'key'
        ? activeKey
        : type === 'link'
        ? activeDownloadUrl
        : buildPairingShareMessage(
            createdKid.name,
            createdKid.contactValue || '',
            activeKey,
            createdKid.id
          );
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard fallback ignored cleanly
    }
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2200);
  };

  const handleRegenerateCreatedKey = async () => {
    if (!createdKid) return;
    const freshKey = generateDeviceConnectionKey();
    await regeneratePairingOnServer({
      kidId: createdKid.id,
      kidName: createdKid.name,
      contactType: createdKid.contactType || 'phone',
      contactValue: createdKid.contactValue || '',
      deviceModel: createdKid.deviceModel,
      pairingKey: freshKey,
    });
    setCreatedKid({ ...createdKid, pairingKey: freshKey });
    setPairingKey(freshKey);
    onRegenerateKey?.(createdKid.id, freshKey);
    setSentNotice(`Generated fresh key ${freshKey} and updated QR code & download link.`);
  };

  const handleDispatchInvite = () => {
    if (!createdKid) return;
    const channel = createdKid.contactType === 'gmail' ? 'Gmail' : 'SMS';
    setSentNotice(
      `Child app download link & key ${activeKey} prepared for ${channel} delivery to ${createdKid.contactValue}.`
    );
  };

  const handleShareLink = async () => {
    if (!createdKid) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `kidsGuardianPro Child App for ${createdKid.name}`,
          text: `Download kidsGuardianPro on ${createdKid.name}'s device and connect using key: ${activeKey}`,
          url: activeDownloadUrl,
        });
        return;
      } catch {
        // User cancelled or share unsupported
      }
    }
    await handleCopyText('invite');
  };

  const handleDownloadChildApk = async () => {
    setIsDownloadingApk(true);
    try {
      const result = await downloadApkWithValidation(
        '/api/download/guardianpath-companion.apk',
        true,
        activeKey,
        false
      );
      setSentNotice(
        `Downloaded ${result.filename} (${result.sizeFormatted}) pre-configured with pairing key ${activeKey}.`
      );
    } catch {
      setSentNotice('Unable to prepare APK download in this browser session. Use the QR code or download link above.');
    } finally {
      setIsDownloadingApk(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl text-slate-100 my-auto max-h-[94vh] flex flex-col">
        {/* Header */}
        <div className="relative px-10 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-center gap-2.5 text-center">
          <div className="p-2 bg-indigo-500/15 text-indigo-400 rounded-xl border border-indigo-500/30 shrink-0">
            {step === 'form' ? <UserPlus className="w-4 h-4" /> : <QrCode className="w-4 h-4" />}
          </div>
          <div>
            <h3 className="font-display font-bold text-base text-white">
              {step === 'form'
                ? 'Add New Child & Generate Download QR'
                : 'Child App Download Link & QR Code Ready'}
            </h3>
            <p className="text-[11px] text-slate-400">
              {step === 'form'
                ? 'Fill child credentials to generate a pairing key, app download link & QR code'
                : `Scan QR or open link on ${createdKid?.name || 'the child'}’s device to install & pair`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label="Close add child modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        {step === 'form' ? (
          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto">
            <div>
              <label className="text-xs text-slate-300 font-semibold block mb-1.5">
                Child’s Full Name
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Noah Miller or Hana Bekele"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-slate-300 font-semibold block mb-1.5">Age</label>
                <input
                  type="number"
                  min={3}
                  max={18}
                  value={age}
                  onChange={(e) => setAge(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white font-mono tabular-nums outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs text-slate-300 font-semibold block mb-1.5">
                  Child Device Model
                </label>
                <input
                  type="text"
                  list="kg-device-presets"
                  value={deviceModel}
                  onChange={(e) => setDeviceModel(e.target.value)}
                  placeholder="e.g. Android Phone, Samsung A54, iPhone 14"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <datalist id="kg-device-presets">
                  {DEVICE_PRESETS.map((preset) => (
                    <option key={preset} value={preset} />
                  ))}
                </datalist>
              </div>
            </div>

            {/* Contact Method Switcher: Phone Number or Gmail */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs text-slate-300 font-semibold">
                  Child’s Phone Number or Gmail
                </label>
                <span className="text-[11px] text-slate-400">Used to pair &amp; deliver app link</span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setContactType('phone');
                    setFormError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                    contactType === 'phone'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  <span>Phone Number</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setContactType('gmail');
                    setFormError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                    contactType === 'gmail'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span>Gmail Address</span>
                </button>
              </div>

              {contactType === 'phone' ? (
                <div className="flex gap-2">
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2.5 text-xs text-white font-mono outline-none focus:ring-2 focus:ring-indigo-500"
                    aria-label="Country code"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="091 234 5678"
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono placeholder-slate-500 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={gmailInput}
                    onChange={(e) => setGmailInput(e.target.value)}
                    placeholder="childname@gmail.com"
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono placeholder-slate-500 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  {gmailInput.trim() && !gmailInput.includes('@') && (
                    <button
                      type="button"
                      onClick={handleAppendGmailDomain}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-mono text-indigo-300 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      +@gmail.com
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Connection Key Preview & Generator */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-medium text-slate-400">
                  Device Connection Key
                </div>
                <div className="font-mono text-base font-bold text-emerald-400 tracking-wider tabular-nums mt-0.5">
                  {pairingKey}
                </div>
              </div>
              <button
                type="button"
                onClick={handleGeneratePreviewKey}
                className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-indigo-400" />
                <span>New Key</span>
              </button>
            </div>

            {formError && (
              <p className="text-xs text-rose-300 bg-rose-950/50 border border-rose-500/40 rounded-xl px-3 py-2">
                {formError}
              </p>
            )}

            <div className="pt-1 flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="btn-3d-shimmer flex-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-semibold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                <span>{isSaving ? 'Generating Link & QR...' : 'Generate Key, Link & QR Code'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="p-5 sm:p-6 space-y-4 overflow-y-auto">
            {/* Child & Credential Summary */}
            <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-slate-800">
              <div className="flex items-center gap-3 min-w-0">
                {createdKid && (
                  <img
                    src={createdKid.avatar}
                    alt={createdKid.name}
                    className="w-11 h-11 rounded-full shrink-0 border border-slate-700"
                  />
                )}
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm text-white truncate">
                    {createdKid?.name} · Age {createdKid?.age}
                  </div>
                  <div className="text-xs text-slate-400 truncate mt-0.5">
                    {createdKid?.contactType === 'gmail' ? 'Gmail' : 'Phone'}:{' '}
                    <span className="font-mono text-slate-200">{createdKid?.contactValue}</span>
                    {' · '}
                    <span>{createdKid?.deviceModel}</span>
                  </div>
                </div>
              </div>
              <span className="text-[11px] font-semibold text-amber-300 shrink-0">
                Pending Pair
              </span>
            </div>

            {/* Scannable QR Code + Connection Key Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center bg-slate-950 border border-indigo-500/40 rounded-2xl p-4">
              {/* Left: Scannable QR Code */}
              <div className="sm:col-span-5 flex flex-col items-center text-center space-y-2.5">
                <div className="bg-white p-2.5 rounded-xl shadow-lg">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`QR Code to download kidsGuardianPro for ${createdKid?.name || 'child device'}`}
                      className="w-36 h-36 object-contain"
                    />
                  ) : (
                    <div className="w-36 h-36 flex items-center justify-center text-slate-600 text-[11px]">
                      Generating QR...
                    </div>
                  )}
                </div>
                <div className="inline-flex items-center p-0.5 bg-slate-900 rounded-lg border border-slate-800 text-[10px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setQrMode('portal')}
                    className={`px-2 py-1 rounded-md transition cursor-pointer ${
                      qrMode === 'portal'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Install &amp; Pair
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrMode('apk')}
                    className={`px-2 py-1 rounded-md transition cursor-pointer ${
                      qrMode === 'apk'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Direct APK
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 leading-snug">
                  Scan with {createdKid?.name || 'child'}’s phone camera to open &amp; download the app
                </p>
              </div>

              {/* Right: Key & Download Link Actions */}
              <div className="sm:col-span-7 space-y-3 min-w-0">
                <div>
                  <div className="text-[11px] font-semibold text-indigo-300">
                    Device Connection Key
                  </div>
                  <div className="font-mono text-2xl font-bold tracking-widest text-white tabular-nums mt-0.5">
                    {activeKey}
                  </div>
                </div>

                {/* Child App Download Link */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-300">
                    {qrMode === 'apk' ? 'Direct Child APK Download Link' : 'Child Device Download & Pair Link'}
                  </div>
                  <div className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-emerald-300 truncate select-all">
                      {activeDownloadUrl}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyText('link')}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {copiedType === 'link' ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copiedType === 'link' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>

                {/* Quick Utility Buttons */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyText('key')}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedType === 'key' ? <Check className="w-3.5 h-3.5" /> : <KeyRound className="w-3.5 h-3.5" />}
                    <span>{copiedType === 'key' ? 'Key Copied' : 'Copy Key'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadChildApk}
                    disabled={isDownloadingApk}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isDownloadingApk ? 'Preparing APK...' : 'Download Child APK'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleShareLink}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedType === 'invite' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
                    <span>{copiedType === 'invite' ? 'Invite Copied' : 'Share Link'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRegenerateCreatedKey}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>New Key</span>
                  </button>
                </div>
              </div>
            </div>

            {sentNotice && (
              <div className="text-xs text-emerald-300 bg-emerald-950/40 border border-emerald-500/35 rounded-xl px-3.5 py-2.5">
                {sentNotice}
              </div>
            )}

            {/* Actions Footer */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleDispatchInvite}
                className="flex-1 py-2.5 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5 text-indigo-400" />
                <span>
                  Send Link &amp; Key via {createdKid?.contactType === 'gmail' ? 'Gmail' : 'SMS'}
                </span>
              </button>

              {onOpenChildPairing && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenChildPairing(activeKey);
                    onClose();
                  }}
                  className="flex-1 py-2.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Open Child Device View</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="py-2.5 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
