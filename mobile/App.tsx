import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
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
import { AppProvider, useApp } from './src/context/app-context';
import { AudioProvider, useAudioStudio } from './src/context/audio-context';
import { ChatScreen } from './src/screens/chat-screen';
import { DemoScreen } from './src/screens/demo-screen';
import { HomeScreen } from './src/screens/home-screen';
import { YouScreen } from './src/screens/you-screen';
import { Colors, Radii, Shadows, Spacing } from './src/theme';

function RaoprimeShell() {
  const { hydrated, activeTab, toastMessage } = useApp();
  const { hasStartedOnce } = useAudioStudio();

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

      {/* Peer tabs switch immediately without transition delay */}
      <View style={styles.stage}>
        {activeTab === 'home' && <HomeScreen />}
        {activeTab === 'chat' && <ChatScreen />}
        {activeTab === 'demo' && <DemoScreen />}
        {activeTab === 'you' && <YouScreen />}
      </View>

      <MiniPlayerBar />
      <BottomTabBar />
      <FullPlayerSheet />

      {toastMessage ? (
        <View
          pointerEvents="none"
          style={[styles.toastWrap, { bottom: hasStartedOnce ? 148 : 88 }]}
        >
          <View style={styles.toastPill}>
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
    bottom: 84,
    alignItems: 'center',
  },
  toastPill: {
    backgroundColor: Colors.surfaceHighest,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 9,
    borderRadius: Radii.pill,
    boxShadow: Shadows.floating,
  },
  toastText: {
    color: Colors.textPrimary,
  },
});
