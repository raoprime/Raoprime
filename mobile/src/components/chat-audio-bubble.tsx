import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { Colors, Fonts } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatDurationSeconds } from '../utils/message-helpers';

let activeVoicePlayerStopper: (() => void) | null = null;

function generateWaveformHeights(seed: string): number[] {
  const bars: number[] = [];
  let acc = 7;
  for (let i = 0; i < 22; i++) {
    acc = (acc * 31 + seed.charCodeAt(i % Math.max(1, seed.length)) + i * 7) % 100;
    bars.push(4 + (acc % 15));
  }
  return bars;
}

/**
 * WhatsApp/Telegram-grade inline audio & voice-note player inside ChatScreen bubbles.
 * Uses `expo-audio` cleanly on demand, auto-pauses competing voice bubbles, and supports 1x/1.5x/2x speed.
 */
export function ChatAudioBubble({
  uri,
  title,
  formattedSize,
  isVoice,
  isClient,
}: {
  uri: string;
  title: string;
  formattedSize?: string;
  isVoice?: boolean;
  isClient: boolean;
}) {
  const [playing, setPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [rate, setRate] = useState(1);
  const [trackWidth, setTrackWidth] = useState(1);

  const playerRef = useRef<AudioPlayer | null>(null);
  const bars = useMemo(() => generateWaveformHeights(title + uri), [title, uri]);

  useEffect(() => {
    return () => {
      if (playerRef.current) {
        try {
          playerRef.current.pause();
          playerRef.current.remove();
        } catch {}
        playerRef.current = null;
      }
    };
  }, [uri]);

  const stopLocal = () => {
    setPlaying(false);
    try {
      playerRef.current?.pause();
    } catch {}
  };

  const ensurePlayer = (): AudioPlayer | null => {
    if (playerRef.current) return playerRef.current;
    if (!uri) return null;
    try {
      const p = createAudioPlayer({ uri, name: title }, { updateInterval: 150 });
      p.loop = false;
      p.playbackRate = rate;
      p.addListener('playbackStatusUpdate', (status) => {
        setPlaying(Boolean(status.playing));
        if (typeof status.currentTime === 'number' && !Number.isNaN(status.currentTime)) {
          setCurrentSec(status.currentTime);
        }
        if (typeof status.duration === 'number' && status.duration > 0) {
          setDurationSec(status.duration);
        }
        if (status.didJustFinish) {
          setPlaying(false);
          setCurrentSec(0);
          p.seekTo(0).catch(() => {});
        }
      });
      playerRef.current = p;
      return p;
    } catch {
      return null;
    }
  };

  const togglePlay = () => {
    triggerSelectionHaptic();
    const p = ensurePlayer();
    if (!p) return;
    if (playing) {
      stopLocal();
      return;
    }
    if (activeVoicePlayerStopper && activeVoicePlayerStopper !== stopLocal) {
      activeVoicePlayerStopper();
    }
    activeVoicePlayerStopper = stopLocal;
    if (durationSec > 0 && currentSec >= durationSec - 0.1) {
      p.seekTo(0).catch(() => {});
    }
    p.play();
    setPlaying(true);
  };

  const cycleRate = () => {
    triggerSelectionHaptic();
    const speeds = [1, 1.5, 2];
    const next = speeds[(speeds.indexOf(rate) + 1) % speeds.length];
    setRate(next);
    if (playerRef.current) {
      playerRef.current.playbackRate = next;
    }
  };

  const pct = durationSec > 0 ? Math.min(1, Math.max(0, currentSec / durationSec)) : 0;
  const activeBars = Math.round(pct * bars.length);

  return (
    <View style={styles.root}>
      {!isVoice ? (
        <Text style={styles.fileTitle} numberOfLines={1}>
          {title}
        </Text>
      ) : null}

      <View style={styles.row}>
        <Pressable
          onPress={togglePlay}
          style={({ pressed }) => [
            styles.playBtn,
            isClient ? styles.playBtnClient : styles.playBtnProducer,
            pressed && { opacity: 0.78 },
          ]}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={playing ? `Pause ${title}` : `Play ${title}`}
        >
          <Feather
            name={playing ? 'pause' : 'play'}
            size={15}
            color={isClient ? '#1D4ED8' : Colors.textInverse}
            style={!playing ? { marginLeft: 1.5 } : undefined}
          />
        </Pressable>

        <Pressable
          onLayout={(e) => setTrackWidth(Math.max(1, e.nativeEvent.layout.width))}
          onPress={(e) => {
            if (!durationSec) return;
            const ratio = Math.min(1, Math.max(0, e.nativeEvent.locationX / trackWidth));
            const p = ensurePlayer();
            if (p) {
              p.seekTo(ratio * durationSec).catch(() => {});
              setCurrentSec(ratio * durationSec);
            }
          }}
          style={styles.waveBox}
          accessibilityRole="adjustable"
          accessibilityLabel={`Scrub ${title}`}
        >
          <View style={styles.waveBars}>
            {bars.map((h, i) => {
              const lit = i < activeBars;
              return (
                <View
                  key={i}
                  style={[
                    styles.bar,
                    { height: h },
                    lit
                      ? { backgroundColor: Colors.accentWhite }
                      : { backgroundColor: isClient ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.24)' },
                  ]}
                />
              );
            })}
          </View>
        </Pressable>

        <Pressable
          onPress={cycleRate}
          style={styles.speedPill}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`Audio speed ${rate}x`}
        >
          <Text style={styles.speedText}>{rate}x</Text>
        </Pressable>
      </View>

      <View style={styles.subRow}>
        <Text style={styles.metaText}>
          {playing || currentSec > 0
            ? `${formatDurationSeconds(currentSec)} / ${formatDurationSeconds(durationSec || currentSec)}`
            : durationSec > 0
              ? formatDurationSeconds(durationSec)
              : isVoice
                ? 'Voice memo'
                : 'Audio track'}
        </Text>
        {formattedSize ? <Text style={styles.metaText}>{formattedSize}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    minWidth: 214,
    maxWidth: 268,
    gap: 6,
    paddingTop: 2,
  },
  fileTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.accentWhite,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  playBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtnClient: {
    backgroundColor: Colors.accentWhite,
  },
  playBtnProducer: {
    backgroundColor: Colors.accentWhite,
  },
  waveBox: {
    flex: 1,
    paddingVertical: 6,
  },
  waveBars: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 20,
    gap: 2,
  },
  bar: {
    flex: 1,
    maxWidth: 3,
    borderRadius: 1.5,
  },
  speedPill: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  speedText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10.5,
    color: Colors.accentWhite,
    fontVariant: ['tabular-nums'],
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 10.5,
    color: 'rgba(255,255,255,0.72)',
    fontVariant: ['tabular-nums'],
  },
});
