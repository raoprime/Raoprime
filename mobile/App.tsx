import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  Keyboard,
  LayoutAnimation,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  UIManager,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useFonts,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from '@expo-google-fonts/inter';
import { BottomTabBar } from './src/components/bottom-tab-bar';
import { EmbedAudioBridge } from './src/components/embed-audio-bridge';
import { FullPlayerSheet } from './src/components/full-player-sheet';
import { MiniPlayerBar } from './src/components/mini-player-bar';
import { NotificationsSheet } from './src/components/notifications-sheet';
import { ProfileEditorModal } from './src/components/profile-editor-modal';
import { SearchModal } from './src/components/search-modal';
import { ShortsViewerModal } from './src/components/shorts-viewer-modal';
import { StoryViewerModal } from './src/components/story-viewer-modal';
import { SupportHubModal } from './src/components/support-hub-modal';
import { ThemedText } from './src/components/themed-text';
import { TopAppBar } from './src/components/top-app-bar';
import { DeviceInsetsProvider, ModalSafeContainer } from './src/components/ui-primitives';
import { WatchSheetModal } from './src/components/watch-sheet-modal';
import { WebSyncSheet } from './src/components/web-sync-sheet';
import { AuthSheetModal } from './src/components/auth-sheet-modal';
import { APP_VERSION } from './src/constants/catalog';
import { AppProvider, useApp } from './src/context/app-context';
import { AudioProvider, useAudioStudio } from './src/context/audio-context';
import { ChatScreen } from './src/screens/chat-screen';
import { DemoScreen } from './src/screens/demo-screen';
import { HomeScreen } from './src/screens/home-screen';
import { MusicScreen } from './src/screens/music-screen';
import { YouScreen } from './src/screens/you-screen';
import { Colors, Fonts, Radii, Spacing } from './src/theme';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

