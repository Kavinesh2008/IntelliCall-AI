import React, { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { CallWaveform } from './CallWaveform';
import { Button } from './Button';
import { formatDuration } from '../../utils/format';

interface AudioPlayerProps {
  src?: string | null;
  title?: string;
  subtitle?: string;
  durationSeconds?: number;
  unavailableMessage?: string;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  src,
  title = 'Call Recording',
  subtitle,
  durationSeconds = 0,
  unavailableMessage = 'No call recording is available for this call or simulated MOCK session.',
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(durationSeconds);

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(durationSeconds);
  }, [src, durationSeconds]);

  if (!src) {
    return (
      <div className="neu-inset rounded-2xl p-6 text-center">
        <VolumeX className="mx-auto h-8 w-8 text-[#A9B7CA]" />
        <p className="mt-2.5 text-base font-bold text-[#F4F7FC]">Recording Unavailable</p>
        <p className="mt-1 text-sm text-[#A9B7CA]">{unavailableMessage}</p>
      </div>
    );
  }

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      try {
        await el.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
      }
    }
  };

  const toggleMute = () => {
    const el = audioRef.current;
    if (!el) return;
    el.muted = !muted;
    setMuted(!muted);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = audioRef.current;
    const next = Number(e.target.value);
    setCurrentTime(next);
    if (el) el.currentTime = next;
  };

  return (
    <div className="neu-elevated rounded-3xl p-5">
      <audio
        ref={audioRef}
        src={src}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(Math.round(d));
        }}
        onTimeUpdate={(e) => setCurrentTime(Math.floor(e.currentTarget.currentTime))}
        onEnded={() => setPlaying(false)}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-base font-bold text-[#F4F7FC]">{title}</p>
          {subtitle && <p className="text-xs font-medium text-[#A9B7CA]">{subtitle}</p>}
        </div>
        <a href={src} download target="_blank" rel="noreferrer">
          <Button size="sm" variant="secondary" leftIcon={<Download className="h-3.5 w-3.5" />}>
            Download
          </Button>
        </a>
      </div>

      <div className="mt-4">
        <CallWaveform active={playing} color="cyan" bars={16} className="h-9" />
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? 'Pause recording' : 'Play recording'}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-[#9275F5] to-[#23C6B7] text-white shadow-md transition hover:brightness-110"
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
        </button>

        <div className="flex-1">
          <input
            type="range"
            min={0}
            max={Math.max(1, duration)}
            value={Math.min(currentTime, Math.max(1, duration))}
            onChange={handleSeek}
            aria-label="Recording playback progress"
            className="w-full accent-[#38BDF8]"
          />
          <div className="mt-1 flex justify-between font-mono text-xs font-medium text-[#A9B7CA]">
            <span>{formatDuration(currentTime)}</span>
            <span>{formatDuration(duration)}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="neu-elevated rounded-xl p-2 text-[#A9B7CA] hover:text-[#F4F7FC]"
        >
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
};
