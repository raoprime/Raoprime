import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { getStemAudioUrl, RAOPRIME_TRACKS, STEMS_META } from '../constants/catalog';
import type { StemName, StudioTrack } from '../types/raoprime';
import { triggerImpactHaptic, triggerSelectionHaptic } from '../utils/haptics';
import { useApp } from './app-context';

type StemVolumes = Record<StemName, number>;
type StemMuted = Record<StemName, boolean>;

interface AudioContextValue {
  tracks: StudioTrack[];
  currentTrack: StudioTrack;
  currentTrackIndex: number;
  hasStartedOnce: boolean;
  isPlaying: boolean;
  isBuffering: boolean;
  currentTimeSec: number;
  durationSec: number;
  playbackRate: number;
  stemVolumes: StemVolumes;
  stemMuted: StemMuted;
  soloStem: StemName | null;
  isFullPlayerOpen: boolean;
  setFullPlayerOpen: (open: boolean) => void;
  selectTrack: (index: number, autoPlay?: boolean) => void;
  togglePlayPause: () => void;
  playNextTrack: () => void;
  playPrevTrack: () => void;
  seekTo: (seconds: number) => void;
  cycleSpeed: () => void;
  setPlaybackSpeed: (rate: number) => void;
  setStemVolume: (stem: StemName, value: number) => void;
  toggleStemMute: (stem: StemName) => void;
  toggleStemSolo: (stem: StemName) => void;
  resetMixer: () => void;
  dismissMiniPlayer: () => void;
}

const DEFAULT_VOLUMES: StemVolumes = {
  melody: 0.85,
  chords: 0.75,
  bass: 0.90,
  foley: 0.60,
};

const DEFAULT_MUTED: StemMuted = {
  melody: false,
  chords: false,
  bass: false,
  foley: false,
};

const AudioStudioContext = createContext<AudioContextValue | null>(null);

