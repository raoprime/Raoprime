import React, { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { APP_VERSION } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { Colors, Fonts, HairlineWidth, Radii, Spacing, WebInputReset } from '../theme';
import { formatCompactViews, formatTimeShort, splitYoutubeFeed } from '../utils/message-helpers';
import { StudioImage } from './studio-image';
import { HairlineDivider, ModalSafeContainer, TactilePressable } from './ui-primitives';

/**
 * Clean Activity & Release Inbox:
 * Hairline update row, quiet Demo status list, and latest @raoprime feed items.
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
    setDemoSubmitOpen,
    setActiveWatchVideo,
    setActiveShortIndex,
  } = useApp();
  const { submittedDemos } = useArtistLibrary(chatId);

  const { videos, shorts } = useMemo(() => splitYoutubeFeed(youtubeFeed), [youtubeFeed]);
  const latestDrops = [...videos.slice(0, 3), ...shorts.slice(0, 2)];

  return (
    <Modal
      visible={isNotificationsOpen}
      animationType="slide"
      transparent={false}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => setNotificationsOpen(false)}
    >
      <ModalSafeContainer style={styles.root}>
        <View style={styles.header}>
          <Text style={styles.title}>Activity</Text>
          <Pressable
            onPress={() => setNotificationsOpen(false)}
            style={styles.closeBtn}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Close notifications"
          >
            <Feather name="x" size={20} color={Colors.textPrimary} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <TactilePressable
            scaleTo={0.985}
            onPress={() => {
              setNotificationsOpen(false);
              if (isUpdateAvailable) setUpdateModalOpen(true);
              else checkAppUpdate(true);
            }}
            style={styles.updateRow}
          >
            <Feather
              name={isUpdateAvailable ? 'download-cloud' : 'check-circle'}
              size={19}
              color={isUpdateAvailable ? Colors.accentBlue : Colors.accentGreen}
            />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.itemTitle}>
                {isUpdateAvailable && updateInfo
                  ? `Update v${updateInfo.latestVersion} Ready`
                  : `Raoprime v${APP_VERSION}`}
              </Text>
              <Text style={styles.itemSub}>
                {isUpdateAvailable
                  ? 'Tap to install latest release'
                  : 'Running latest release · Tap to check'}
              </Text>
            </View>
            <Feather name="chevron-right" size={17} color={Colors.textMuted} />
          </TactilePressable>

          <HairlineDivider />

          <View style={styles.section}>
            <Text style={styles.sectionHeading}>Your Demo Activity</Text>
            {submittedDemos.length === 0 ? (
              <TactilePressable
                scaleTo={0.985}
                onPress={() => {
                  setNotificationsOpen(false);
                  setDemoSubmitOpen(true);
                }}
                style={styles.notifRow}
              >
                <Feather name="plus-circle" size={19} color={Colors.textSecondary} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.itemTitle}>Send your first track</Text>
                  <Text style={styles.itemSub}>A&amp;R desk responds within 48 hours</Text>
                </View>
                <Feather name="chevron-right" size={17} color={Colors.textMuted} />
              </TactilePressable>
            ) : (
              submittedDemos.map((demo) => (
                <TactilePressable
                  key={demo.id}
                  scaleTo={0.985}
                  onPress={() => {
                    setNotificationsOpen(false);
                    setDemoSubmitOpen(true);
                  }}
                  style={styles.notifRow}
                >
                  <Feather name="music" size={18} color={Colors.accentBlue} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.itemTitle} numberOfLines={1}>
                      {demo.trackTitle}
                    </Text>
                    <Text style={styles.itemSub} numberOfLines={1}>
                      {demo.genre} · {formatTimeShort(demo.submittedAt)}
                    </Text>
                  </View>
                  <View style={styles.statusInline}>
                    <View style={styles.statusDot} />
                    <Text style={styles.statusText}>{demo.status}</Text>
                  </View>
                </TactilePressable>
              ))
            )}
          </View>

          <HairlineDivider />

          <View style={styles.section}>
            <Text style={styles.sectionHeading}>Latest from @raoprime</Text>
            {latestDrops.map((item, idx) => (
              <View key={item.id}>
                <TactilePressable
                  scaleTo={0.985}
                  onPress={() => {
                    setNotificationsOpen(false);
                    if (item.isShort) {
                      const i = shorts.findIndex((s) => s.id === item.id);
                      setActiveShortIndex(Math.max(0, i));
                    } else {
                      setActiveWatchVideo(item);
                    }
                  }}
                  style={styles.notifRow}
                >
                  <View style={styles.thumbWrap}>
                    <StudioImage source={{ uri: item.thumbnail }} style={styles.thumb} contentFit="cover" />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.itemTitle} numberOfLines={2}>
                      {item.title}
                    </Text>
                    <Text style={styles.itemSub}>
                      {item.isShort ? 'Clip' : 'Video'} · {formatCompactViews(item.views)}
                    </Text>
                  </View>
                </TactilePressable>
                {idx < latestDrops.length - 1 ? <HairlineDivider style={{ marginTop: 10 }} /> : null}
              </View>
            ))}
          </View>
        </ScrollView>
      </ModalSafeContainer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: Colors.background,
  },
  header: {
    height: 52,
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
  },
  title: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 18,
    color: Colors.textPrimary,
  },
  closeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    ...WebInputReset,
  },
  body: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  updateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  section: {
    gap: Spacing.md,
  },
  sectionHeading: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 15.5,
    color: Colors.textPrimary,
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  itemTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  itemSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  statusInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.accentGreen,
  },
  statusText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  thumbWrap: {
    width: 82,
    height: 46,
    borderRadius: Radii.sm,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
});
