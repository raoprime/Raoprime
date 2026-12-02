import React, { useState } from 'react';
import {
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useApp } from '../context/app-context';
import { checkServerHealth } from '../services/api';
import { Colors, Fonts, HairlineWidth, Radii, Spacing, WebInputReset } from '../theme';
import type { ServerMode } from '../types/raoprime';
import { triggerSelectionHaptic } from '../utils/haptics';
import { HairlineDivider, ModalSafeContainer } from './ui-primitives';

/**
 * Architectural Web Sync & Server Settings Sheet with safe Android bottom inset clearance.
 */
export function WebSyncSheet() {
  const {
    chatId,
    serverState,
    switchServerMode,
    switchRoom,
    isWebSyncOpen,
    setWebSyncOpen,
    showToast,
  } = useApp();

  const [roomInput, setRoomInput] = useState('');
  const [customServerInput, setCustomServerInput] = useState(serverState.customUrl);
  const [pingResult, setPingResult] = useState<string | null>(null);

  const handleSwitchRoom = async () => {
    const res = await switchRoom(roomInput);
    if (!res.ok) showToast(res.error ?? 'Invalid room handle');
    else {
      setRoomInput('');
      setWebSyncOpen(false);
    }
  };

  const copyWebChatLink = async () => {
    triggerSelectionHaptic();
    const url = `${serverState.resolvedUrl}/chat?chat=${encodeURIComponent(chatId)}`;
    await Clipboard.setStringAsync(url);
    showToast('Copied web chat link');
  };

  const testEndpoint = async () => {
    triggerSelectionHaptic();
    setPingResult('Checking...');
    try {
      await checkServerHealth(serverState.resolvedUrl);
      setPingResult('Online');
    } catch {
      setPingResult('Offline');
    }
  };

  const modeLabel = (mode: ServerMode) =>
    mode === 'local' ? 'Local' : mode === 'custom' ? 'Custom' : 'Live';

  return (
    <Modal
      visible={isWebSyncOpen}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="slide"
      onRequestClose={() => setWebSyncOpen(false)}
    >
      <ModalSafeContainer style={styles.backdrop} ignoreTop>
        <Pressable style={styles.backdropHit} onPress={() => setWebSyncOpen(false)}>
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.grabber} />
            <View style={styles.headerRow}>
              <Text style={styles.title}>Sync Web &amp; Settings</Text>
              <Pressable onPress={() => setWebSyncOpen(false)} style={styles.closeBtn} hitSlop={8}>
                <Feather name="x" size={19} color={Colors.textSecondary} />
              </Pressable>
            </View>

            <Text style={styles.sub}>Room handle · @{chatId}</Text>

            <View style={styles.actionBar}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Copy Web and Mobile room link"
                onPress={copyWebChatLink}
                style={styles.actionCell}
              >
                <Feather name="copy" size={15} color={Colors.textPrimary} />
                <Text style={styles.actionText}>Copy Web Link</Text>
              </Pressable>

              <View style={styles.vRule} />

              <Pressable
                onPress={() => {
                  const url = `${serverState.resolvedUrl}/chat?chat=${encodeURIComponent(chatId)}`;
                  Linking.openURL(url).catch(() => {});
                }}
                style={styles.actionCell}
              >
                <Feather name="external-link" size={15} color={Colors.textPrimary} />
                <Text style={styles.actionText}>Open Browser</Text>
              </Pressable>
            </View>

            <View style={styles.joinRow}>
              <TextInput
                value={roomInput}
                onChangeText={setRoomInput}
                placeholder="Paste website @id to switch room..."
                placeholderTextColor={Colors.textMuted}
                autoCapitalize="none"
                style={[styles.input, { flex: 1 }]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Switch synced room"
                onPress={handleSwitchRoom}
                style={styles.joinBtn}
              >
                <Text style={styles.joinBtnText}>Join</Text>
              </Pressable>
            </View>

            <HairlineDivider />

            <View style={styles.serverRow}>
              {(['production', 'local', 'custom'] as ServerMode[]).map((mode) => {
                const selected = serverState.mode === mode;
                return (
                  <Pressable
                    key={mode}
                    onPress={() => {
                      triggerSelectionHaptic();
                      switchServerMode(mode, customServerInput);
                    }}
                    style={[styles.modeChip, selected && styles.modeChipActive]}
                  >
                    <Text
                      style={[styles.modeText, selected && { color: Colors.textInverse }]}
                    >
                      {modeLabel(mode)}
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable onPress={testEndpoint} style={styles.testBtn}>
                <Text style={styles.testText}>{pingResult || 'Ping'}</Text>
              </Pressable>
            </View>

            {serverState.mode === 'custom' ? (
              <View style={styles.joinRow}>
                <TextInput
                  value={customServerInput}
                  onChangeText={setCustomServerInput}
                  placeholder="http://192.168.1.10:4000"
                  placeholderTextColor={Colors.textMuted}
                  autoCapitalize="none"
                  keyboardType="url"
                  style={[styles.input, { flex: 1 }]}
                />
                <Pressable
                  onPress={() => switchServerMode('custom', customServerInput)}
                  style={styles.joinBtn}
                >
                  <Text style={styles.joinBtnText}>Use</Text>
                </Pressable>
              </View>
            ) : null}
          </Pressable>
        </Pressable>
      </ModalSafeContainer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    backgroundColor: 'rgba(0,0,0,0.72)',
  },
  backdropHit: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    borderTopWidth: HairlineWidth,
    borderTopColor: Colors.hairlineStrong,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
  },
  grabber: {
    alignSelf: 'center',
    width: 34,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: Colors.hairlineStrong,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16.5,
    color: Colors.textPrimary,
  },
  closeBtn: {
    padding: 4,
  },
  sub: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radii.md,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    backgroundColor: Colors.background,
    paddingVertical: 10,
  },
  actionCell: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  vRule: {
    width: HairlineWidth,
    height: 20,
    backgroundColor: Colors.hairline,
  },
  actionText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  joinRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  input: {
    minHeight: 42,
    borderBottomWidth: 1,
    borderBottomColor: Colors.hairlineStrong,
    paddingHorizontal: 0,
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14,
    ...WebInputReset,
  },
  joinBtn: {
    backgroundColor: Colors.accentWhite,
    borderRadius: Radii.sm,
    paddingHorizontal: 14,
    paddingVertical: 9,
    justifyContent: 'center',
  },
  joinBtnText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.textInverse,
  },
  serverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modeChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: Radii.sm,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    backgroundColor: Colors.background,
  },
  modeChipActive: {
    backgroundColor: Colors.accentWhite,
    borderColor: Colors.accentWhite,
  },
  modeText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  testBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  testText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.accentBlue,
  },
});
