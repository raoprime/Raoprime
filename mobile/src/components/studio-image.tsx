import React, { useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Image, type ImageContentFit, type ImageSource, type ImageStyle } from 'expo-image';
import type { ImageSourcePropType, StyleProp } from 'react-native';
import { Colors } from '../theme';

interface StudioImageProps {
  source: ImageSource | ImageSourcePropType | string | number | null | undefined;
  fallbackSource?: ImageSource | ImageSourcePropType | string | null;
  style?: StyleProp<ImageStyle>;
  contentFit?: ImageContentFit;
  transitionMs?: number;
}

function getSourceKey(
  src: ImageSource | ImageSourcePropType | string | number | null | undefined,
): string {
  if (src == null) return '';
  if (typeof src === 'number' || typeof src === 'string') return String(src);
  if (Array.isArray(src)) return src.map((s) => (s && 'uri' in s ? s.uri : String(s))).join('|');
  if (typeof src === 'object' && 'uri' in src) return String((src as { uri?: string }).uri || '');
  return '';
}

/**
 * Shared Glide-cached native image wrapper with stable URI identity keys and automatic
 * CDN failure recovery so album art and thumbnails never flicker or render empty boxes.
 */
export function StudioImage({
  source,
  fallbackSource,
  style,
  contentFit = 'cover',
  transitionMs = 120,
}: StudioImageProps) {
  const sourceKey = getSourceKey(source);
  const fallbackKey = getSourceKey(fallbackSource);

  const [failedPrimary, setFailedPrimary] = useState(false);
  const [failedFallback, setFailedFallback] = useState(false);

  useEffect(() => {
    setFailedPrimary(false);
    setFailedFallback(false);
  }, [sourceKey, fallbackKey]);

  const activeSource = useMemo(() => {
    if (!failedPrimary && sourceKey) return source;
    if (!failedFallback && fallbackKey) return fallbackSource;
    return null;
  }, [failedFallback, failedPrimary, fallbackKey, fallbackSource, source, sourceKey]);

  const activeKey = !failedPrimary && sourceKey ? sourceKey : fallbackKey;

  if (!activeSource) {
    return (
      <View style={[style, styles.emptyFallback]}>
        <Feather name="disc" size={20} color={Colors.textMuted} />
      </View>
    );
  }

  return (
    <Image
      source={activeSource as ImageSource}
      recyclingKey={activeKey}
      style={style}
      contentFit={contentFit}
      cachePolicy="memory-disk"
      transition={Platform.OS === 'web' ? 0 : transitionMs}
      onError={() => {
        if (!failedPrimary) setFailedPrimary(true);
        else setFailedFallback(true);
      }}
    />
  );
}

const styles = StyleSheet.create({
  emptyFallback: {
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
