import React, { useState, useEffect, useRef } from 'react';
import { Phone, PhoneOff, Mic, MicOff, Volume2, VolumeX, Minimize2, Maximize2, ShieldAlert, Sparkles } from 'lucide-react';

interface VoiceCallModalProps {
  partnerName: string;
  partnerAvatar?: string;
  partnerEmail?: string;
  isSupport?: boolean;
  isOpen: boolean;
  onClose: (durationSeconds: number) => void;
}

export const VoiceCallModal: React.FC<VoiceCallModalProps> = ({
  partnerName,
  partnerAvatar,
  partnerEmail,
  isSupport,
  isOpen,
  onClose,
}) => {
  const [callState, setCallState] = useState<'calling' | 'ringing' | 'connected' | 'ended'>('calling');
  const [duration, setDuration] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState<boolean>(true);
  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const [audioLevel, setAudioLevel] = useState<number>(15);

  const audioContextRef = useRef<AudioContext | null>(null);
  const oscillatorRef = useRef<OscillatorNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  // Play outgoing ringing tone using Web Audio API
  const playRingtone = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      audioContextRef.current = ctx;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(425, ctx.currentTime); // Standard European/Asian dial tone frequency

      // Pulse pattern for ringback tone: 1s sound, 2s silence
      gain.gain.setValueAtTime(0, ctx.currentTime);
      
      const now = ctx.currentTime;
      for (let i = 0; i < 15; i++) {
        const start = now + i * 3;
        gain.gain.setValueAtTime(0.08, start);
        gain.gain.setValueAtTime(0, start + 1.2);
      }

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();

      oscillatorRef.current = osc;
      gainNodeRef.current = gain;
    } catch (e) {
      console.warn("Web Audio not supported or allowed yet", e);
    }
  };

  const stopRingtone = () => {
    try {
      if (oscillatorRef.current) {
        oscillatorRef.current.stop();
        oscillatorRef.current.disconnect();
        oscillatorRef.current = null;
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close();
        audioContextRef.current = null;
      }
    } catch (e) {
      console.warn("Error stopping audio", e);
    }
  };

  // Start Mic stream for visualizer
  const startMicCapture = async () => {
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;

        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new AudioCtx();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        const source = ctx.createMediaStreamSource(stream);
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const updateLevel = () => {
          if (!streamRef.current) return;
          analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const avg = sum / dataArray.length;
          setAudioLevel(Math.max(10, Math.min(100, avg * 1.6)));
          animationFrameRef.current = requestAnimationFrame(updateLevel);
        };
        updateLevel();
      }
    } catch (e) {
      console.log("Mic access not granted or unavailable, using simulated wave", e);
      // Fallback pulse interval
      const interval = setInterval(() => {
        setAudioLevel(Math.floor(20 + Math.random() * 60));
      }, 200);
      return () => clearInterval(interval);
    }
  };

  const stopMicCapture = () => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  // Call Lifecycle
  useEffect(() => {
    if (!isOpen) {
      stopRingtone();
      stopMicCapture();
      return;
    }

    setCallState('calling');
    setDuration(0);
    setIsMinimized(false);
    playRingtone();

    // After 1.5s -> ringing
    const t1 = setTimeout(() => {
      setCallState('ringing');
    }, 1500);

    // After 4.5s -> connected (answered)
    const t2 = setTimeout(() => {
      stopRingtone();
      setCallState('connected');
      startMicCapture();
    }, 4200);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      stopRingtone();
      stopMicCapture();
    };
  }, [isOpen]);

  // Duration Timer
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (callState === 'connected') {
      interval = setInterval(() => {
        setDuration(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [callState]);

  const handleEndCall = () => {
    setCallState('ended');
    stopRingtone();
    stopMicCapture();
    setTimeout(() => {
      onClose(duration);
    }, 800);
  };

  const toggleMute = () => {
    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach(track => {
        track.enabled = isMuted;
      });
    }
    setIsMuted(prev => !prev);
  };

  if (!isOpen) return null;

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainingSecs = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${remainingSecs.toString().padStart(2, '0')}`;
  };

  // Minimized Floating Bar
  if (isMinimized) {
    return (
      <div 
        id="minimized-voice-call"
        className="fixed bottom-20 right-6 z-50 flex items-center gap-3 saas-card bg-card/95 border border-[#536684]/45 p-3 rounded-2xl shadow-2xl backdrop-blur-xl animate-in slide-in-from-bottom-4 duration-200"
      >
        <div className="relative">
          {partnerAvatar ? (
            <img src={partnerAvatar} alt={partnerName} className="w-10 h-10 rounded-xl object-cover border border-[#536684]/40" />
          ) : (
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#303D59] to-[#536684] flex items-center justify-center font-bold text-[#DCE3EF] text-sm">
              {partnerName.charAt(0).toUpperCase()}
            </div>
          )}
          <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 rounded-full ring-2 ring-card animate-pulse" />
        </div>

        <div className="min-w-0 pr-2">
          <p className="text-xs font-bold text-foreground truncate max-w-[120px]">{partnerName}</p>
          <p className="text-[10px] font-mono tabular-nums text-[#303D59] dark:text-[#DCE3EF]">
            {callState === 'connected' ? formatTime(duration) : 'Qo\'ng\'iroq...'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="p-2 rounded-xl bg-muted hover:bg-secondary text-foreground transition-colors cursor-pointer"
          title="Kengaytirish"
        >
          <Maximize2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={handleEndCall}
          className="p-2 rounded-xl bg-destructive hover:bg-destructive/90 text-white transition-colors shadow-md cursor-pointer"
          title="Yakunlash"
        >
          <PhoneOff className="w-4 h-4" />
        </button>
      </div>
    );
  }

  // Full Screen Modal
  return (
    <div 
      id="voice-call-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111522]/60 dark:bg-[#111522]/85 backdrop-blur-xl p-4 animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-sm saas-card bg-card border border-[#536684]/35 rounded-3xl p-6 sm:p-8 shadow-2xl flex flex-col items-center justify-between min-h-[460px] overflow-hidden">
        
        {/* Top Header */}
        <div className="w-full flex items-center justify-between text-muted-foreground">
          <div className="flex items-center gap-1.5 text-xs text-[#303D59] dark:text-[#DCE3EF] bg-[#DCE3EF] dark:bg-[#536684]/15 px-2.5 py-1 rounded-full border border-[#536684]/35">
            <Sparkles className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '4s' }} />
            <span className="font-semibold tracking-wide">HD Voice Link</span>
          </div>

          <button
            type="button"
            onClick={() => setIsMinimized(true)}
            className="p-2 text-muted-foreground hover:text-foreground rounded-xl hover:bg-muted transition-colors cursor-pointer"
            title="Kichraytirish"
          >
            <Minimize2 className="w-4 h-4" />
          </button>
        </div>

        {/* Center: Avatar & Calling Info */}
        <div className="flex flex-col items-center text-center my-auto w-full">
          {/* Animated Avatar Rings */}
          <div className="relative mb-6">
            {callState === 'connected' ? (
              <div 
                className="absolute inset-0 rounded-full bg-[#536684]/25 animate-ping"
                style={{
                  transform: `scale(${1 + audioLevel / 150})`,
                  opacity: isMuted ? 0.1 : 0.4
                }}
              />
            ) : (
              <div className="absolute inset-0 rounded-full bg-[#98A9C4]/25 animate-ping" />
            )}
            
            <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-full p-1 bg-gradient-to-tr from-[#536684] via-[#98A9C4] to-[#98A9C4] shadow-lg">
              {partnerAvatar ? (
                <img 
                  src={partnerAvatar} 
                  alt={partnerName} 
                  className="w-full h-full rounded-full object-cover bg-secondary border-2 border-card" 
                />
              ) : (
                <div className="w-full h-full rounded-full bg-secondary flex items-center justify-center text-3xl font-black text-foreground border-2 border-card">
                  {partnerName.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
          </div>

          {/* User Name & Status */}
          <div className="flex items-center justify-center gap-2 mb-1">
            <h3 className="text-xl font-black text-foreground tracking-tight">{partnerName}</h3>
            {isSupport && (
              <span title="Rasmiy Support">
                <ShieldAlert className="w-4 h-4 text-[#1E263B] dark:text-[#DCE3EF]" />
              </span>
            )}
          </div>

          <p className="text-xs text-muted-foreground font-mono mb-4">
            {partnerEmail || 'CloudBot Cloud Member'}
          </p>

          {/* Call Status Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-muted/60 border border-border text-xs">
            {callState === 'calling' && (
              <span className="text-[#1E263B] dark:text-[#DCE3EF] font-medium animate-pulse flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#536684] animate-ping" />
                Qo'ng'iroq qilinmoqda...
              </span>
            )}
            {callState === 'ringing' && (
              <span className="text-[#303D59] dark:text-[#DCE3EF] font-medium animate-pulse flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#536684] animate-ping" />
                Gudok ketmoqda...
              </span>
            )}
            {callState === 'connected' && (
              <span className="text-emerald-600 dark:text-emerald-400 font-mono tabular-nums font-bold flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                {formatTime(duration)}
              </span>
            )}
            {callState === 'ended' && (
              <span className="text-destructive font-medium">
                Qo'ng'iroq yakunlandi
              </span>
            )}
          </div>

          {/* Live Audio Waveform visualizer when connected */}
          {callState === 'connected' && (
            <div className="flex items-center justify-center gap-1 mt-6 h-8">
              {[40, 70, 90, 60, 100, 75, 45, 85, 55, 95, 65, 35].map((h, i) => {
                const heightPercent = isMuted ? 15 : Math.max(15, Math.min(100, (audioLevel / 100) * h));
                return (
                  <div
                    key={i}
                    className="w-1 rounded-full bg-gradient-to-t from-[#536684] to-[#98A9C4] transition-all duration-75"
                    style={{ height: `${heightPercent}%` }}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Action Controls Bar */}
        <div className="w-full flex items-center justify-around pt-4 border-t border-border mt-4">
          {/* Mute Mic */}
          <button
            type="button"
            onClick={toggleMute}
            disabled={callState !== 'connected'}
            className={`p-3.5 rounded-2xl transition-all cursor-pointer border ${
              isMuted 
                ? 'bg-destructive/15 text-destructive border-destructive/35' 
                : 'bg-muted text-foreground hover:bg-secondary border-border'
            } disabled:opacity-40 disabled:cursor-not-allowed`}
            title={isMuted ? "Mikrofonni yoqish" : "Mikrofonni o'chirish"}
          >
            {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          {/* End Call Button */}
          <button
            type="button"
            onClick={handleEndCall}
            className="p-4 rounded-full bg-destructive hover:bg-destructive/90 text-white shadow-lg hover:scale-110 active:scale-95 transition-all cursor-pointer"
            title="Qo'ng'iroqni yakunlash"
          >
            <PhoneOff className="w-6 h-6" />
          </button>

          {/* Speaker Button */}
          <button
            type="button"
            onClick={() => setIsSpeakerOn(prev => !prev)}
            className={`p-3.5 rounded-2xl transition-all cursor-pointer border ${
              !isSpeakerOn 
                ? 'bg-[#98A9C4]/20 text-[#1E263B] dark:text-[#DCE3EF] border-[#536684]/40' 
                : 'bg-muted text-foreground hover:bg-secondary border-border'
            }`}
            title={isSpeakerOn ? "Karnayni o'chirish" : "Karnayni yoqish"}
          >
            {isSpeakerOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
        </div>

      </div>
    </div>
  );
};
