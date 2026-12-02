import React from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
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
import { FullPlayerSheet } from './src/components/full-player-sheet';
import { MiniPlayerBar } from './src/components/mini-player-bar';
import { ThemedText } from './src/components/themed-text';
import { TopAppBar } from './src/components/top-app-bar';
import { APP_VERSION } from './src/constants/catalog';
import { AppProvider, useApp } from './src/context/app-context';
import { AudioProvider } from './src/context/audio-context';
import { ChatScreen } from './src/screens/chat-screen';
import { DemoScreen } from './src/screens/demo-screen';
import { HomeScreen } from './src/screens/home-screen';
import { YouScreen } from './src/screens/you-screen';
import { Colors, Fonts, Radii, Shadows, Spacing } from './src/theme';

function RaoprimeShell() {
  const {
    hydrated,
    activeTab,
    toastMessage,
    updateInfo,
    isUpdateAvailable,
    isCheckingUpdate,
    updateDownloadPct,
    isUpdateModalOpen,
    setUpdateModalOpen,
    checkAppUpdate,
    installAppUpdate,
  } = useApp();
  const insets = useSafeAreaInsets();
  const toastTopOffset = Math.max(insets.top + 6, 8);

  if (!hydrated) {
    return (
      <View style={styles.splashLoading}>
        <ActivityIndicator color={Colors.accentWhite} size="small" />
      </View>
    );
  }

  return (
    <View style={styles.shell}>
      <TopAppBar />

      {/* Keep tab views mounted so scroll positions and drafts persist across switches */}
      <View style={styles.stage}>
        <View
          style={activeTab === 'home' ? styles.tabPane : styles.tabHidden}
          pointerEvents={activeTab === 'home' ? 'auto' : 'none'}
        >
          <HomeScreen />
        </View>
        <View
          style={activeTab === 'chat' ? styles.tabPane : styles.tabHidden}
          pointerEvents={activeTab === 'chat' ? 'auto' : 'none'}
        >
          <ChatScreen />
        </View>
        <View
          style={activeTab === 'demo' ? styles.tabPane : styles.tabHidden}
          pointerEvents={activeTab === 'demo' ? 'auto' : 'none'}
        >
          <DemoScreen />
        </View>
        <View
          style={activeTab === 'you' ? styles.tabPane : styles.tabHidden}
          pointerEvents={activeTab === 'you' ? 'auto' : 'none'}
        >
          <YouScreen />
        </View>
      </View>

      {activeTab !== 'chat' ? <MiniPlayerBar /> : null}
      <BottomTabBar />
      <FullPlayerSheet />

      {/* Dedicated In-App Update & Version Modal */}
      <Modal
        visible={isUpdateModalOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setUpdateModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setUpdateModalOpen(false)}>
          <Pressable style={styles.updateSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.updateTopRow}>
              <View style={styles.updateIconBox}>
                <Ionicons
                  name={isUpdateAvailable ? 'cloud-download-outline' : 'checkmark-circle-outline'}
                  size={22}
                  color={isUpdateAvailable ? Colors.accentBlue : Colors.accentGreen}
                />
              </View>
              <View style={{ flex: 1 }}>
                <ThemedText variant="sectionTitle">
                  {isUpdateAvailable && updateInfo
                    ? `Update v${updateInfo.latestVersion} Ready`
                    : `Raoprime v${APP_VERSION}`}
                </ThemedText>
                <ThemedText variant="caption">
                  {isUpdateAvailable
                    ? `Installed v${APP_VERSION} · New build available`
                    : 'Running latest build · In-app APK updater active'}
                </ThemedText>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close update sheet"
                onPress={() => setUpdateModalOpen(false)}
                style={{ padding: 4 }}
              >
                <Ionicons name="close" size={20} color={Colors.textSecondary} />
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
                    Downloading update APK...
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
                style={({ pressed }) => [styles.updateSecondaryBtn, pressed && { opacity: 0.8 }]}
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
                  updateDownloadPct !== null && { opacity: 0.6 },
                  pressed && { opacity: 0.88 },
                ]}
              >
                <Ionicons name="download-outline" size={16} color={Colors.textInverse} />
                <ThemedText variant="cardTitle" style={{ color: Colors.textInverse, fontSize: 13.5 }}>
                  {isUpdateAvailable ? 'Update App Now' : 'Reinstall APK'}
                </ThemedText>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {toastMessage ? (
        <View
          pointerEvents="none"
          style={[styles.toastWrap, { top: toastTopOffset }]}
        >
          <View style={styles.toastPill}>
            <Ionicons name="checkmark-circle" size={15} color={Colors.accentGreen} />
            <ThemedText variant="caption" style={styles.toastText}>
              {toastMessage}
            </ThemedText>
          </View>
        </View>
      ) : null}
    </View>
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
  toastWrap: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    alignItems: 'center',
    zIndex: 99,
  },
  toastPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(24, 26, 33, 0.96)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    boxShadow: Shadows.floating,
  },
  toastText: {
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyMedium,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  updateSheet: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  updateTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  updateIconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressBox: {
    gap: 6,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.accentBlue,
    borderRadius: 3,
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
    paddingVertical: 10,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
  },
  updatePrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    backgroundColor: Colors.accentWhite,
  },
});