function RaoprimeShell() {
  const insets = useSafeAreaInsets();
  const {
    hydrated,
    activeTab,
    popTabHistory,
    toastMessage,
    updateInfo,
    isUpdateAvailable,
    isCheckingUpdate,
    updateDownloadPct,
    isUpdateModalOpen,
    setUpdateModalOpen,
    isSearchOpen,
    setSearchOpen,
    isNotificationsOpen,
    setNotificationsOpen,
    isProfileEditorOpen,
    setProfileEditorOpen,
    isAuthSheetOpen,
    setAuthSheetOpen,
    isWebSyncOpen,
    setWebSyncOpen,
    isDemoSubmitOpen,
    setDemoSubmitOpen,
    isSupportOpen,
    setSupportOpen,
    activeWatchVideo,
    setActiveWatchVideo,
    isWatchMinimized,
    setWatchMinimized,
    activeShortIndex,
    setActiveShortIndex,
    activeStoryIndex,
    setActiveStoryIndex,
    checkAppUpdate,
    installAppUpdate,
  } = useApp();
  const { isFullPlayerOpen, setFullPlayerOpen } = useAudioStudio();

  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  // Subtle GPU-accelerated tab crossfade + 6px settle so switches feel liquid
  const stageOpacity = useRef(new Animated.Value(1)).current;
  const stageTranslateY = useRef(new Animated.Value(0)).current;
  const prevTabRef = useRef(activeTab);

  useEffect(() => {
    if (prevTabRef.current === activeTab) return;
    prevTabRef.current = activeTab;
    stageOpacity.setValue(0.84);
    stageTranslateY.setValue(6);
    Animated.parallel([
      Animated.timing(stageOpacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.spring(stageTranslateY, {
        toValue: 0,
        damping: 22,
        stiffness: 280,
        mass: 0.75,
        useNativeDriver: true,
      }),
    ]).start();
  }, [activeTab, stageOpacity, stageTranslateY]);

  // Auto-hide bottom dock & mini player while Android keyboard is open so typing has room
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const showEv = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEv = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const subShow = Keyboard.addListener(showEv, () => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setIsKeyboardOpen(true);
    });
    const subHide = Keyboard.addListener(hideEv, () => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setIsKeyboardOpen(false);
    });
    return () => {
      subShow.remove();
      subHide.remove();
    };
  }, []);

  // Zero-churn BackHandler backed by mutable state ref
  const backStateRef = useRef({
    isUpdateModalOpen,
    isSearchOpen,
    isNotificationsOpen,
    isProfileEditorOpen,
    isAuthSheetOpen,
    isWebSyncOpen,
    isDemoSubmitOpen,
    isSupportOpen,
    activeStoryIndex,
    activeShortIndex,
    activeWatchVideo,
    isWatchMinimized,
    isFullPlayerOpen,
    setUpdateModalOpen,
    setSearchOpen,
    setNotificationsOpen,
    setProfileEditorOpen,
    setAuthSheetOpen,
    setWebSyncOpen,
    setDemoSubmitOpen,
    setSupportOpen,
    setActiveStoryIndex,
    setActiveShortIndex,
    setActiveWatchVideo,
    setWatchMinimized,
    setFullPlayerOpen,
    popTabHistory,
  });
  backStateRef.current = {
    isUpdateModalOpen,
    isSearchOpen,
    isNotificationsOpen,
    isProfileEditorOpen,
    isAuthSheetOpen,
    isWebSyncOpen,
    isDemoSubmitOpen,
    isSupportOpen,
    activeStoryIndex,
    activeShortIndex,
    activeWatchVideo,
    isWatchMinimized,
    isFullPlayerOpen,
    setUpdateModalOpen,
    setSearchOpen,
    setNotificationsOpen,
    setProfileEditorOpen,
    setAuthSheetOpen,
    setWebSyncOpen,
    setDemoSubmitOpen,
    setSupportOpen,
    setActiveStoryIndex,
    setActiveShortIndex,
    setActiveWatchVideo,
    setWatchMinimized,
    setFullPlayerOpen,
    popTabHistory,
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const s = backStateRef.current;
      if (s.isSupportOpen) { s.setSupportOpen(false); return true; }
      if (s.isDemoSubmitOpen) { s.setDemoSubmitOpen(false); return true; }
      if (s.isUpdateModalOpen) { s.setUpdateModalOpen(false); return true; }
      if (s.isSearchOpen) { s.setSearchOpen(false); return true; }
      if (s.isNotificationsOpen) { s.setNotificationsOpen(false); return true; }
      if (s.isAuthSheetOpen) { s.setAuthSheetOpen(false); return true; }
      if (s.isProfileEditorOpen) { s.setProfileEditorOpen(false); return true; }
      if (s.isWebSyncOpen) { s.setWebSyncOpen(false); return true; }
      if (s.activeStoryIndex !== null) { s.setActiveStoryIndex(null); return true; }
      if (s.activeShortIndex !== null) { s.setActiveShortIndex(null); return true; }
      if (s.activeWatchVideo && !s.isWatchMinimized) { s.setWatchMinimized(true); return true; }
      if (s.isFullPlayerOpen) { s.setFullPlayerOpen(false); return true; }
      return s.popTabHistory();
    });
    return () => sub.remove();
  }, []);

  if (!hydrated) {
    return (
      <View style={styles.splashLoading}>
        <ActivityIndicator color={Colors.accentWhite} size="small" />
      </View>
    );
  }

  const showChromeBottom = !isKeyboardOpen;
  const showWatchMiniBar = Boolean(activeWatchVideo && isWatchMinimized);
  const showMiniPlayer =
    showChromeBottom && activeTab !== 'chat' && activeTab !== 'music' && !showWatchMiniBar;

  return (
    <DeviceInsetsProvider insets={insets}>
      <View style={[styles.shell, { paddingTop: insets.top }]}>
        <TopAppBar />

        <Animated.View
          style={[
            styles.stage,
            { opacity: stageOpacity, transform: [{ translateY: stageTranslateY }] },
          ]}
        >
          <View
            style={activeTab === 'home' ? styles.tabPane : styles.tabHidden}
            pointerEvents={activeTab === 'home' ? 'auto' : 'none'}
          >
            <HomeScreen />
          </View>
          <View
            style={activeTab === 'music' ? styles.tabPane : styles.tabHidden}
            pointerEvents={activeTab === 'music' ? 'auto' : 'none'}
          >
            <MusicScreen />
          </View>
          <View
            style={activeTab === 'chat' ? styles.tabPane : styles.tabHidden}
            pointerEvents={activeTab === 'chat' ? 'auto' : 'none'}
          >
            <ChatScreen />
          </View>
          <View
            style={activeTab === 'you' ? styles.tabPane : styles.tabHidden}
            pointerEvents={activeTab === 'you' ? 'auto' : 'none'}
          >
            <YouScreen />
          </View>

          {toastMessage ? (
            <View style={styles.toastFloatWrap} pointerEvents="none">
              <View style={styles.toastBanner}>
                <Feather name="check" size={13} color={Colors.accentGreen} />
                <ThemedText variant="caption" style={styles.toastText} numberOfLines={1}>
                  {toastMessage}
                </ThemedText>
              </View>
            </View>
          ) : null}
        </Animated.View>

        {showMiniPlayer ? <MiniPlayerBar /> : null}
        {showChromeBottom ? <BottomTabBar /> : null}

        {/* Persistent Watch Overlay (Full Screen or Docked Mini Bar) + Headless Audio Bridge */}
        <WatchSheetModal />
        <EmbedAudioBridge />

        {/* Modals & Overlays */}
        <FullPlayerSheet />
        <ShortsViewerModal />
        <StoryViewerModal />
        <SearchModal />
        <NotificationsSheet />
        <ProfileEditorModal />
        <AuthSheetModal />
        <WebSyncSheet />
        <SupportHubModal />

        {/* Contextual Demo Submit Studio (launched from Chat Admin Invite or Profile) */}
        <Modal
          visible={isDemoSubmitOpen}
          animationType="slide"
          transparent={false}
          statusBarTranslucent
          navigationBarTranslucent
          onRequestClose={() => setDemoSubmitOpen(false)}
        >
          <ModalSafeContainer style={{ flex: 1, backgroundColor: Colors.background }}>
            <DemoScreen onClose={() => setDemoSubmitOpen(false)} />
          </ModalSafeContainer>
        </Modal>

        {/* Dedicated In-App Update & Version Dialog */}
        <Modal
          visible={isUpdateModalOpen}
          animationType="fade"
          transparent
          statusBarTranslucent
          navigationBarTranslucent
          onRequestClose={() => setUpdateModalOpen(false)}
        >
          <ModalSafeContainer style={styles.modalBackdrop}>
            <Pressable style={styles.modalBackdropHit} onPress={() => setUpdateModalOpen(false)}>
              <Pressable style={styles.updateSheet} onPress={(e) => e.stopPropagation()}>
                <View style={styles.updateTopRow}>
                  <Feather
                    name={isUpdateAvailable ? 'download-cloud' : 'check-circle'}
                    size={20}
                    color={isUpdateAvailable ? Colors.accentBlue : Colors.accentGreen}
                  />
                  <View style={{ flex: 1, gap: 2 }}>
                    <ThemedText variant="sectionTitle">
                      {isUpdateAvailable && updateInfo
                        ? `Update v${updateInfo.latestVersion} Ready`
                        : `Raoprime v${APP_VERSION}`}
                    </ThemedText>
                    <ThemedText variant="caption">
                      {isUpdateAvailable
                        ? `Installed v${APP_VERSION} · New release ready`
                        : 'Running latest release · Direct APK installer'}
                    </ThemedText>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Close update sheet"
                    onPress={() => setUpdateModalOpen(false)}
                    hitSlop={10}
                  >
                    <Feather name="x" size={19} color={Colors.textSecondary} />
                  </Pressable>
                </View>

                {updateInfo?.releaseNotes ? (
                  <ThemedText variant="subhead" style={{ lineHeight: 19 }}>
                    {updateInfo.releaseNotes}
                  </ThemedText>
                ) : null}

                {updateDownloadPct !== null ? (
                  <View style={styles.progressBox}>
                    <View style={styles.progressHeader}>
                      <ThemedText variant="caption" style={{ color: Colors.textPrimary }}>
                        Downloading APK
                      </ThemedText>
                      <ThemedText variant="caption" style={{ color: Colors.accentBlue }}>
                        {Math.round(updateDownloadPct * 100)}%
                      </ThemedText>
                    </View>
                    <View style={styles.progressTrack}>
                      <View
                        style={[
                          styles.progressFill,
                          { width: `${Math.round(updateDownloadPct * 100)}%` },
                        ]}
                      />
                    </View>
                  </View>
                ) : null}

                <View style={styles.updateBtnRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Check server for latest version"
                    onPress={() => checkAppUpdate(true)}
                    disabled={isCheckingUpdate || updateDownloadPct !== null}
                    style={({ pressed }) => [styles.updateSecondaryBtn, pressed && { opacity: 0.72 }]}
                  >
                    {isCheckingUpdate ? (
                      <ActivityIndicator size="small" color={Colors.textPrimary} />
                    ) : (
                      <ThemedText variant="caption" style={{ color: Colors.textPrimary, fontFamily: Fonts.bodyMedium }}>
                        Check again
                      </ThemedText>
                    )}
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Download and install latest APK"
                    onPress={installAppUpdate}
                    disabled={updateDownloadPct !== null}
                    style={({ pressed }) => [
                      styles.updatePrimaryBtn,
                      updateDownloadPct !== null && { opacity: 0.55 },
                      pressed && { opacity: 0.86 },
                    ]}
                  >
                    <Feather name="download" size={15} color={Colors.textInverse} />
                    <ThemedText variant="cardTitle" style={{ color: Colors.textInverse, fontSize: 13.5 }}>
                      {isUpdateAvailable ? 'Update Now' : 'Install APK'}
                    </ThemedText>
                  </Pressable>
                </View>
              </Pressable>
            </Pressable>
          </ModalSafeContainer>
        </Modal>
      </View>
    </DeviceInsetsProvider>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  if (!fontsLoaded) {
    return (
      <View style={styles.splashLoading}>
        <StatusBar style="light" />
        <ActivityIndicator color={Colors.accentWhite} size="small" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <AppProvider>
        <AudioProvider>
          <RaoprimeShell />
        </AudioProvider>
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  stage: {
    flex: 1,
  },
  tabPane: {
    flex: 1,
  },
  tabHidden: {
    display: 'none',
  },
  splashLoading: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastFloatWrap: {
    position: 'absolute',
    bottom: 14,
    left: Spacing.lg,
    right: Spacing.lg,
    zIndex: 40,
    alignItems: 'center',
  },
  toastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.hairlineStrong,
    borderRadius: Radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  toastText: {
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyMedium,
  },
  modalBackdrop: {
    backgroundColor: 'rgba(0,0,0,0.74)',
  },
  modalBackdropHit: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  updateSheet: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.hairlineStrong,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  updateTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  progressBox: {
    gap: 6,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.surfaceHighest,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.accentBlue,
    borderRadius: 2,
  },
  updateBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  updateSecondaryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  updatePrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: Radii.pill,
    backgroundColor: Colors.accentWhite,
  },
});
