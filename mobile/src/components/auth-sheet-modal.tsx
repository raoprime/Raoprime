import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useApp } from '../context/app-context';
import { Colors, Fonts, HairlineWidth, Radii, Spacing } from '../theme';
import { ModalSafeContainer } from './ui-primitives';

export function AuthSheetModal() {
  const {
    authUser,
    chatId,
    isAuthSheetOpen,
    setAuthSheetOpen,
    signInWithUsername,
    registerWithUsername,
    signOutAccount,
    changePasswordAccount,
    checkUsernameAvailability,
    showToast,
  } = useApp();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [linkGuestRoom, setLinkGuestRoom] = useState(true);
  const [usernameStatus, setUsernameStatus] = useState<{
    text: string;
    ok: boolean | null;
  }>({ text: '', ok: null });
  const [busy, setBusy] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const [curPassword, setCurPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passBusy, setPassBusy] = useState(false);

  useEffect(() => {
    if (!isAuthSheetOpen) return;
    setErrorText(null);
    setPassword('');
    setCurPassword('');
    setNewPassword('');
  }, [isAuthSheetOpen]);

  useEffect(() => {
    if (!isAuthSheetOpen || mode !== 'register' || authUser) {
      setUsernameStatus({ text: '', ok: null });
      return;
    }
    const clean = username.trim().toLowerCase().replace(/^@+/, '');
    if (!clean) {
      setUsernameStatus({ text: '', ok: null });
      return;
    }
    if (!/^[a-z][a-z0-9_.-]{2,31}$/.test(clean) || /\.\./.test(clean) || /[._-]$/.test(clean)) {
      setUsernameStatus({ text: '3-32 chars (a-z, 0-9, _, -, .)', ok: false });
      return;
    }
    setUsernameStatus({ text: 'Checking...', ok: null });
    const timer = setTimeout(async () => {
      const res = await checkUsernameAvailability(clean);
      if (res.available) {
        setUsernameStatus({ text: `@${res.normalized} available`, ok: true });
      } else {
        setUsernameStatus({ text: res.reason || 'Unavailable', ok: false });
      }
    }, 260);
    return () => clearTimeout(timer);
  }, [authUser, checkUsernameAvailability, isAuthSheetOpen, mode, username]);

  const handleSubmitAuth = async () => {
    setErrorText(null);
    setBusy(true);
    try {
      const res =
        mode === 'register'
          ? await registerWithUsername({
              username,
              password,
              displayName: displayName.trim() || undefined,
              linkGuestChatId: linkGuestRoom ? chatId : undefined,
            })
          : await signInWithUsername({ username, password });

      if (!res.ok) {
        setErrorText(res.error || 'Authentication failed');
        return;
      }
      setPassword('');
      setAuthSheetOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleUpdatePassword = async () => {
    if (!curPassword || newPassword.length < 8) {
      setErrorText('Enter your current password and a new 8+ character password.');
      return;
    }
    setErrorText(null);
    setPassBusy(true);
    try {
      const res = await changePasswordAccount(curPassword, newPassword);
      if (!res.ok) {
        setErrorText(res.error || 'Could not update password');
        return;
      }
      setCurPassword('');
      setNewPassword('');
      showToast('Password updated securely');
    } finally {
      setPassBusy(false);
    }
  };

  return (
    <Modal
      visible={isAuthSheetOpen}
      animationType="slide"
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => setAuthSheetOpen(false)}
    >
      <ModalSafeContainer style={styles.backdrop}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.kbdWrap}
        >
          <Pressable style={styles.dismissHit} onPress={() => setAuthSheetOpen(false)} />

          <View style={styles.sheet}>
            <View style={styles.grabber} />
            <View style={styles.headerRow}>
              <View style={styles.headerBadgeIcon}>
                <Feather name="shield" size={16} color={Colors.accentBlue} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.title}>
                  {authUser ? `@${authUser.username}` : 'Raoprime Studio Account'}
                </Text>
                <Text style={styles.subtitle}>
                  {authUser
                    ? 'Synced across Android, Web Chat & Homepage'
                    : 'Sign in or create an encrypted @username account'}
                </Text>
              </View>
              <Pressable
                onPress={() => setAuthSheetOpen(false)}
                style={styles.closeBtn}
                accessibilityRole="button"
                accessibilityLabel="Close account modal"
              >
                <Feather name="x" size={18} color={Colors.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.scrollBody}
            >
              {authUser ? (
                <View style={styles.section}>
                  <View style={styles.signedBanner}>
                    <Feather name="shield" size={16} color={Colors.accentGreen} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bannerTitle}>Active Session · @{authUser.username}</Text>
                      <Text style={styles.bannerSub}>
                        Room @{authUser.chatId} · scrypt key-stretched
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.fieldLabel}>Change Password</Text>
                  <TextInput
                    value={curPassword}
                    onChangeText={setCurPassword}
                    secureTextEntry
                    placeholder="Current password"
                    placeholderTextColor={Colors.textMuted}
                    style={styles.input}
                  />
                  <TextInput
                    value={newPassword}
                    onChangeText={setNewPassword}
                    secureTextEntry
                    placeholder="New password (8+ chars)"
                    placeholderTextColor={Colors.textMuted}
                    style={styles.input}
                  />

                  {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}

                  <Pressable
                    onPress={handleUpdatePassword}
                    disabled={passBusy}
                    style={({ pressed }) => [styles.primaryBtn, pressed && styles.btnPressed]}
                  >
                    {passBusy ? (
                      <ActivityIndicator size="small" color={Colors.background} />
                    ) : (
                      <Text style={styles.primaryBtnText}>Update Password</Text>
                    )}
                  </Pressable>

                  <Pressable
                    onPress={async () => {
                      await signOutAccount();
                      setAuthSheetOpen(false);
                    }}
                    style={({ pressed }) => [styles.dangerBtn, pressed && styles.btnPressed]}
                  >
                    <Feather name="log-out" size={15} color="#F2B8B5" />
                    <Text style={styles.dangerBtnText}>Sign out</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.section}>
                  <View style={styles.modeSwitchRow}>
                    <Pressable
                      onPress={() => {
                        setMode('login');
                        setErrorText(null);
                      }}
                      style={[styles.modeTab, mode === 'login' && styles.modeTabActive]}
                    >
                      <Text
                        style={[
                          styles.modeTabText,
                          mode === 'login' && styles.modeTabTextActive,
                        ]}
                      >
                        Sign in
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setMode('register');
                        setErrorText(null);
                      }}
                      style={[styles.modeTab, mode === 'register' && styles.modeTabActive]}
                    >
                      <Text
                        style={[
                          styles.modeTabText,
                          mode === 'register' && styles.modeTabTextActive,
                        ]}
                      >
                        Create @username
                      </Text>
                    </Pressable>
                  </View>

                  <View style={styles.labelRow}>
                    <Text style={styles.fieldLabel}>Username</Text>
                    {usernameStatus.text ? (
                      <Text
                        style={[
                          styles.statusHint,
                          usernameStatus.ok === true && { color: Colors.accentGreen },
                          usernameStatus.ok === false && { color: '#F87171' },
                        ]}
                      >
                        {usernameStatus.text}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.usernameBox}>
                    <Text style={styles.atPrefix}>@</Text>
                    <TextInput
                      value={username}
                      onChangeText={setUsername}
                      autoCapitalize="none"
                      autoCorrect={false}
                      placeholder="arjun_beats"
                      placeholderTextColor={Colors.textMuted}
                      style={styles.usernameInput}
                    />
                  </View>

                  {mode === 'register' ? (
                    <>
                      <Text style={styles.fieldLabel}>Display Name (optional)</Text>
                      <TextInput
                        value={displayName}
                        onChangeText={setDisplayName}
                        placeholder="e.g. Arjun Verma"
                        placeholderTextColor={Colors.textMuted}
                        style={styles.input}
                      />
                    </>
                  ) : null}

                  <Text style={styles.fieldLabel}>Password</Text>
                  <View style={styles.usernameBox}>
                    <TextInput
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPass}
                      autoCapitalize="none"
                      placeholder="At least 8 characters"
                      placeholderTextColor={Colors.textMuted}
                      style={styles.usernameInput}
                    />
                    <Pressable onPress={() => setShowPass((v) => !v)} hitSlop={8}>
                      <Text style={styles.showBtn}>{showPass ? 'Hide' : 'Show'}</Text>
                    </Pressable>
                  </View>

                  {mode === 'register' ? (
                    <View style={styles.linkRow}>
                      <Text style={styles.linkText}>Keep & attach current studio chat</Text>
                      <Switch
                        value={linkGuestRoom}
                        onValueChange={setLinkGuestRoom}
                        thumbColor={Colors.accentWhite}
                        trackColor={{ false: '#3F3F46', true: '#3EA6FF' }}
                      />
                    </View>
                  ) : null}

                  {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}

                  <Pressable
                    onPress={handleSubmitAuth}
                    disabled={busy}
                    style={({ pressed }) => [styles.primaryBtn, pressed && styles.btnPressed]}
                  >
                    {busy ? (
                      <ActivityIndicator size="small" color={Colors.background} />
                    ) : (
                      <Text style={styles.primaryBtnText}>
                        {mode === 'register' ? 'Create Account' : 'Sign in'}
                      </Text>
                    )}
                  </Pressable>
                </View>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </ModalSafeContainer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.74)',
  },
  kbdWrap: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  dismissHit: {
    flex: 1,
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    borderTopWidth: HairlineWidth,
    borderTopColor: Colors.hairlineStrong,
    maxHeight: '88%',
    paddingBottom: Spacing.xl,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.hairlineStrong,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
    gap: 12,
  },
  headerBadgeIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.accentBlueMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 17,
    color: Colors.textPrimary,
  },
  subtitle: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
  },
  section: {
    gap: 11,
  },
  modeSwitchRow: {
    flexDirection: 'row',
    backgroundColor: Colors.background,
    borderRadius: Radii.lg,
    padding: 4,
    gap: 6,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radii.md,
    alignItems: 'center',
  },
  modeTabActive: {
    backgroundColor: Colors.accentWhite,
  },
  modeTabText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  modeTabTextActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.background,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  statusHint: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11.5,
    color: Colors.textMuted,
  },
  usernameBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderRadius: Radii.md,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    paddingHorizontal: 12,
    height: 44,
    gap: 6,
  },
  atPrefix: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14.5,
    color: Colors.textMuted,
  },
  usernameInput: {
    flex: 1,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14,
    color: Colors.textPrimary,
    paddingVertical: 0,
  },
  input: {
    backgroundColor: Colors.background,
    borderRadius: Radii.md,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    paddingHorizontal: 12,
    height: 44,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  showBtn: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.accentBlue,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  linkText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  errorText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: '#F2B8B5',
    backgroundColor: 'rgba(95, 27, 27, 0.45)',
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  primaryBtn: {
    height: 44,
    borderRadius: 999,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.background,
  },
  signedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(43, 166, 64, 0.12)',
    borderColor: 'rgba(43, 166, 64, 0.35)',
    borderWidth: HairlineWidth,
    borderRadius: Radii.md,
    padding: 12,
  },
  bannerTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  bannerSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  dangerBtn: {
    height: 42,
    borderRadius: 999,
    backgroundColor: 'rgba(242, 184, 181, 0.12)',
    borderWidth: HairlineWidth,
    borderColor: 'rgba(242, 184, 181, 0.3)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dangerBtnText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: '#F2B8B5',
  },
  btnPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.985 }],
  },
});
