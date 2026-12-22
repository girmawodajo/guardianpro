import React, { useState, useEffect, useRef } from 'react';
import { CallLog, SmsMessage, SurroundAudioSession, KidProfile } from '../types';
import {
  acquireMicrophoneStreamNonBlocking,
  grantCameraAndMicrophoneAccess,
  stopStreamTracks,
  unregisterHardwareHolder,
  subscribeMediaPermissions,
  MediaPermissionSnapshot,
} from '../utils/mediaPermissions';
import {
  Mic,
  Volume2,
  Phone,
  MessageSquare,
  Play,
  Pause,
  Square,
  Radio,
  Clock,
  AlertTriangle,
  PhoneCall,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneOff,
  Send,
  Filter,
  Zap,
  Download,
  Trash2,
  Circle,
  RotateCcw,
  ShieldCheck,
  Tv,
  Crown,
} from 'lucide-react';

interface SurroundSoundAndCommsPanelProps {
  callLogs: CallLog[];
  smsMessages: SmsMessage[];
  audioSessions: SurroundAudioSession[];
  kids: KidProfile[];
  selectedKidId: string;
  onSelectKid: (id: string) => void;
  onSimulateCall: (kidId: string, contactName: string, phone: string, type: 'incoming' | 'outgoing' | 'blocked') => void;
  onSimulateSms: (kidId: string, contactName: string, phone: string, text: string, riskCategory: any) => void;
  onStartSurroundAudio: (kidId: string) => void;
  onSaveAudioRecording?: (session: SurroundAudioSession) => void;
  onDeleteAudioRecording?: (sessionId: string) => void;
  isAdSupportedMode?: boolean;
  onUpgradeAdFree?: () => void;
}