export function AudioProvider({ children }: { children: React.ReactNode }) {
  const { serverState, preferences, updatePreferences, showToast } = useApp();

  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [hasStartedOnce, setHasStartedOnce] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [durationSec, setDurationSec] = useState(RAOPRIME_TRACKS[0].durationSec);
  const [playbackRate, setPlaybackRate] = useState(preferences.defaultPlaybackRate || 1.0);
  const autoAdvanceRef = useRef(preferences.autoPlayNextStem);
  autoAdvanceRef.current = preferences.autoPlayNextStem;

  useEffect(() => {
    const targetRate = preferences.defaultPlaybackRate;
    if (!targetRate || targetRate === playbackRate) return;
    setPlaybackRate(targetRate);
    for (const meta of STEMS_META) {
      const p = playersRef.current[meta.key];
      if (p) p.playbackRate = targetRate;
    }
  }, [preferences.defaultPlaybackRate, playbackRate]);
  const [stemVolumes, setStemVolumes] = useState<StemVolumes>(DEFAULT_VOLUMES);
  const [stemMuted, setStemMuted] = useState<StemMuted>(DEFAULT_MUTED);
  const [soloStem, setSoloStem] = useState<StemName | null>(null);
  const [isFullPlayerOpen, setFullPlayerOpen] = useState(false);

  const playersRef = useRef<Partial<Record<StemName, AudioPlayer>>>({});
  const loadedKeyRef = useRef<string>('');
  const volumesRef = useRef(stemVolumes);
  volumesRef.current = stemVolumes;
  const mutedRef = useRef(stemMuted);
  mutedRef.current = stemMuted;
  const soloRef = useRef(soloStem);
  soloRef.current = soloStem;

  const currentTrack = RAOPRIME_TRACKS[currentTrackIndex] ?? RAOPRIME_TRACKS[0];
  const currentTrackIndexRef = useRef(currentTrackIndex);
  currentTrackIndexRef.current = currentTrackIndex;
  const selectTrackRef = useRef<(index: number, autoPlay?: boolean) => void>(() => {});
  const finishingGuardRef = useRef<string>('');

  // Configure background playback audio mode once
  useEffect(() => {
    if (Platform.OS === 'web') return;
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
      allowsRecording: false,
    }).catch(() => {});
  }, []);

  const applyMixLevels = useCallback(() => {
    const vols = volumesRef.current;
    const muted = mutedRef.current;
    const solo = soloRef.current;
    for (const meta of STEMS_META) {
      const p = playersRef.current[meta.key];
      if (!p) continue;
      const isAudible = solo ? solo === meta.key : !muted[meta.key];
      p.muted = !isAudible;
      p.volume = isAudible ? vols[meta.key] : 0;
    }
  }, []);

  const disposePlayers = useCallback(() => {
    for (const meta of STEMS_META) {
      const p = playersRef.current[meta.key];
      if (p) {
        try {
          if (Platform.OS !== 'web' && meta.key === 'melody') {
            p.clearLockScreenControls();
          }
          p.pause();
          p.remove();
        } catch {}
      }
    }
    playersRef.current = {};
    loadedKeyRef.current = '';
  }, []);

  useEffect(() => {
    return () => disposePlayers();
  }, [disposePlayers]);

  const ensurePlayersForTrack = useCallback(
    (trackIdx: number): boolean => {
      const track = RAOPRIME_TRACKS[trackIdx] ?? RAOPRIME_TRACKS[0];
      const targetKey = `${serverState.resolvedUrl}::${track.slug}`;
      if (loadedKeyRef.current === targetKey && playersRef.current.melody) {
        return true;
      }

      disposePlayers();
      loadedKeyRef.current = targetKey;
      setCurrentTimeSec(0);
      setDurationSec(track.durationSec);

      try {
        for (const meta of STEMS_META) {
          const uri = getStemAudioUrl(serverState.resolvedUrl, track.slug, meta.key);
          const player = createAudioPlayer(
            { uri, name: `${track.title} (${meta.label})` },
            { updateInterval: 200 },
          );
          player.loop = false;
          player.playbackRate = playbackRate;
          playersRef.current[meta.key] = player;
        }

        const primary = playersRef.current.melody;
        if (primary) {
          primary.addListener('playbackStatusUpdate', (status) => {
            setIsBuffering(Boolean(status.isBuffering));
            setIsPlaying(Boolean(status.playing));
            if (typeof status.currentTime === 'number' && !Number.isNaN(status.currentTime)) {
              setCurrentTimeSec(status.currentTime);
            }
            if (typeof status.duration === 'number' && status.duration > 0) {
              setDurationSec(status.duration);
            }
            if (status.didJustFinish && finishingGuardRef.current !== targetKey) {
              finishingGuardRef.current = targetKey;
              if (!autoAdvanceRef.current) {
                for (const meta of STEMS_META) {
                  playersRef.current[meta.key]?.pause();
                }
                setIsPlaying(false);
                setTimeout(() => {
                  finishingGuardRef.current = '';
                }, 140);
                return;
              }
              const nextIdx = (currentTrackIndexRef.current + 1) % RAOPRIME_TRACKS.length;
              setTimeout(() => {
                finishingGuardRef.current = '';
                selectTrackRef.current(nextIdx, true);
              }, 140);
            }
          });

          if (Platform.OS !== 'web') {
            try {
              primary.setActiveForLockScreen(true, {
                title: track.title,
                artist: track.artist,
                albumTitle: 'Raoprime 4-Stem Soundstage',
                artworkUrl: `${serverState.resolvedUrl.replace(/\/+$/, '')}${track.thumbPath}`,
              });
            } catch {}
          }
        }

        applyMixLevels();
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to load audio stems');
        return false;
      }
    },
    [applyMixLevels, disposePlayers, playbackRate, serverState.resolvedUrl, showToast],
  );

  const playLoadedStems = useCallback(() => {
    applyMixLevels();
    for (const meta of STEMS_META) {
      const p = playersRef.current[meta.key];
      if (!p) continue;
      if (p.duration > 0 && p.currentTime >= p.duration - 0.1) {
        p.seekTo(0).catch(() => {});
      }
      p.play();
    }
    setHasStartedOnce(true);
    setIsPlaying(true);
  }, [applyMixLevels]);

  const pauseLoadedStems = useCallback(() => {
    for (const meta of STEMS_META) {
      playersRef.current[meta.key]?.pause();
    }
    setIsPlaying(false);
  }, []);

  const selectTrack = useCallback(
    (index: number, autoPlay = true) => {
      const safeIdx = ((index % RAOPRIME_TRACKS.length) + RAOPRIME_TRACKS.length) % RAOPRIME_TRACKS.length;
      setCurrentTrackIndex(safeIdx);
      setHasStartedOnce(true);
      triggerSelectionHaptic();
      const ok = ensurePlayersForTrack(safeIdx);
      if (ok && autoPlay) {
        playLoadedStems();
      } else {
        pauseLoadedStems();
      }
    },
    [ensurePlayersForTrack, pauseLoadedStems, playLoadedStems],
  );
  selectTrackRef.current = selectTrack;

  const togglePlayPause = useCallback(() => {
    triggerImpactHaptic();
    const ok = ensurePlayersForTrack(currentTrackIndex);
    if (!ok) return;
    if (isPlaying) {
      pauseLoadedStems();
    } else {
      playLoadedStems();
    }
  }, [currentTrackIndex, ensurePlayersForTrack, isPlaying, pauseLoadedStems, playLoadedStems]);

  const playNextTrack = useCallback(() => {
    selectTrack(currentTrackIndex + 1, true);
  }, [currentTrackIndex, selectTrack]);

  const playPrevTrack = useCallback(() => {
    selectTrack(currentTrackIndex - 1, true);
  }, [currentTrackIndex, selectTrack]);

  const seekTo = useCallback((seconds: number) => {
    const clamped = Math.max(0, Math.min(seconds, durationSec || 20));
    setCurrentTimeSec(clamped);
    for (const meta of STEMS_META) {
      playersRef.current[meta.key]?.seekTo(clamped).catch(() => {});
    }
  }, [durationSec]);

  const setPlaybackSpeed = useCallback(
    (nextRate: number) => {
      const clamped = [0.85, 1, 1.25, 1.5].includes(nextRate) ? nextRate : 1.0;
      setPlaybackRate(clamped);
      triggerSelectionHaptic();
      for (const meta of STEMS_META) {
        const p = playersRef.current[meta.key];
        if (p) p.playbackRate = clamped;
      }
      updatePreferences({ defaultPlaybackRate: clamped });
    },
    [updatePreferences],
  );

  const cycleSpeed = useCallback(() => {
    const speeds = [1.0, 1.25, 1.5, 0.85];
    const nextIdx = (speeds.indexOf(playbackRate) + 1) % speeds.length;
    setPlaybackSpeed(speeds[nextIdx]);
  }, [playbackRate, setPlaybackSpeed]);

  const setStemVolume = useCallback(
    (stem: StemName, value: number) => {
      const clamped = Math.max(0, Math.min(1, value));
      setStemVolumes((prev) => {
        const next = { ...prev, [stem]: clamped };
        volumesRef.current = next;
        applyMixLevels();
        return next;
      });
    },
    [applyMixLevels],
  );

  const toggleStemMute = useCallback(
    (stem: StemName) => {
      triggerSelectionHaptic();
      setStemMuted((prev) => {
        const next = { ...prev, [stem]: !prev[stem] };
        mutedRef.current = next;
        applyMixLevels();
        return next;
      });
    },
    [applyMixLevels],
  );

  const toggleStemSolo = useCallback(
    (stem: StemName) => {
      triggerSelectionHaptic();
      setSoloStem((prev) => {
        const next = prev === stem ? null : stem;
        soloRef.current = next;
        applyMixLevels();
        return next;
      });
    },
    [applyMixLevels],
  );

  const resetMixer = useCallback(() => {
    triggerImpactHaptic();
    setStemVolumes(DEFAULT_VOLUMES);
    setStemMuted(DEFAULT_MUTED);
    setSoloStem(null);
    volumesRef.current = DEFAULT_VOLUMES;
    mutedRef.current = DEFAULT_MUTED;
    soloRef.current = null;
    applyMixLevels();
    showToast('Mix Lab channels reset');
  }, [applyMixLevels, showToast]);

  const dismissMiniPlayer = useCallback(() => {
    triggerSelectionHaptic();
    pauseLoadedStems();
    setFullPlayerOpen(false);
    setHasStartedOnce(false);
  }, [pauseLoadedStems]);

  const value = useMemo<AudioContextValue>(
    () => ({
      tracks: RAOPRIME_TRACKS,
      currentTrack,
      currentTrackIndex,
      hasStartedOnce,
      isPlaying,
      isBuffering,
      currentTimeSec,
      durationSec,
      playbackRate,
      stemVolumes,
      stemMuted,
      soloStem,
      isFullPlayerOpen,
      setFullPlayerOpen,
      selectTrack,
      togglePlayPause,
      playNextTrack,
      playPrevTrack,
      seekTo,
      cycleSpeed,
      setPlaybackSpeed,
      setStemVolume,
      toggleStemMute,
      toggleStemSolo,
      resetMixer,
      dismissMiniPlayer,
    }),
    [
      currentTrack,
      currentTrackIndex,
      hasStartedOnce,
      isPlaying,
      isBuffering,
      currentTimeSec,
      durationSec,
      playbackRate,
      stemVolumes,
      stemMuted,
      soloStem,
      isFullPlayerOpen,
      selectTrack,
      togglePlayPause,
      playNextTrack,
      playPrevTrack,
      seekTo,
      cycleSpeed,
      setPlaybackSpeed,
      setStemVolume,
      toggleStemMute,
      toggleStemSolo,
      resetMixer,
      dismissMiniPlayer,
    ],
  );

  return <AudioStudioContext.Provider value={value}>{children}</AudioStudioContext.Provider>;
}

export function useAudioStudio(): AudioContextValue {
  const ctx = useContext(AudioStudioContext);
  if (!ctx) throw new Error('useAudioStudio must be used within AudioProvider');
  return ctx;
}
