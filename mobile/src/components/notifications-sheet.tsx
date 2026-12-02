import React, { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { APP_VERSION } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { Colors, Fonts, Radii, Spacing } from '../theme';
import { formatCompactViews, formatTimeShort, splitYoutubeFeed } from '../utils/message-helpers';
import { StudioImage } from './studio-image';

/**
 * YouTube Bell / Instagram Activity Inbox Sheet uniting App Updates, synced Demo A&R
 * review statuses, and recent channel drops cleanly under Top Bar Bell.
 */
export function NotificationsSheet() {
  const {
    isNotificationsOpen,
    setNotificationsOpen,
    chatId,
    youtubeFeed,
    updateInfo,
    isUpdateAvailable,
    setUpdateModalOpen,
    checkAppUpdate,
    setActiveTab,
    setActiveWatchVideo,
    setActiveShortIndex,
  } = useApp();
  const { submittedDemos } = useArtistLibrary(chatId);

  const { videos, shorts } = useMemo(() => splitYoutubeFeed(youtubeFeed), [youtubeFeed]);

  return (
    <Modal
      visible={isNotificationsOpen}
      animationType="slide"
      transparent={false}
      onRequestClose={() => setNotificationsOpen(false)}
    >
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Text style={styles.title}>Notifications</Text>
          <Pressable
            onPress={() => setNotificationsOpen(false)}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Close notifications"
          >
            <Ionicons name="close" size={22} color={Colors.textPrimary} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
        >
          {/* App Update Card */}
          <Pressable
            onPress={() => {
              setNotificationsOpen(false);
              if (isUpdateAvailable) setUpdateModalOpen(true);
              else checkAppUpdate(true);
            }}
            style={[styles.updateCard, isUpdateAvailable && styles.updateCardHighlight]}
          >
            <View style={styles.iconCircle}>
              <Ionicons
                name={isUpdateAvailable ? 'cloud-download' : 'checkmark-circle'}
                size={20}
                color={isUpdateAvailable ? Colors.accentBlue : Colors.accentGreen}
              />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.itemTitle}>
                {isUpdateAvailable && updateInfo
                  ? `Update v${updateInfo.latestVersion} Available`
                  : `Raoprime App v${APP_VERSION}`}
              </Text>
              <Text style={styles.itemSub}>
                {isUpdateAvailable
                  ? 'Tap to install latest Android build'
                  : 'Up to date · Tap to check releases'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </Pressable>

          {/* Submitted Demos Activity */}
          <View style={styles.section}>
            <Text style={styles.sectionHeading}>Your Demo Activity</Text>
            {submittedDemos.length === 0 ? (
              <Pressable
                onPress={() => {
                  setNotificationsOpen(false);
                  setActiveTab('demo');
                }}
                style={styles.emptyCard}
              >
                <Ionicons name="add-circle-outline" size={22} color={Colors.textPrimary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>Send your first track</Text>
                  <Text style={styles.itemSub}>A&amp;R team replies within 48 hours</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
              </Pressable>
            ) : (
              submittedDemos.map((demo) => (
                <Pressable
                  key={demo.id}
                  onPress={() => {
                    setNotificationsOpen(false);
                    setActiveTab('demo');
                  }}
                  style={styles.notifRow}
                >
                  <View style={styles.iconCircle}>
                    <Ionicons name="musical-note" size={18} color={Colors.accentBlue} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.itemTitle} numberOfLines={1}>
                      {demo.trackTitle}
                    </Text>
                    <Text style={styles.itemSub} numberOfLines={1}>
                      {demo.genre} · {formatTimeShort(demo.submittedAt)}
                    </Text>
                  </View>
                  <View style={styles.statusPill}>
                    <Text style={styles.statusText}>{demo.status}</Text>
                  </View>
                </Pressable>
              ))
            )}
          </View>

          {/* Latest @raoprime Drops */}
          <View style={styles.section}>
            <Text style={styles.sectionHeading}>Latest from @raoprime</Text>
            {[...videos.slice(0, 3), ...shorts.slice(0, 2)].map((item) => (
              <Pressable
                key={item.id}
                onPress={() => {
                  setNotificationsOpen(false);
                  if (item.isShort) {
                    const idx = shorts.findIndex((s) => s.id === item.id);
                    setActiveShortIndex(Math.max(0, idx));
                  } else {
                    setActiveWatchVideo(item);
                  }
                }}
                style={styles.notifRow}
              >
                <View style={styles.thumbWrap}>
                  <StudioImage source={{ uri: item.thumbnail }} style={styles.thumb} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.itemTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={styles.itemSub}>
                    {item.isShort ? 'Short' : 'Video'} · {formatCompactViews(item.views)}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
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
  header: {
    height: 54,
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.tabBarRim,
  },
  title: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 20,
    color: Colors.textPrimary,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: Spacing.lg,
    gap: Spacing.xl,
  },
  updateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
  },
  updateCardHighlight: {
    backgroundColor: Colors.accentBlueMuted,
    borderColor: Colors.accentBlue,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    gap: Spacing.md,
  },
  sectionHeading: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  emptyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.md,
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  itemTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  itemSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  statusPill: {
    backgroundColor: Colors.accentGreenSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  statusText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.accentGreen,
  },
  thumbWrap: {
    width: 84,
    height: 48,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
});
