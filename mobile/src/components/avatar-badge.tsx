import React, { useMemo } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../context/app-context';
import { Colors, Fonts } from '../theme';
import type { UserProfile } from '../types/raoprime';

function resolveAvatarUri(photoUrl: string | null | undefined, baseUrl: string): string | null {
  if (!photoUrl) return null;
  if (photoUrl.startsWith('data:') || photoUrl.startsWith('http://') || photoUrl.startsWith('https://')) {
    return photoUrl;
  }
  if (photoUrl.startsWith('/')) {
    return `${baseUrl.replace(/\/+$/, '')}${photoUrl}`;
  }
  return photoUrl;
}

export function AvatarBadge({
  profile,
  size = 32,
}: {
  profile: UserProfile;
  size?: number;
}) {
  const { serverState } = useApp();
  const uri = useMemo(
    () => resolveAvatarUri(profile.photoUrl, serverState.resolvedUrl),
    [profile.photoUrl, serverState.resolvedUrl],
  );
  const initial = (profile.name?.trim() || profile.chatId || 'G').charAt(0).toUpperCase();

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: Colors.borderLight,
        }}
        accessibilityLabel="Artist profile avatar"
      />
    );
  }

  return (
    <View
      style={[
        styles.fallback,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
      ]}
    >
      <Text style={[styles.initial, { fontSize: Math.round(size * 0.44) }]}>{initial}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    backgroundColor: '#16161C',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  initial: {
    fontFamily: Fonts.displaySemiBold,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
  },
});
