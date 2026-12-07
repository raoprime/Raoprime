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
import {
  CURATED_YT_MUSIC_FALLBACK,
  getStemAudioUrl,
  RAOPRIME_TRACKS,
  STEMS_META,
} from '../constants/catalog';
import { clearCachedAudioUrl, resolveYoutubeAudioStream } from '../services/yt-audio';
import type { StemName, StudioTrack, YouTubeMusicSong } from '../types/raoprime';
import { getMusicCatalogFromFeed } from '../utils/message-helpers';
import { useApp } from './app-context';

export type AudioPlayerMode = 'music' | 'stems';
export type AudioEngineKind = 'native' | 'embed';
export type RepeatMode = 'off' | 'all' | 'one';

type StemVolumes = Record<StemName, number>;
type StemMuted = Record<StemName, boolean>;

export type EmbedBridgeCommander = (cmd: 'play' | 'pause' | 'seek' | 'rate', val?: number | string) => void;

export interface BridgePlaybackEvent {
  type: 'yt-bridge';
  event: 'ready' | 'state' | 'tick' | 'error';
  state?: number;
  currentTime?: number;
  duration?: number;
  code?: number;
}

interface AudioContextValue {
  playerMode: AudioPlayerMode;
  audioEngine: AudioEngineKind;
  tracks: StudioTrack[];
  currentTrack: StudioTrack;
  currentTrackIndex: number;
  currentMusicSong: YouTubeMusicSong | null;
  musicQueue: YouTubeMusicSong[];
  shuffleEnabled: boolean;
  repeatMode: RepeatMode;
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
  playMusicTrack: (song: YouTubeMusicSong, queue?: YouTubeMusicSong[], expandPlayer?: boolean) => Promise<void>;
  selectTrack: (index: number, autoPlay?: boolean) => void;
  togglePlayPause: () => void;
  playNextTrack: () => void;
  playPrevTrack: () => void;
  seekTo: (seconds: number) => void;
  cycleSpeed: () => void;
  setPlaybackSpeed: (rate: number) => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  setStemVolume: (stem: StemName, value: number) => void;
  toggleStemMute: (stem: StemName) => void;
  toggleStemSolo: (stem: StemName) => void;
  resetMixer: () => void;
  dismissMiniPlayer: () => void;
  playNextInQueue: (song: YouTubeMusicSong) => void;
  appendToQueue: (song: YouTubeMusicSong) => void;
  removeFromQueue: (songId: string) => void;
  sleepRemainingSec: number | null;
  setSleepTimerMinutes: (minutes: number | null) => void;
  registerEmbedCommander: (fn: EmbedBridgeCommander | null) => void;
  handleBridgeEvent: (ev: BridgePlaybackEvent) => void;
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

function parseDurationLabelToSec(label?: string): number {
  if (!label) return 180;
  const parts = String(label).split(':').map((n) => Number(n));
  if (parts.some((n) => Number.isNaN(n))) return 180;
  if (parts.length === 2) return Math.max(15, parts[0] * 60 + parts[1]);
  if (parts.length === 3) return Math.max(15, parts[0] * 3600 + parts[1] * 60 + parts[2]);
  return 180;
}

const AudioStudioContext = createContext<AudioContextValue | null>(null);

export function AudioProvider({ children }: { children: React.ReactNode }) {
  const {
    serverState,
    youtubeFeed,
    preferences,
    updatePreferences,
    recordHistoryItem,
    setActiveWatchVideo,
    pendingDeepTrackId,
    clearPendingDeepTrackId,
    showToast,
  } = useApp();

  const [playerMode, setPlayerMode] = useState<AudioPlayerMode>('music');
  const [audioEngine, setAudioEngine] = useState<AudioEngineKind>('native');
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [currentMusicSong, setCurrentMusicSong] = useState<YouTubeMusicSong | null>(null);
  const [musicQueue, setMusicQueue] = useState<YouTubeMusicSong[]>(CURATED_YT_MUSIC_FALLBACK);
  const [shuffleEnabled, setShuffleEnabled] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');

  const [hasStartedOnce, setHasStartedOnce] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [durationSec, setDurationSec] = useState(180);
  const [playbackRate, setPlaybackRate] = useState(preferences.defaultPlaybackRate || 1.0);

  const [stemVolumes, setStemVolumes] = useState<StemVolumes>(DEFAULT_VOLUMES);
  const [stemMuted, setStemMuted] = useState<StemMuted>(DEFAULT_MUTED);
  const [soloStem, setSoloStem] = useState<StemName | null>(null);
  const [isFullPlayerOpen, setFullPlayerOpen] = useState(false);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const sleepIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stemPlayersRef = useRef<Partial<Record<StemName, AudioPlayer>>>({});
  const musicPlayerRef = useRef<AudioPlayer | null>(null);
  const loadedStemKeyRef = useRef<string>('');
  const loadedMusicIdRef = useRef<string>('');
  const musicLoadSeqRef = useRef(0);
  const watchdogTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const embedCommanderRef = useRef<EmbedBridgeCommander | null>(null);

  const modeRef = useRef<AudioPlayerMode>(playerMode);
  modeRef.current = playerMode;
  const engineRef = useRef<AudioEngineKind>(audioEngine);
  engineRef.current = audioEngine;
  const autoAdvanceRef = useRef(preferences.autoPlayNextStem);
  autoAdvanceRef.current = preferences.autoPlayNextStem;
  const volumesRef = useRef(stemVolumes);
  volumesRef.current = stemVolumes;
  const mutedRef = useRef(stemMuted);
  mutedRef.current = stemMuted;
  const soloRef = useRef(soloStem);
  soloRef.current = soloStem;
  const musicQueueRef = useRef(musicQueue);
  musicQueueRef.current = musicQueue;
  const currentMusicRef = useRef(currentMusicSong);
  currentMusicRef.current = currentMusicSong;
  const shuffleRef = useRef(shuffleEnabled);
  shuffleRef.current = shuffleEnabled;
  const repeatRef = useRef(repeatMode);
  repeatRef.current = repeatMode;
  const directProxyAvailRef = useRef<boolean | undefined>(youtubeFeed?.directAudioAvailable);
  directProxyAvailRef.current = youtubeFeed?.directAudioAvailable;

  const currentTrack = RAOPRIME_TRACKS[currentTrackIndex] ?? RAOPRIME_TRACKS[0];
  const currentTrackIndexRef = useRef(currentTrackIndex);
  currentTrackIndexRef.current = currentTrackIndex;
  const selectTrackRef = useRef<(index: number, autoPlay?: boolean) => void>(() => {});
  const playMusicTrackRef = useRef<
    (song: YouTubeMusicSong, queue?: YouTubeMusicSong[], expandPlayer?: boolean) => Promise<void>
  >(async () => {});
  const finishingGuardRef = useRef<string>('');

  const clearWatchdog = useCallback(() => {
    if (watchdogTimerRef.current) {
      clearTimeout(watchdogTimerRef.current);
      watchdogTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
      allowsRecording: false,
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const targetRate = preferences.defaultPlaybackRate;
    if (!targetRate || targetRate === playbackRate) return;
    setPlaybackRate(targetRate);
    if (musicPlayerRef.current) {
      musicPlayerRef.current.playbackRate = targetRate;
    }
    if (engineRef.current === 'embed') {
      embedCommanderRef.current?.('rate', targetRate);
    }
    for (const meta of STEMS_META) {
      const p = stemPlayersRef.current[meta.key];
      if (p) p.playbackRate = targetRate;
    }
  }, [preferences.defaultPlaybackRate, playbackRate]);

  const applyMixLevels = useCallback(() => {
    const vols = volumesRef.current;
    const muted = mutedRef.current;
    const solo = soloRef.current;
    for (const meta of STEMS_META) {
      const p = stemPlayersRef.current[meta.key];
      if (!p) continue;
      const isAudible = solo ? solo === meta.key : !muted[meta.key];
      p.muted = !isAudible;
      p.volume = isAudible ? vols[meta.key] : 0;
    }
  }, []);

  const disposeAllPlayers = useCallback(() => {
    clearWatchdog();
    if (musicPlayerRef.current) {
      try {
        if (Platform.OS !== 'web') musicPlayerRef.current.clearLockScreenControls();
        musicPlayerRef.current.pause();
        musicPlayerRef.current.remove();
      } catch {}
      musicPlayerRef.current = null;
      loadedMusicIdRef.current = '';
    }
    for (const meta of STEMS_META) {
      const p = stemPlayersRef.current[meta.key];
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
    stemPlayersRef.current = {};
    loadedStemKeyRef.current = '';
  }, [clearWatchdog]);

  useEffect(() => {
    return () => disposeAllPlayers();
  }, [disposeAllPlayers]);

  const advanceMusicQueue = useCallback((finishedSongId: string) => {
    if (finishingGuardRef.current === finishedSongId) return;
    finishingGuardRef.current = finishedSongId;

    const list = musicQueueRef.current.length > 0 ? musicQueueRef.current : CURATED_YT_MUSIC_FALLBACK;
    if (repeatRef.current === 'one') {
      if (engineRef.current === 'embed') {
        embedCommanderRef.current?.('seek', 0);
        embedCommanderRef.current?.('play', finishedSongId);
      } else if (musicPlayerRef.current) {
        musicPlayerRef.current.seekTo(0).catch(() => {});
        musicPlayerRef.current.play();
      }
      setTimeout(() => { finishingGuardRef.current = ''; }, 300);
      return;
    }

    const curIdx = list.findIndex((s) => s.id === finishedSongId);
    let nextIdx = curIdx + 1;
    if (shuffleRef.current && list.length > 1) {
      nextIdx = Math.floor(Math.random() * list.length);
      if (nextIdx === curIdx) nextIdx = (curIdx + 1) % list.length;
    }
    if (nextIdx >= list.length) {
      if (repeatRef.current === 'all' && list.length > 0) {
        nextIdx = 0;
      } else {
        setIsPlaying(false);
        setTimeout(() => { finishingGuardRef.current = ''; }, 300);
        return;
      }
    }
    const nextSong = list[nextIdx];
    setTimeout(() => {
      finishingGuardRef.current = '';
      if (nextSong) playMusicTrackRef.current(nextSong, list, false);
    }, 150);
  }, []);

  const activateEmbedFallback = useCallback(
    (song: YouTubeMusicSong) => {
      disposeAllPlayers();
      loadedMusicIdRef.current = song.id;
      engineRef.current = 'embed';
      setAudioEngine('embed');
      setIsBuffering(true);
      setIsPlaying(true);
      embedCommanderRef.current?.('play', song.id);
      const seq = musicLoadSeqRef.current;
      watchdogTimerRef.current = setTimeout(() => {
        if (seq !== musicLoadSeqRef.current) return;
        setIsBuffering(false);
      }, 6500);
    },
    [disposeAllPlayers],
  );

  /**
   * Plays an official YouTube Music song with dual-engine self-healing:
   * 1. Attempts direct native `audio/mp4` (`itag 140`) with matching headers + lock-screen controls.
   * 2. If host/device blocks direct stream or raises an error/stall, seamlessly activates `EmbedAudioBridge`
   *    at root so music plays 100% reliably across tabs & minimized mini-player.
   */
  const playMusicTrack = useCallback(
    async (song: YouTubeMusicSong, queue?: YouTubeMusicSong[], expandPlayer = false) => {
      const seq = ++musicLoadSeqRef.current;

      setActiveWatchVideo(null);
      setPlayerMode('music');
      modeRef.current = 'music';
      setCurrentMusicSong(song);
      if (queue && queue.length > 0) {
        setMusicQueue(queue);
        musicQueueRef.current = queue;
      }
      setHasStartedOnce(true);
      if (expandPlayer) setFullPlayerOpen(true);

      recordHistoryItem({
        id: song.id,
        kind: 'music',
        title: song.title,
        subtitle: song.artist,
        thumbnail: song.thumbnail,
        duration: song.duration,
        views: song.plays,
        ytMusicUrl: song.ytMusicUrl,
      }).catch(() => {});

      if (Platform.OS !== 'web') {
        setAudioModeAsync({
          playsInSilentMode: true,
          shouldPlayInBackground: true,
          interruptionMode: 'doNotMix',
          allowsRecording: false,
        }).catch(() => {});
      }

      if (loadedMusicIdRef.current === song.id) {
        if (engineRef.current === 'embed') {
          embedCommanderRef.current?.('play', song.id);
          setIsPlaying(true);
          return;
        }
        if (musicPlayerRef.current) {
          musicPlayerRef.current.play();
          setIsPlaying(true);
          return;
        }
      }

      disposeAllPlayers();
      setIsBuffering(true);
      setIsPlaying(false);
      setCurrentTimeSec(0);
      setDurationSec(parseDurationLabelToSec(song.duration));

      const resolved = await resolveYoutubeAudioStream(
        song.id,
        serverState.resolvedUrl,
        directProxyAvailRef.current,
      );
      if (seq !== musicLoadSeqRef.current) return;

      if (!resolved?.url) {
        activateEmbedFallback(song);
        return;
      }

      engineRef.current = 'native';
      setAudioEngine('native');

      try {
        loadedMusicIdRef.current = song.id;
        if (resolved.durationSec && resolved.durationSec > 0) {
          setDurationSec(resolved.durationSec);
        }

        const player = createAudioPlayer(
          {
            uri: resolved.url,
            ...(resolved.headers ? { headers: resolved.headers } : {}),
            name: `${song.title} — ${song.artist}`,
          },
          { updateInterval: 250 },
        );
        player.loop = repeatRef.current === 'one';
        player.playbackRate = playbackRate;
        player.volume = 1;
        musicPlayerRef.current = player;

        if (Platform.OS !== 'web') {
          try {
            player.setActiveForLockScreen(true, {
              title: song.title,
              artist: song.artist,
              albumTitle: 'Raoprime Music',
              artworkUrl: song.thumbnail,
            });
          } catch {}
        }

        let confirmedLoaded = false;
        watchdogTimerRef.current = setTimeout(() => {
          if (seq !== musicLoadSeqRef.current) return;
          if (!confirmedLoaded) {
            clearCachedAudioUrl(song.id);
            activateEmbedFallback(song);
          }
        }, 4800);

        player.addListener('playbackStatusUpdate', (status) => {
          if (seq !== musicLoadSeqRef.current) return;
          if (status.error) {
            clearWatchdog();
            clearCachedAudioUrl(song.id);
            activateEmbedFallback(song);
            return;
          }
          if (status.isLoaded || status.playing) {
            confirmedLoaded = true;
            clearWatchdog();
          }
          setIsBuffering(Boolean(status.isBuffering));
          setIsPlaying(Boolean(status.playing));
          if (typeof status.currentTime === 'number' && !Number.isNaN(status.currentTime)) {
            setCurrentTimeSec(status.currentTime);
          }
          if (typeof status.duration === 'number' && status.duration > 0) {
            setDurationSec(status.duration);
          }
          if (status.didJustFinish) {
            advanceMusicQueue(song.id);
          }
        });

        player.play();
        setIsPlaying(true);
      } catch {
        clearCachedAudioUrl(song.id);
        activateEmbedFallback(song);
      }
    },
    [
      activateEmbedFallback,
      advanceMusicQueue,
      clearWatchdog,
      disposeAllPlayers,
      playbackRate,
      recordHistoryItem,
      serverState.resolvedUrl,
      setActiveWatchVideo,
    ],
  );
  playMusicTrackRef.current = playMusicTrack;

  const ensurePlayersForTrack = useCallback(
    (trackIdx: number): boolean => {
      const track = RAOPRIME_TRACKS[trackIdx] ?? RAOPRIME_TRACKS[0];
      const targetKey = `${serverState.resolvedUrl}::${track.slug}`;
      if (loadedStemKeyRef.current === targetKey && stemPlayersRef.current.melody) {
        return true;
      }

      disposeAllPlayers();
      loadedStemKeyRef.current = targetKey;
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
          stemPlayersRef.current[meta.key] = player;
        }

        const primary = stemPlayersRef.current.melody;
        if (primary) {
          primary.addListener('playbackStatusUpdate', (status) => {
            if (modeRef.current !== 'stems') return;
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
                  stemPlayersRef.current[meta.key]?.pause();
                }
                setIsPlaying(false);
                setTimeout(() => { finishingGuardRef.current = ''; }, 140);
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
                albumTitle: 'Raoprime Studio Mixer',
                artworkUrl: `${serverState.resolvedUrl.replace(/\/+$/, '')}${track.thumbPath}`,
              });
            } catch {}
          }
        }

        applyMixLevels();
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to load audio mixer');
        return false;
      }
    },
    [applyMixLevels, disposeAllPlayers, playbackRate, serverState.resolvedUrl, showToast],
  );

  const playLoadedStems = useCallback(() => {
    applyMixLevels();
    for (const meta of STEMS_META) {
      const p = stemPlayersRef.current[meta.key];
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
      stemPlayersRef.current[meta.key]?.pause();
    }
    setIsPlaying(false);
  }, []);

  const selectTrack = useCallback(
    (index: number, autoPlay = true) => {
      musicLoadSeqRef.current++;
      setActiveWatchVideo(null);
      setPlayerMode('stems');
      modeRef.current = 'stems';
      engineRef.current = 'native';
      setAudioEngine('native');
      setCurrentMusicSong(null);
      const safeIdx =
        ((index % RAOPRIME_TRACKS.length) + RAOPRIME_TRACKS.length) % RAOPRIME_TRACKS.length;
      setCurrentTrackIndex(safeIdx);
      setHasStartedOnce(true);
      const ok = ensurePlayersForTrack(safeIdx);
      if (ok && autoPlay) {
        playLoadedStems();
      } else {
        pauseLoadedStems();
      }
    },
    [ensurePlayersForTrack, pauseLoadedStems, playLoadedStems, setActiveWatchVideo],
  );
  selectTrackRef.current = selectTrack;

  const togglePlayPause = useCallback(() => {
    if (modeRef.current === 'music' && currentMusicRef.current) {
      if (engineRef.current === 'embed') {
        if (isPlaying) {
          embedCommanderRef.current?.('pause');
          setIsPlaying(false);
        } else {
          embedCommanderRef.current?.('play', currentMusicRef.current.id);
          setIsPlaying(true);
        }
        return;
      }
      const p = musicPlayerRef.current;
      if (!p) {
        playMusicTrackRef.current(currentMusicRef.current, musicQueueRef.current, false);
        return;
      }
      if (isPlaying) {
        p.pause();
        setIsPlaying(false);
      } else {
        p.play();
        setIsPlaying(true);
      }
      return;
    }

    const ok = ensurePlayersForTrack(currentTrackIndex);
    if (!ok) return;
    if (isPlaying) {
      pauseLoadedStems();
    } else {
      playLoadedStems();
    }
  }, [currentTrackIndex, ensurePlayersForTrack, isPlaying, pauseLoadedStems, playLoadedStems]);

  const playNextTrack = useCallback(() => {
    if (modeRef.current === 'music' && currentMusicRef.current) {
      const list = musicQueueRef.current.length > 0 ? musicQueueRef.current : CURATED_YT_MUSIC_FALLBACK;
      const curIdx = list.findIndex((s) => s.id === currentMusicRef.current?.id);
      const nextIdx = shuffleRef.current && list.length > 1
        ? (curIdx + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length
        : (curIdx + 1) % list.length;
      playMusicTrackRef.current(list[nextIdx], list, false);
      return;
    }
    selectTrack(currentTrackIndex + 1, true);
  }, [currentTrackIndex, selectTrack]);

  const playPrevTrack = useCallback(() => {
    if (modeRef.current === 'music' && currentMusicRef.current) {
      if (currentTimeSec > 4) {
        if (engineRef.current === 'embed') {
          embedCommanderRef.current?.('seek', 0);
          setCurrentTimeSec(0);
          return;
        }
        if (musicPlayerRef.current) {
          musicPlayerRef.current.seekTo(0).catch(() => {});
          setCurrentTimeSec(0);
          return;
        }
      }
      const list = musicQueueRef.current.length > 0 ? musicQueueRef.current : CURATED_YT_MUSIC_FALLBACK;
      const curIdx = list.findIndex((s) => s.id === currentMusicRef.current?.id);
      const prevIdx = ((curIdx - 1) + list.length) % list.length;
      playMusicTrackRef.current(list[prevIdx], list, false);
      return;
    }
    selectTrack(currentTrackIndex - 1, true);
  }, [currentTimeSec, currentTrackIndex, selectTrack]);

  const seekTo = useCallback(
    (seconds: number) => {
      const clamped = Math.max(0, Math.min(seconds, durationSec || 180));
      setCurrentTimeSec(clamped);
      if (modeRef.current === 'music') {
        if (engineRef.current === 'embed') {
          embedCommanderRef.current?.('seek', clamped);
          return;
        }
        if (musicPlayerRef.current) {
          musicPlayerRef.current.seekTo(clamped).catch(() => {});
          return;
        }
      }
      for (const meta of STEMS_META) {
        stemPlayersRef.current[meta.key]?.seekTo(clamped).catch(() => {});
      }
    },
    [durationSec],
  );

  const setPlaybackSpeed = useCallback(
    (nextRate: number) => {
      const clamped = [0.85, 1, 1.25, 1.5].includes(nextRate) ? nextRate : 1.0;
      setPlaybackRate(clamped);
      if (engineRef.current === 'embed') {
        embedCommanderRef.current?.('rate', clamped);
      }
      if (musicPlayerRef.current) {
        musicPlayerRef.current.playbackRate = clamped;
      }
      for (const meta of STEMS_META) {
        const p = stemPlayersRef.current[meta.key];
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

  const toggleShuffle = useCallback(() => {
    setShuffleEnabled((s) => {
      const next = !s;
      showToast(next ? 'Shuffle on' : 'Shuffle off');
      return next;
    });
  }, [showToast]);

  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((prev) => {
      const next: RepeatMode = prev === 'all' ? 'one' : prev === 'one' ? 'off' : 'all';
      if (musicPlayerRef.current) {
        musicPlayerRef.current.loop = next === 'one';
      }
      showToast(next === 'one' ? 'Repeat current song' : next === 'all' ? 'Repeat playlist' : 'Repeat off');
      return next;
    });
  }, [showToast]);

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
    setStemVolumes(DEFAULT_VOLUMES);
    setStemMuted(DEFAULT_MUTED);
    setSoloStem(null);
    volumesRef.current = DEFAULT_VOLUMES;
    mutedRef.current = DEFAULT_MUTED;
    soloRef.current = null;
    applyMixLevels();
    showToast('Mixer levels reset');
  }, [applyMixLevels, showToast]);

  const dismissMiniPlayer = useCallback(() => {
    musicLoadSeqRef.current++;
    embedCommanderRef.current?.('pause');
    disposeAllPlayers();
    engineRef.current = 'native';
    setAudioEngine('native');
    setIsPlaying(false);
    setIsBuffering(false);
    setFullPlayerOpen(false);
    setHasStartedOnce(false);
  }, [disposeAllPlayers]);

  const playNextInQueue = useCallback(
    (song: YouTubeMusicSong) => {
      if (playerMode !== 'music' || !currentMusicRef.current) {
        playMusicTrackRef.current(song, [song, ...musicQueueRef.current.filter((s) => s.id !== song.id)], false);
        showToast(`Playing "${song.title}"`);
        return;
      }
      setMusicQueue((prev) => {
        const cleaned = prev.filter((s) => s.id !== song.id);
        const curIdx = cleaned.findIndex((s) => s.id === currentMusicRef.current?.id);
        const insertAt = curIdx >= 0 ? curIdx + 1 : 0;
        const next = [...cleaned.slice(0, insertAt), song, ...cleaned.slice(insertAt)];
        musicQueueRef.current = next;
        return next;
      });
      showToast(`Playing next: ${song.title}`);
    },
    [playerMode, showToast],
  );

  const appendToQueue = useCallback(
    (song: YouTubeMusicSong) => {
      if (playerMode !== 'music' || !currentMusicRef.current) {
        playMusicTrackRef.current(song, [song, ...musicQueueRef.current.filter((s) => s.id !== song.id)], false);
        showToast(`Playing "${song.title}"`);
        return;
      }
      setMusicQueue((prev) => {
        if (prev.some((s) => s.id === song.id)) {
          return prev;
        }
        const next = [...prev, song];
        musicQueueRef.current = next;
        return next;
      });
      showToast(`Added "${song.title}" to queue`);
    },
    [playerMode, showToast],
  );

  const removeFromQueue = useCallback((songId: string) => {
    setMusicQueue((prev) => {
      if (currentMusicRef.current?.id === songId) return prev;
      const next = prev.filter((s) => s.id !== songId);
      musicQueueRef.current = next;
      return next;
    });
  }, []);

  const pauseAllAudioQuietly = useCallback(() => {
    if (engineRef.current === 'embed') {
      embedCommanderRef.current?.('pause');
    }
    if (musicPlayerRef.current) {
      musicPlayerRef.current.pause();
    }
    for (const meta of STEMS_META) {
      stemPlayersRef.current[meta.key]?.pause();
    }
    setIsPlaying(false);
    setIsBuffering(false);
  }, []);

  const setSleepTimerMinutes = useCallback(
    (minutes: number | null) => {
      if (sleepIntervalRef.current) {
        clearInterval(sleepIntervalRef.current);
        sleepIntervalRef.current = null;
      }
      if (!minutes || minutes <= 0) {
        setSleepRemainingSec(null);
        showToast('Sleep timer off');
        return;
      }
      const totalSec = Math.round(minutes * 60);
      setSleepRemainingSec(totalSec);
      showToast(`Sleep timer set for ${minutes} min`);
      sleepIntervalRef.current = setInterval(() => {
        setSleepRemainingSec((prev) => {
          if (prev === null) return null;
          if (prev <= 1) {
            if (sleepIntervalRef.current) {
              clearInterval(sleepIntervalRef.current);
              sleepIntervalRef.current = null;
            }
            pauseAllAudioQuietly();
            showToast('Sleep timer paused audio');
            return null;
          }
          return prev - 1;
        });
      }, 1000);
    },
    [pauseAllAudioQuietly, showToast],
  );

  useEffect(() => {
    return () => {
      if (sleepIntervalRef.current) clearInterval(sleepIntervalRef.current);
    };
  }, []);

  useEffect(() => {
    if (!pendingDeepTrackId) return;
    const { musicSongs } = getMusicCatalogFromFeed(youtubeFeed);
    const pool = musicSongs.length > 0 ? musicSongs : CURATED_YT_MUSIC_FALLBACK;
    const matched = pool.find((s) => s.id === pendingDeepTrackId);
    const target: YouTubeMusicSong = matched || {
      id: pendingDeepTrackId,
      title: 'Raoprime Studio Track',
      artist: 'Raoprime',
      thumbnail: `https://i.ytimg.com/vi/${pendingDeepTrackId}/hqdefault.jpg`,
      plays: 0,
      showPlays: false,
      ytMusicUrl: `https://music.youtube.com/watch?v=${pendingDeepTrackId}`,
    };
    clearPendingDeepTrackId();
    playMusicTrackRef.current(target, pool, true);
  }, [clearPendingDeepTrackId, pendingDeepTrackId, youtubeFeed]);

  const registerEmbedCommander = useCallback((fn: EmbedBridgeCommander | null) => {
    embedCommanderRef.current = fn;
  }, []);

  const handleBridgeEvent = useCallback(
    (ev: BridgePlaybackEvent) => {
      if (modeRef.current !== 'music' || engineRef.current !== 'embed') return;
      if (ev.event === 'ready') {
        setIsBuffering(false);
        return;
      }
      if (typeof ev.duration === 'number' && ev.duration > 0) {
        setDurationSec(ev.duration);
      }
      if (typeof ev.currentTime === 'number' && !Number.isNaN(ev.currentTime)) {
        setCurrentTimeSec(ev.currentTime);
      }
      if (ev.event === 'state' || ev.event === 'tick') {
        if (ev.state === 1) {
          setIsPlaying(true);
          setIsBuffering(false);
        } else if (ev.state === 2) {
          setIsPlaying(false);
          setIsBuffering(false);
        } else if (ev.state === 3) {
          setIsBuffering(true);
        } else if (ev.state === 0 && currentMusicRef.current) {
          advanceMusicQueue(currentMusicRef.current.id);
        }
      }
      if (ev.event === 'error' && currentMusicRef.current) {
        setIsBuffering(false);
        setIsPlaying(false);
        showToast('Track restricted on embed — try Open on YouTube Music');
      }
    },
    [advanceMusicQueue, showToast],
  );

  const value = useMemo<AudioContextValue>(
    () => ({
      playerMode,
      audioEngine,
      tracks: RAOPRIME_TRACKS,
      currentTrack,
      currentTrackIndex,
      currentMusicSong,
      musicQueue,
      shuffleEnabled,
      repeatMode,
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
      playMusicTrack,
      selectTrack,
      togglePlayPause,
      playNextTrack,
      playPrevTrack,
      seekTo,
      cycleSpeed,
      setPlaybackSpeed,
      toggleShuffle,
      cycleRepeatMode,
      setStemVolume,
      toggleStemMute,
      toggleStemSolo,
      resetMixer,
      dismissMiniPlayer,
      playNextInQueue,
      appendToQueue,
      removeFromQueue,
      sleepRemainingSec,
      setSleepTimerMinutes,
      registerEmbedCommander,
      handleBridgeEvent,
    }),
    [
      playerMode,
      audioEngine,
      currentTrack,
      currentTrackIndex,
      currentMusicSong,
      musicQueue,
      shuffleEnabled,
      repeatMode,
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
      playMusicTrack,
      selectTrack,
      togglePlayPause,
      playNextTrack,
      playPrevTrack,
      seekTo,
      cycleSpeed,
      setPlaybackSpeed,
      toggleShuffle,
      cycleRepeatMode,
      setStemVolume,
      toggleStemMute,
      toggleStemSolo,
      resetMixer,
      dismissMiniPlayer,
      playNextInQueue,
      appendToQueue,
      removeFromQueue,
      sleepRemainingSec,
      setSleepTimerMinutes,
      registerEmbedCommander,
      handleBridgeEvent,
    ],
  );

  return <AudioStudioContext.Provider value={value}>{children}</AudioStudioContext.Provider>;
}

export function useAudioStudio(): AudioContextValue {
  const ctx = useContext(AudioStudioContext);
  if (!ctx) throw new Error('useAudioStudio must be used within AudioProvider');
  return ctx;
}
