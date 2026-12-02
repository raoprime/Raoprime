import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandAssets, CURATED_SHORTS_FALLBACK } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { Colors, Fonts, Radii, Spacing, WebInputReset } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import {
  formatCompactViews,
  formatDurationSeconds,
  searchMediaCatalog,
  splitYoutubeFeed,
} from '../utils/message-helpers';
import { StudioImage } from './studio-image';

const SUGGESTIONS = ['Amit Saini', 'Hunkaar', 'Shorts', 'Lofi', 'Bhajan', 'Midnight Ragas'];

/**
 * YouTube-style full-screen Search overlay indexing Studio Stems, 9:16 Shorts,
 * and 16:9 Videos locally in <10ms.
 */
export function SearchModal() {
  const {
    isSearchOpen,
    setSearchOpen,
    youtubeFeed,
    setActiveWatchVideo,
    setActiveShortIndex,
    setActiveTab,
  } = useApp();
  const { tracks, selectTrack } = useAudioStudio();

  const [query, setQuery] = useState('');

  const { videos, shorts } = useMemo(() => {
    const split = splitYoutubeFeed(youtubeFeed);
    return {
      videos: split.videos,
      shorts: split.shorts.length ? split.shorts : CURATED_SHORTS_FALLBACK,
    };
  }, [youtubeFeed]);

  const results = useMemo(
    () => searchMediaCatalog(query, videos, shorts, tracks),
    [query, videos, shorts, tracks],
  );

  const hasResults =
    results.tracks.length > 0 || results.videos.length > 0 || results.shorts.length > 0;

  return (
    <Modal
      visible={isSearchOpen}
      animationType="fade"
      transparent={false}
      onRequestClose={() => setSearchOpen(false)}
    >
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <View style={styles.topBar}>
          <Pressable
            onPress={() => setSearchOpen(false)}
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Close search"
          >
            <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
          </Pressable>

          <View style={styles.inputBox}>
            <Ionicons name="search-outline" size={18} color={Colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search videos, Shorts, or stems..."
              placeholderTextColor={Colors.textMuted}
              autoFocus
              returnKeyType="search"
              style={styles.input}
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={Colors.textSecondary} />
              </Pressable>
            ) : null}
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollBody}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {SUGGESTIONS.map((s) => (
              <Pressable
                key={s}
                onPress={() => {
                  triggerSelectionHaptic();
                  setQuery(s);
                }}
                style={[styles.chip, query === s && styles.chipActive]}
              >
                <Text style={[styles.chipText, query === s && { color: Colors.textInverse }]}>
                  {s}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {!hasResults ? (
            <View style={styles.emptyWrap}>
              <Ionicons name="search" size={32} color={Colors.textMuted} />
              <Text style={styles.emptyTitle}>No matches for &quot;{query}&quot;</Text>
              <Text style={styles.emptySub}>
                Try searching Amit Saini, Shorts, Lofi, or ask the Studio Desk directly.
              </Text>
              <Pressable
                onPress={() => {
                  setSearchOpen(false);
                  setActiveTab('chat');
                }}
                style={styles.chatCta}
              >
                <Text style={styles.chatCtaText}>Ask Producer Desk</Text>
              </Pressable>
            </View>
          ) : null}

          {results.tracks.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>4-Stem Studio Audio</Text>
              {results.tracks.map((track) => {
                const trackIdx = tracks.findIndex((t) => t.slug === track.slug);
                const cover = BrandAssets.covers[track.slug] || BrandAssets.logo;
                return (
                  <Pressable
                    key={track.slug}
                    onPress={() => {
                      setSearchOpen(false);
                      selectTrack(Math.max(0, trackIdx), true);
                      setActiveTab('music');
                    }}
                    style={({ pressed }) => [styles.rowItem, pressed && { opacity: 0.78 }]}
                  >
                    <View style={styles.squareThumbWrap}>
                      <StudioImage source={cover} style={styles.squareThumb} />
                    </View>
                    <View style={styles.rowMeta}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {track.title}
                      </Text>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        {track.genre} · {formatDurationSeconds(track.durationSec)}
                      </Text>
                    </View>
                    <Ionicons name="play-circle" size={24} color={Colors.accentWhite} />
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {results.shorts.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Shorts</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.shortsRow}
              >
                {results.shorts.map((shortItem) => {
                  const fullIdx = shorts.findIndex((x) => x.id === shortItem.id);
                  return (
                    <Pressable
                      key={shortItem.id}
                      onPress={() => {
                        setSearchOpen(false);
                        setActiveShortIndex(Math.max(0, fullIdx));
                      }}
                      style={styles.shortCard}
                    >
                      <StudioImage source={{ uri: shortItem.thumbnail }} style={styles.shortImg} />
                      <View style={styles.shortScrim}>
                        <Text style={styles.shortTitle} numberOfLines={2}>
                          {shortItem.title}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          {results.videos.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Videos</Text>
              {results.videos.map((vid) => (
                <Pressable
                  key={vid.id}
                  onPress={() => {
                    setSearchOpen(false);
                    setActiveWatchVideo(vid);
                  }}
                  style={({ pressed }) => [styles.videoRow, pressed && { opacity: 0.8 }]}
                >
                  <View style={styles.videoThumbWrap}>
                    <StudioImage source={{ uri: vid.thumbnail }} style={styles.videoThumb} />
                  </View>
                  <View style={styles.rowMeta}>
                    <Text style={styles.rowTitle} numberOfLines={2}>
                      {vid.title}
                    </Text>
                    <Text style={styles.rowSub} numberOfLines={1}>
                      Raoprime · {formatCompactViews(vid.views)}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.tabBarRim,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputBox: {
    flex: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.pill,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14.5,
    color: Colors.textPrimary,
    ...WebInputReset,
  },
  scrollBody: {
    padding: Spacing.lg,
    gap: Spacing.xl,
  },
  chipRow: {
    gap: 8,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: Colors.chipSurface,
  },
  chipActive: {
    backgroundColor: Colors.accentWhite,
  },
  chipText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  section: {
    gap: Spacing.md,
  },
  sectionLabel: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  squareThumbWrap: {
    width: 52,
    height: 52,
    borderRadius: 10,
    overflow: 'hidden',
  },
  squareThumb: {
    width: 52,
    height: 52,
  },
  rowMeta: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  rowSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  shortsRow: {
    gap: 10,
  },
  shortCard: {
    width: 118,
    height: 196,
    borderRadius: Radii.md,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
    position: 'relative',
  },
  shortImg: {
    width: '100%',
    height: '100%',
  },
  shortScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 8,
    backgroundColor: 'rgba(0,0,0,0.62)',
  },
  shortTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11.5,
    color: Colors.accentWhite,
  },
  videoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  videoThumbWrap: {
    width: 132,
    height: 74,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
  },
  videoThumb: {
    width: '100%',
    height: '100%',
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 8,
  },
  emptyTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  emptySub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    maxWidth: 260,
  },
  chatCta: {
    marginTop: 8,
    backgroundColor: Colors.accentWhite,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radii.pill,
  },
  chatCtaText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textInverse,
  },
});