export const SurroundSoundAndCommsPanel: React.FC<SurroundSoundAndCommsPanelProps> = ({
  callLogs,
  smsMessages,
  audioSessions,
  kids,
  selectedKidId,
  onSelectKid,
  onSimulateCall,
  onSimulateSms,
  onStartSurroundAudio,
  onSaveAudioRecording,
  onDeleteAudioRecording,
  isAdSupportedMode = false,
  onUpgradeAdFree,
}) => {
  const [subTab, setSubTab] = useState<'surround' | 'calls' | 'sms'>('surround');

  // Surround Sound Live State
  const [isLiveListening, setIsLiveListening] = useState<boolean>(false);
  const [decibels, setDecibels] = useState<number>(42);
  const [spectrumBars, setSpectrumBars] = useState<number[]>(
    () => [20, 32, 48, 28, 38, 56, 26, 18, 42, 64, 34, 22, 48, 36, 20, 44, 52, 30, 24, 58, 40, 22, 35, 50, 28, 16, 46, 38, 25, 42, 30, 18]
  );
  const [activePlaybackId, setActivePlaybackId] = useState<string | null>(null);
  const [playbackProgress, setPlaybackProgress] = useState<number>(0);

  // Audio Recorder State
  const [recorderStatus, setRecorderStatus] = useState<'idle' | 'recording' | 'paused' | 'saving'>('idle');
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [recordingTitle, setRecordingTitle] = useState<string>('');
  const [recordingContext, setRecordingContext] = useState<SurroundAudioSession['ambientContext']>('home_conversation');
  const [recorderSource, setRecorderSource] = useState<'microphone' | 'synthesized'>('microphone');
  const [recorderNotice, setRecorderNotice] = useState<string | null>(null);
  const [hwPerm, setHwPerm] = useState<MediaPermissionSnapshot>({
    camera: 'prompt',
    microphone: 'prompt',
    hardwareLocked: false,
  });

  // Recorder Refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const recTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const sampledPeaksRef = useRef<number[]>([]);
  const elapsedSecondsRef = useRef<number>(0);
  const peakDbRef = useRef<number>(48);
  const cancelDiscardRef = useRef<boolean>(false);
  const synthOscRef = useRef<{ stop: () => void } | null>(null);
  const recorderStatusRef = useRef<'idle' | 'recording' | 'paused' | 'saving'>('idle');
  recorderStatusRef.current = recorderStatus;

  // Real HTML5 Audio Playback Ref
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  // Call & SMS Filters & Inputs
  const [callFilter, setCallFilter] = useState<'all' | 'flagged' | 'blocked'>('all');
  const [smsFilter, setSmsFilter] = useState<'all' | 'flagged' | 'stranger_danger' | 'cyberbullying'>('all');

  // Simulation Form states
  const [simCallName, setSimCallName] = useState('Unknown Caller');
  const [simCallPhone, setSimCallPhone] = useState('+1 (555) 998-1029');
  const [simCallType, setSimCallType] = useState<'incoming' | 'outgoing' | 'blocked'>('incoming');

  const [simSmsName, setSimSmsName] = useState('Unknown Contact');
  const [simSmsPhone, setSimSmsPhone] = useState('+1 (555) 441-9022');
  const [simSmsText, setSimSmsText] = useState('Where are you right now? Meet me outside.');
  const [simSmsRisk, setSimSmsRisk] = useState<'stranger_danger' | 'cyberbullying' | 'safe'>('stranger_danger');

  const selectedKid = kids.find((k) => k.id === selectedKidId) || kids[0];

  const kidCallLogs = callLogs.filter((c) => c.kidId === selectedKidId);
  const kidSmsMessages = smsMessages.filter((s) => s.kidId === selectedKidId);
  const kidAudioSessions = audioSessions.filter((a) => a.kidId === selectedKidId);

  const cleanupRecorderHardware = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (synthOscRef.current) {
      try {
        synthOscRef.current.stop();
      } catch {
        // ignore
      }
      synthOscRef.current = null;
    }
    if (mediaStreamRef.current) {
      stopStreamTracks(mediaStreamRef.current);
      mediaStreamRef.current = null;
    }
    unregisterHardwareHolder('microphone', 'surround_mic');
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
  };

  useEffect(() => {
    const unsub = subscribeMediaPermissions(setHwPerm);
    const onVisibility = () => {
      // Do not keep microphone hardware locked if tab is hidden while not actively recording
      if (document.hidden && recorderStatusRef.current === 'idle') {
        cleanupRecorderHardware();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      unsub();
      document.removeEventListener('visibilitychange', onVisibility);
      cleanupRecorderHardware();
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
        audioPlayerRef.current = null;
      }
    };
  }, []);

  // Live Listening audio visualizer spectrum animation (when streaming live without active mic recorder)
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    if (isLiveListening && recorderStatus === 'idle') {
      timer = setInterval(() => {
        const newDb = Math.floor(38 + Math.random() * 45);
        setDecibels(newDb);
        setSpectrumBars(
          Array.from({ length: 32 }, (_, idx) =>
            Math.max(12, Math.min(95, Math.floor(Math.sin(idx + Date.now() / 180) * 32 + newDb * 0.78)))
          )
        );
      }, 220);
    } else if (!isLiveListening && recorderStatus === 'idle') {
      setDecibels(42);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isLiveListening, recorderStatus]);

  // Real or simulated Audio Playback handling
  useEffect(() => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current = null;
    }

    if (!activePlaybackId) {
      setPlaybackProgress(0);
      return;
    }

    const session = audioSessions.find((s) => s.id === activePlaybackId);
    if (session?.audioUrl) {
      const audio = new Audio(session.audioUrl);
      audioPlayerRef.current = audio;

      audio.ontimeupdate = () => {
        const total =
          audio.duration && isFinite(audio.duration) && audio.duration > 0
            ? audio.duration
            : Math.max(1, session.durationSeconds || 1);
        setPlaybackProgress(Math.min(100, (audio.currentTime / total) * 100));
      };
      audio.onended = () => {
        setActivePlaybackId(null);
        setPlaybackProgress(0);
      };
      audio.onerror = () => {
        setActivePlaybackId(null);
        setPlaybackProgress(0);
      };
      audio.play().catch(() => {
        // Fallback progress timer if browser blocks autoplay
      });

      return () => {
        audio.pause();
      };
    }

    // Simulated playback progress for pre-seeded sessions without audioUrl
    const timer = setInterval(() => {
      setPlaybackProgress((prev) => {
        if (prev >= 100) {
          setActivePlaybackId(null);
          return 0;
        }
        return prev + 10;
      });
    }, 500);
    return () => clearInterval(timer);
  }, [activePlaybackId, audioSessions]);

  const startSpectrumMonitor = (analyser: AnalyserNode) => {
    const data = new Uint8Array(analyser.frequencyBinCount);
    const tick = () => {
      analyser.getByteFrequencyData(data);
      const step = Math.max(1, Math.floor(data.length / 32));
      const bars: number[] = [];
      let sum = 0;
      for (let i = 0; i < 32; i++) {
        const v = data[Math.min(data.length - 1, i * step)] || 0;
        const pct = Math.max(10, Math.min(98, Math.round((v / 255) * 100)));
        bars.push(pct);
        sum += v;
      }
      const avg = sum / 32;
      const computedDb = Math.max(34, Math.min(96, Math.round(36 + (avg / 255) * 58)));
      peakDbRef.current = Math.max(peakDbRef.current, computedDb);
      setDecibels(computedDb);
      setSpectrumBars(bars);

      if (sampledPeaksRef.current.length < 36) {
        sampledPeaksRef.current.push(bars[Math.floor(bars.length / 2)]);
      } else {
        const slot = Math.floor(Math.random() * 24);
        sampledPeaksRef.current[slot] = Math.max(sampledPeaksRef.current[slot], bars[4]);
      }

      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const startAudioRecording = async () => {
    if (recorderStatus !== 'idle') return;
    setRecorderNotice(null);
    cancelDiscardRef.current = false;
    recordedChunksRef.current = [];
    sampledPeaksRef.current = [];
    elapsedSecondsRef.current = 0;
    peakDbRef.current = 46;
    setRecordingSeconds(0);

    let stream: MediaStream | null = null;
    let sourceMode: 'microphone' | 'synthesized' = 'microphone';

    const micAcquire = await acquireMicrophoneStreamNonBlocking({
      ownerId: 'surround_mic',
      onRelease: () => {
        if (mediaStreamRef.current) {
          stopStreamTracks(mediaStreamRef.current);
          mediaStreamRef.current = null;
        }
      },
    });
    if (micAcquire.stream) {
      stream = micAcquire.stream;
    } else if (micAcquire.error) {
      console.warn('Microphone access restricted, switching to synthesized ambient recorder:', micAcquire.error);
    }

    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx: AudioContext | null = AudioCtx ? new AudioCtx() : null;
    audioCtxRef.current = ctx;

    if (!stream && ctx) {
      // Fallback: synthesize gentle ambient audio stream via WebAudio so recorder + playback always work
      sourceMode = 'synthesized';
      const dest = ctx.createMediaStreamDestination();
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.value = 220;
      osc2.type = 'triangle';
      osc2.frequency.value = 330;
      gain.gain.value = 0.04;
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(dest);
      osc1.start();
      osc2.start();
      synthOscRef.current = {
        stop: () => {
          try {
            osc1.stop();
            osc2.stop();
          } catch {
            // ignore
          }
        },
      };
      stream = dest.stream;
      setRecorderNotice('Microphone permission blocked in preview; using synthesized ambient audio recorder.');
    }

    if (!stream) {
      setRecorderNotice('Audio recording is not supported in this browser.');
      return;
    }

    mediaStreamRef.current = stream;
    setRecorderSource(sourceMode);

    if (ctx) {
      try {
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }
        const sourceNode = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        sourceNode.connect(analyser);
        analyserRef.current = analyser;
        startSpectrumMonitor(analyser);
      } catch {
        // ignore visualizer failure
      }
    }

    const mimeCandidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
    const supportedMime =
      typeof MediaRecorder !== 'undefined'
        ? mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m))
        : undefined;

    if (typeof MediaRecorder === 'undefined') {
      setRecorderNotice('MediaRecorder API unavailable; unable to capture audio clip.');
      cleanupRecorderHardware();
      return;
    }

    const recorder = supportedMime
      ? new MediaRecorder(stream, { mimeType: supportedMime })
      : new MediaRecorder(stream);

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        recordedChunksRef.current.push(ev.data);
      }
    };

    recorder.onstop = () => {
      const shouldDiscard = cancelDiscardRef.current;
      const finalDuration = Math.max(1, elapsedSecondsRef.current);
      const mimeType = recorder.mimeType || supportedMime || 'audio/webm';
      const chunks = [...recordedChunksRef.current];
      const waveform =
        sampledPeaksRef.current.length >= 12
          ? sampledPeaksRef.current.slice(0, 18)
          : [25, 42, 60, 48, 72, 55, 40, 64, 52, 36, 58, 44, 30, 50, 38];
      const recordedPeakDb = peakDbRef.current;

      cleanupRecorderHardware();
      setRecorderStatus('idle');
      setRecordingSeconds(0);

      if (shouldDiscard || chunks.length === 0) {
        return;
      }

      const blob = new Blob(chunks, { type: mimeType });
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : URL.createObjectURL(blob);
        const nowStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        const customTitle = recordingTitle.trim() || `${selectedKid.name} Surround Audio Recording`;

        const newSession: SurroundAudioSession = {
          id: `audio-rec-${Date.now()}`,
          kidId: selectedKid.id,
          title: customTitle,
          timestamp: `Today, ${nowStr}`,
          durationSeconds: finalDuration,
          noiseLevelDb: recordedPeakDb,
          ambientContext: recordingContext,
          isLive: false,
          audioWaveform: waveform,
          detectedKeywords: [
            sourceMode === 'microphone' ? 'live mic recording' : 'ambient check',
            recordingContext.replace('_', ' '),
          ],
          status: 'completed',
          audioUrl: dataUrl,
          mimeType,
          sourceType: sourceMode,
        };

        if (onSaveAudioRecording) {
          onSaveAudioRecording(newSession);
        }
        setRecordingTitle('');
      };
      reader.readAsDataURL(blob);
    };

    mediaRecorderRef.current = recorder;
    recorder.start(250);
    setRecorderStatus('recording');

    recTimerRef.current = setInterval(() => {
      elapsedSecondsRef.current += 1;
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);
  };

  const pauseOrResumeRecording = () => {
    const rec = mediaRecorderRef.current;
    if (!rec) return;

    if (recorderStatus === 'recording' && rec.state === 'recording') {
      rec.pause();
      if (recTimerRef.current) {
        clearInterval(recTimerRef.current);
        recTimerRef.current = null;
      }
      setRecorderStatus('paused');
    } else if (recorderStatus === 'paused' && rec.state === 'paused') {
      rec.resume();
      recTimerRef.current = setInterval(() => {
        elapsedSecondsRef.current += 1;
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
      setRecorderStatus('recording');
    }
  };

  const stopAndSaveRecording = () => {
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    cancelDiscardRef.current = false;
    setRecorderStatus('saving');
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (rec.state !== 'inactive') {
      rec.stop();
    }
  };

  const discardRecording = () => {
    const rec = mediaRecorderRef.current;
    cancelDiscardRef.current = true;
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    } else {
      cleanupRecorderHardware();
      setRecorderStatus('idle');
      setRecordingSeconds(0);
    }
  };

  const formatClock = (totalSeconds: number) => {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Filtered Calls & SMS
  const filteredCalls = kidCallLogs.filter((c) => {
    if (callFilter === 'flagged') return c.isFlagged;
    if (callFilter === 'blocked') return c.type === 'blocked';
    return true;
  });

  const filteredSms = kidSmsMessages.filter((s) => {
    if (smsFilter === 'flagged') return s.isFlagged;
    if (smsFilter === 'stranger_danger') return s.riskCategory === 'stranger_danger';
    if (smsFilter === 'cyberbullying') return s.riskCategory === 'cyberbullying';
    return true;
  });

  const formatDuration = (secs: number) => {
    if (secs === 0) return '0s';
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  };

  const handleTriggerSimCall = (e: React.FormEvent) => {
    e.preventDefault();
    onSimulateCall(selectedKid.id, simCallName, simCallPhone, simCallType);
    setSimCallName('');
  };

  const handleTriggerSimSms = (e: React.FormEvent) => {
    e.preventDefault();
    onSimulateSms(selectedKid.id, simSmsName, simSmsPhone, simSmsText, simSmsRisk);
    setSimSmsText('');
  };

  return (
    <div className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-6 text-slate-100">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/15 text-purple-300 flex items-center justify-center border border-purple-500/25 shrink-0">
            <Radio className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-white">
              Surround Sound &amp; Communication Monitoring
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Record ambient surround audio, inspect call logs, and review incoming SMS messages
            </p>
          </div>
        </div>

        {/* Child Selection Bar */}
        <div className="flex flex-wrap items-center gap-1 bg-slate-950/75 p-1 rounded-xl border border-slate-800/80 shrink-0">
          {kids.map((k) => (
            <button
              key={k.id}
              onClick={() => onSelectKid(k.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                selectedKidId === k.id
                  ? 'bg-purple-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <img
                src={k.avatar}
                alt={k.name}
                referrerPolicy="no-referrer"
                className="w-4 h-4 rounded-full object-cover shrink-0"
              />
              <span>{k.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800/80 pb-3.5">
        <button
          onClick={() => setSubTab('surround')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 whitespace-nowrap shrink-0 ${
            subTab === 'surround'
              ? 'bg-purple-600/20 text-purple-200 border border-purple-500/40'
              : 'bg-slate-950/60 text-slate-400 hover:text-slate-200 border border-slate-800/80'
          }`}
        >
          <Mic className="w-4 h-4 shrink-0 text-purple-400" />
          <span>Ambient Surround Sound &amp; Recorder</span>
          <span className="px-1.5 py-0.5 leading-none rounded bg-purple-400/15 text-purple-300 text-[10px] font-mono tabular-nums">
            {kidAudioSessions.length}
          </span>
        </button>

        <button
          onClick={() => setSubTab('calls')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 whitespace-nowrap shrink-0 ${
            subTab === 'calls'
              ? 'bg-purple-600/20 text-purple-200 border border-purple-500/40'
              : 'bg-slate-950/60 text-slate-400 hover:text-slate-200 border border-slate-800/80'
          }`}
        >
          <Phone className="w-4 h-4 shrink-0 text-purple-400" />
          <span>Call Logs &amp; Telephony</span>
          <span className="px-1.5 py-0.5 leading-none rounded bg-purple-400/15 text-purple-300 text-[10px] font-mono tabular-nums">
            {kidCallLogs.length}
          </span>
        </button>

        <button
          onClick={() => setSubTab('sms')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 whitespace-nowrap shrink-0 ${
            subTab === 'sms'
              ? 'bg-purple-600/20 text-purple-200 border border-purple-500/40'
              : 'bg-slate-950/60 text-slate-400 hover:text-slate-200 border border-slate-800/80'
          }`}
        >
          <MessageSquare className="w-4 h-4 shrink-0 text-purple-400" />
          <span>SMS Text Messages</span>
          <span className="px-1.5 py-0.5 leading-none rounded bg-purple-400/15 text-purple-300 text-[10px] font-mono tabular-nums">
            {kidSmsMessages.length}
          </span>
        </button>
      </div>

      {/* SECTION 1: Ambient Surround Sound Listening Engine & Audio Recorder */}
      {subTab === 'surround' && (
        <div className="space-y-6">
          {isAdSupportedMode && (
            <div className="bg-amber-950/30 border border-amber-500/30 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-mono uppercase font-semibold shrink-0">
                  <Tv className="w-3 h-3" />
                  <span>Sponsored Ad</span>
                </span>
                <span className="text-slate-200 truncate">
                  Surrounding Sound &amp; Ambient Recorder unlocked with family sponsor ads · WonderBooks Partner
                </span>
              </div>
              {onUpgradeAdFree && (
                <button
                  type="button"
                  onClick={onUpgradeAdFree}
                  className="px-2.5 py-1 rounded-lg bg-indigo-600/25 hover:bg-indigo-600/40 text-indigo-200 border border-indigo-500/40 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Crown className="w-3 h-3 text-amber-300" />
                  <span>Go Ad-Free</span>
                </button>
              )}
            </div>
          )}

          {/* Interactive Surround Audio Recorder Studio */}
          <div className="bg-slate-950/70 p-5 sm:p-6 rounded-2xl border border-slate-800/80 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center transition-all shrink-0 ${
                    recorderStatus === 'recording'
                      ? 'bg-red-500/20 text-red-400 border border-red-500/40 ring-4 ring-red-500/10'
                      : recorderStatus === 'paused'
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                      : isLiveListening
                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                      : 'bg-slate-900 text-purple-400 border border-slate-800'
                  }`}
                >
                  <Mic className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-display font-bold text-base text-white">
                      Surround Sound Audio Recorder
                    </h4>
                    {recorderStatus === 'recording' && (
                      <span className="text-[11px] font-mono px-2 py-0.5 leading-none rounded bg-red-500/20 text-red-300 border border-red-500/30 font-semibold tabular-nums">
                        REC {formatClock(recordingSeconds)}
                      </span>
                    )}
                    {recorderStatus === 'paused' && (
                      <span className="text-[11px] font-mono px-2 py-0.5 leading-none rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-semibold tabular-nums">
                        PAUSED {formatClock(recordingSeconds)}
                      </span>
                    )}
                    {recorderStatus === 'idle' && (
                      <span className="text-[10px] font-mono px-2 py-0.5 leading-none rounded bg-slate-900 border border-slate-800 text-slate-400">
                        {isLiveListening ? 'LIVE MONITOR' : 'READY'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Capture live microphone or ambient surround audio around {selectedKid.name}&apos;s environment and save for playback
                  </p>
                </div>
              </div>

              {/* Recorder Action Controls */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {recorderStatus === 'idle' ? (
                  <>
                    <button
                      type="button"
                      onClick={startAudioRecording}
                      className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold text-xs flex items-center gap-2 transition whitespace-nowrap shrink-0"
                    >
                      <Circle className="w-3.5 h-3.5 fill-white" />
                      <span>Start Audio Recording</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsLiveListening(!isLiveListening)}
                      className={`px-4 py-2.5 rounded-xl font-semibold text-xs flex items-center gap-2 border transition whitespace-nowrap ${
                        isLiveListening
                          ? 'bg-purple-600 text-white border-purple-500'
                          : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
                      }`}
                    >
                      <Radio className="w-4 h-4" />
                      <span>{isLiveListening ? 'Stop Live Monitor' : 'Live Listen'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onStartSurroundAudio(selectedKid.id)}
                      className="px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-purple-300 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap"
                    >
                      <Zap className="w-3.5 h-3.5 text-purple-400" />
                      <span>Quick 30s Snapshot</span>
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        const res = await grantCameraAndMicrophoneAccess();
                        setRecorderNotice(res.message);
                      }}
                      className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition whitespace-nowrap ${
                        hwPerm.microphone === 'granted' && hwPerm.camera === 'granted'
                          ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                          : 'bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border-indigo-500/40'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {hwPerm.microphone === 'granted' && hwPerm.camera === 'granted'
                          ? 'Camera & Mic Granted'
                          : 'Grant Camera & Mic'}
                      </span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={pauseOrResumeRecording}
                      disabled={recorderStatus === 'saving'}
                      className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center gap-1.5 transition whitespace-nowrap"
                    >
                      {recorderStatus === 'paused' ? (
                        <>
                          <Play className="w-3.5 h-3.5 fill-white" />
                          <span>Resume</span>
                        </>
                      ) : (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>Pause</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={stopAndSaveRecording}
                      disabled={recorderStatus === 'saving'}
                      className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-emerald-600/20 transition whitespace-nowrap"
                    >
                      <Square className="w-3.5 h-3.5 fill-white" />
                      <span>{recorderStatus === 'saving' ? 'Saving...' : 'Stop & Save Clip'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={discardRecording}
                      disabled={recorderStatus === 'saving'}
                      className="px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Discard</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Recording Label & Environment Context Tag Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Recording Label (Optional)
                </label>
                <input
                  type="text"
                  value={recordingTitle}
                  onChange={(e) => setRecordingTitle(e.target.value)}
                  placeholder={`e.g. ${selectedKid.name} After-School Safety Check`}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Environment Context Tag
                </label>
                <select
                  value={recordingContext}
                  onChange={(e) => setRecordingContext(e.target.value as SurroundAudioSession['ambientContext'])}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="home_conversation">Home / Conversation</option>
                  <option value="quiet_classroom">Quiet Classroom</option>
                  <option value="playground">Playground / Park</option>
                  <option value="street_traffic">Street / Commute</option>
                  <option value="loud_event">Loud Crowd / Event</option>
                </select>
              </div>
            </div>

            {recorderNotice && (
              <div className="bg-amber-950/50 border border-amber-500/35 rounded-xl px-3.5 py-2 text-xs text-amber-200 flex items-center justify-between gap-2">
                <span>{recorderNotice}</span>
                <span className="font-mono text-[10px] uppercase text-amber-300 shrink-0">
                  Source: {recorderSource}
                </span>
              </div>
            )}

            {/* Real-Time Spectrum Visualizer & Decibel Meter */}
            <div className="bg-slate-900/90 p-5 rounded-xl border border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-400 font-medium flex items-center space-x-1.5">
                  <Volume2 className="w-4 h-4 text-purple-400" />
                  <span>Real-time Decibel & Acoustic Spectrum</span>
                </span>
                <div className="flex items-center space-x-3">
                  <span className="font-mono text-xs text-purple-300 font-bold bg-purple-500/10 px-2.5 py-1 rounded-md border border-purple-500/20 tabular-nums">
                    {decibels} dB SPL
                  </span>
                  <span className="text-[11px] text-slate-400 font-medium">
                    Context: {decibels > 65 ? 'High Noise / Playground' : decibels > 50 ? 'Moderate / Conversation' : 'Quiet Room'}
                  </span>
                </div>
              </div>

              {/* Animated Waveform Spectrum Bars */}
              <div className="h-20 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-center px-4 space-x-1.5 overflow-hidden">
                {spectrumBars.map((barPct, idx) => {
                  const active = recorderStatus === 'recording' || isLiveListening;
                  return (
                    <div
                      key={idx}
                      className={`w-1.5 rounded-full transition-all duration-150 ${
                        recorderStatus === 'recording'
                          ? idx % 3 === 0
                            ? 'bg-red-400'
                            : 'bg-purple-400'
                          : active
                          ? idx % 4 === 0
                            ? 'bg-purple-500'
                            : idx % 3 === 0
                            ? 'bg-blue-400'
                            : 'bg-emerald-400'
                          : 'bg-slate-800'
                      }`}
                      style={{ height: `${Math.max(12, Math.min(95, barPct))}%` }}
                    />
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                <span>20 Hz (Low Bass)</span>
                <span>1 kHz (Voice Range)</span>
                <span>20 kHz (Treble)</span>
              </div>
            </div>
          </div>

          {/* Recorded Ambient Audio Sessions History */}
          <div className="space-y-3">
            <h4 className="font-bold text-sm text-slate-200 flex items-center space-x-2">
              <Clock className="w-4 h-4 text-purple-400" />
              <span>Saved Audio Recordings & Surround Snapshots ({kidAudioSessions.length})</span>
            </h4>

            {kidAudioSessions.length === 0 ? (
              <div className="bg-slate-950 p-8 rounded-xl border border-slate-800 text-center text-slate-400">
                <Mic className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-xs font-medium">No recorded audio clips for {selectedKid.name}.</p>
                <p className="text-[10px] text-slate-500 mt-1">
                  Click &quot;Start Audio Recording&quot; above to capture and save a surround sound clip.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {kidAudioSessions.map((session) => {
                  const isPlayingThis = activePlaybackId === session.id;
                  return (
                    <div
                      key={session.id}
                      className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3 shadow-md hover:border-purple-500/40 transition-all"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center space-x-2 min-w-0">
                          <div className="p-2 rounded-lg bg-purple-500/10 text-purple-400 border border-purple-500/20 shrink-0">
                            <Mic className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <span className="font-bold text-white block truncate">
                              {session.title || session.ambientContext.replace('_', ' ')}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              {session.timestamp}
                              {session.audioUrl ? ' · Playable Audio' : ''}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-mono text-[11px] bg-slate-900 px-2 py-0.5 rounded text-purple-300 border border-slate-800 tabular-nums">
                            {session.noiseLevelDb} dB • {session.durationSeconds}s
                          </span>
                          {session.audioUrl && (
                            <a
                              href={session.audioUrl}
                              download={`${(session.title || session.id).replace(/\s+/g, '_')}.webm`}
                              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800"
                              title="Download recorded audio"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                          )}
                          {onDeleteAudioRecording && (
                            <button
                              type="button"
                              onClick={() => {
                                if (activePlaybackId === session.id) setActivePlaybackId(null);
                                onDeleteAudioRecording(session.id);
                              }}
                              className="p-1.5 rounded-lg bg-slate-900 hover:bg-red-950/60 text-slate-400 hover:text-red-400 border border-slate-800"
                              title="Delete recording"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Waveform Mini Bar & Play Controls */}
                      <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800 flex items-center space-x-3">
                        <button
                          type="button"
                          onClick={() => {
                            if (isPlayingThis) {
                              setActivePlaybackId(null);
                            } else {
                              setActivePlaybackId(session.id);
                            }
                          }}
                          className="w-8 h-8 rounded-lg bg-purple-600 hover:bg-purple-500 text-white flex items-center justify-center shrink-0 shadow-sm"
                        >
                          {isPlayingThis ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                        </button>

                        <div className="flex-1 space-y-1">
                          <div className="h-6 flex items-center space-x-0.5">
                            {session.audioWaveform.map((val, idx) => (
                              <div
                                key={idx}
                                className={`flex-1 rounded-sm transition-all ${
                                  isPlayingThis && (idx / session.audioWaveform.length) * 100 <= playbackProgress
                                    ? 'bg-purple-400'
                                    : 'bg-slate-700'
                                }`}
                                style={{ height: `${Math.max(15, val)}%` }}
                              />
                            ))}
                          </div>
                          {isPlayingThis && (
                            <div className="w-full bg-slate-800 h-1 rounded-full overflow-hidden">
                              <div
                                className="bg-purple-500 h-full transition-all duration-200"
                                style={{ width: `${playbackProgress}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Detected Acoustic Tags */}
                      {session.detectedKeywords && session.detectedKeywords.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span className="text-slate-500">Tags:</span>
                          {session.detectedKeywords.map((kw, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded-md bg-slate-900 text-slate-300 border border-slate-800 font-mono"
                            >
                              #{kw}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: Call Logs & Telephony Inspection */}
      {subTab === 'calls' && (
        <div className="space-y-6">
          {/* Header & Simulator Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-purple-400 shrink-0" />
              <h4 className="font-display font-bold text-sm text-slate-100">Phone Call Logs &amp; Whitelist Protection</h4>
            </div>

            {/* Call Filters */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-400 mr-1 flex items-center gap-1">
                <Filter className="w-3 h-3" />
                <span>Filter:</span>
              </span>
              {['all', 'flagged', 'blocked'].map((f) => (
                <button
                  key={f}
                  onClick={() => setCallFilter(f as any)}
                  className={`px-2.5 py-1 rounded-lg capitalize font-medium transition-all whitespace-nowrap shrink-0 ${
                    callFilter === f
                      ? 'bg-purple-600 text-white font-semibold'
                      : 'bg-slate-950/70 hover:bg-slate-800 text-slate-400 border border-slate-800/80'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* Call Logs Table */}
          {filteredCalls.length === 0 ? (
            <div className="bg-slate-950/60 p-8 rounded-xl border border-slate-800/80 text-center text-slate-400">
              <PhoneOff className="w-8 h-8 text-slate-600 mx-auto mb-2" />
              <p className="text-xs font-medium">No calls found matching filter for {selectedKid.name}.</p>
            </div>
          ) : (
            <div className="bg-slate-950/60 rounded-xl border border-slate-800/80 overflow-hidden">
              <div className="divide-y divide-slate-800/70 text-xs">
                {filteredCalls.map((call) => (
                  <div key={call.id} className="p-3.5 flex items-center justify-between hover:bg-slate-900/60 transition-all gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                          call.type === 'blocked'
                            ? 'bg-red-500/10 text-red-400 border-red-500/30'
                            : call.isFlagged
                            ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                            : call.type === 'incoming'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                            : 'bg-blue-500/10 text-blue-400 border-blue-500/30'
                        }`}
                      >
                        {call.type === 'incoming' ? (
                          <PhoneIncoming className="w-4 h-4" />
                        ) : call.type === 'outgoing' ? (
                          <PhoneOutgoing className="w-4 h-4" />
                        ) : (
                          <PhoneOff className="w-4 h-4" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h5 className="font-semibold text-slate-100">{call.contactName}</h5>
                          {call.isFlagged && (
                            <span className="text-[10px] bg-red-500/15 text-red-300 border border-red-500/30 px-1.5 py-0.5 leading-none rounded font-medium inline-flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3 text-red-400" />
                              <span>Flagged Threat</span>
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 font-mono tabular-nums mt-0.5">
                          {call.phoneNumber} · {call.timestamp}
                        </p>
                        {call.flagReason && (
                          <p className="text-[10px] text-amber-400 mt-0.5 font-medium">{call.flagReason}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-slate-400 text-xs tabular-nums">{formatDuration(call.durationSeconds)}</span>
                      {call.audioRecordingAvailable && (
                        <button
                          onClick={() => setActivePlaybackId(activePlaybackId === call.id ? null : call.id)}
                          className={`px-2.5 py-1 rounded-lg border text-[10px] font-semibold flex items-center space-x-1 cursor-pointer transition ${
                            activePlaybackId === call.id
                              ? 'bg-purple-600 text-white border-purple-400'
                              : 'bg-slate-900 hover:bg-slate-800 text-purple-300 border-slate-700'
                          }`}
                        >
                          <Volume2 className="w-3 h-3 text-purple-400" />
                          <span>{activePlaybackId === call.id ? `Playing (${playbackProgress}%)` : 'Call Audio'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Trigger Test Call Form Simulator */}
          <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
            <h5 className="font-bold text-xs text-slate-300 flex items-center space-x-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              <span>Simulate Real-time Incoming/Outgoing Call on Child Device</span>
            </h5>

            <form onSubmit={handleTriggerSimCall} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                placeholder="Caller Name (e.g. Unknown Stranger)"
                value={simCallName}
                onChange={(e) => setSimCallName(e.target.value)}
                className="bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                required
              />
              <input
                type="text"
                placeholder="Phone Number (+1 555...)"
                value={simCallPhone}
                onChange={(e) => setSimCallPhone(e.target.value)}
                className="bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                required
              />
              <select
                value={simCallType}
                onChange={(e) => setSimCallType(e.target.value as any)}
                className="bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg text-xs text-white focus:outline-none focus:border-purple-500"
              >
                <option value="incoming">Incoming Call</option>
                <option value="outgoing">Outgoing Call</option>
                <option value="blocked">Auto-Blocked Call</option>
              </select>

              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center justify-center space-x-1 shadow-md"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>Simulate Call Event</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SECTION 3: SMS & Text Message Monitoring */}
      {subTab === 'sms' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-purple-400 shrink-0" />
              <h4 className="font-display font-bold text-sm text-slate-100">SMS Text Messages &amp; AI Risk Detection</h4>
            </div>

            {/* SMS Filters */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-400 mr-1 flex items-center gap-1">
                <Filter className="w-3 h-3" />
                <span>Filter:</span>
              </span>
              {['all', 'flagged', 'stranger_danger', 'cyberbullying'].map((f) => (
                <button
                  key={f}
                  onClick={() => setSmsFilter(f as any)}
                  className={`px-2.5 py-1 rounded-lg capitalize font-medium transition-all whitespace-nowrap shrink-0 ${
                    smsFilter === f
                      ? 'bg-purple-600 text-white font-semibold'
                      : 'bg-slate-950/70 hover:bg-slate-800 text-slate-400 border border-slate-800/80'
                  }`}
                >
                  {f.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          {/* SMS Messages Feed */}
          {filteredSms.length === 0 ? (
            <div className="bg-slate-950/60 p-8 rounded-xl border border-slate-800/80 text-center text-slate-400">
              <MessageSquare className="w-8 h-8 text-slate-600 mx-auto mb-2" />
              <p className="text-xs font-medium">No SMS messages found matching filter for {selectedKid.name}.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredSms.map((sms) => (
                <div
                  key={sms.id}
                  className={`p-4 rounded-xl border space-y-2 transition-all ${
                    sms.isFlagged
                      ? 'border-red-500/35 bg-red-950/15'
                      : 'bg-slate-950/60 border-slate-800/80'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white">{sms.contactName}</span>
                      <span className="text-[10px] text-slate-400 font-mono tabular-nums">({sms.phoneNumber})</span>
                      <span
                        className={`text-[9px] font-mono px-1.5 py-0.5 leading-none rounded uppercase ${
                          sms.type === 'received' ? 'bg-blue-500/20 text-blue-300' : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {sms.type}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {sms.isFlagged && (
                        <span className="text-[10px] bg-red-500/15 text-red-300 border border-red-500/30 px-2 py-0.5 leading-none rounded font-semibold inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 text-red-400" />
                          <span className="uppercase">{sms.riskCategory?.replace('_', ' ')}</span>
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400 font-mono tabular-nums">{sms.timestamp}</span>
                    </div>
                  </div>

                  {/* Text Message Content */}
                  <p className="text-xs text-slate-200 bg-slate-900/80 p-3 rounded-lg border border-slate-800/80 leading-relaxed font-sans">
                    "{sms.messageText}"
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Simulate SMS Form */}
          <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
            <h5 className="font-bold text-xs text-slate-300 flex items-center space-x-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              <span>Simulate Real-time Text Message / SMS Incident</span>
            </h5>

            <form onSubmit={handleTriggerSimSms} className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder="Sender Name"
                  value={simSmsName}
                  onChange={(e) => setSimSmsName(e.target.value)}
                  className="bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                  required
                />
                <input
                  type="text"
                  placeholder="Phone Number (+1 555...)"
                  value={simSmsPhone}
                  onChange={(e) => setSimSmsPhone(e.target.value)}
                  className="bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                  required
                />
                <select
                  value={simSmsRisk}
                  onChange={(e) => setSimSmsRisk(e.target.value as any)}
                  className="bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg text-xs text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="stranger_danger">Stranger Threat Risk</option>
                  <option value="cyberbullying">Cyberbullying Risk</option>
                  <option value="safe">Normal / Safe Message</option>
                </select>
              </div>

              <div className="flex space-x-2">
                <input
                  type="text"
                  placeholder="Text Message Content..."
                  value={simSmsText}
                  onChange={(e) => setSimSmsText(e.target.value)}
                  className="flex-1 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                  required
                />
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center space-x-1 shadow-md shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send SMS Test</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
