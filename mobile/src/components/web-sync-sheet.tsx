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
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useApp } from '../context/app-context';
import { checkServerHealth } from '../services/api';
import { Colors, Fonts, Radii, Spacing, WebInputReset } from '../theme';
import type { ServerMode } from '../types/raoprime';
import { triggerSelectionHaptic } from '../utils/haptics';

/**
 * Sleek bottom sheet housing Desktop Web Sync and advanced server connection tools,
 * keeping the primary You tab crystal clean for everyday users.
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
      animationType="slide"
      onRequestClose={() => setWebSyncOpen(false)}
    >
      <Pressable style={styles.backdrop} onPress={() => setWebSyncOpen(false)}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.grabber} />
          <View style={styles.headerRow}>
            <Text style={styles.title}>Sync Web &amp; Settings</Text>
            <Pressable onPress={() => setWebSyncOpen(false)} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={Colors.textSecondary} />
            </Pressable>
          </View>

          <Text style={styles.sub}>Room ID: @{chatId}</Text>

          <View style={styles.actionRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Copy Web and Mobile room link"
              onPress={copyWebChatLink}
              style={styles.pillBtn}
            >
              <Ionicons name="copy-outline" size={15} color={Colors.textPrimary} />
              <Text style={styles.pillText}>Copy Web Link</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                const url = `${serverState.resolvedUrl}/chat?chat=${encodeURIComponent(chatId)}`;
                Linking.openURL(url).catch(() => {});
              }}
              style={styles.pillBtn}
            >
              <Ionicons name="open-outline" size={15} color={Colors.textPrimary} />
              <Text style={styles.pillText}>Open Browser</Text>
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
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxl,
    gap: Spacing.md,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderLight,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 17,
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
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pillBtn: {
    flex: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.pill,
  },
  pillText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  joinRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    minHeight: 44,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14,
    ...WebInputReset,
  },
  joinBtn: {
    backgroundColor: Colors.accentWhite,
    borderRadius: Radii.md,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  joinBtnText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textInverse,
  },
  serverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modeChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceElevated,
  },
  modeChipActive: {
    backgroundColor: Colors.accentWhite,
  },
  modeText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textPrimary,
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
