import React from 'react';
import { Image, type ImageContentFit, type ImageSource, type ImageStyle } from 'expo-image';
import type { ImageSourcePropType, StyleProp } from 'react-native';

interface StudioImageProps {
  source: ImageSource | ImageSourcePropType | string | number | null | undefined;
  style?: StyleProp<ImageStyle>;
  contentFit?: ImageContentFit;
  transitionMs?: number;
}

/**
 * Shared Glide-cached native image wrapper (disk + memory cache, zero blank flickers).
 */
export function StudioImage({
  source,
  style,
  contentFit = 'cover',
  transitionMs = 160,
}: StudioImageProps) {
  return (
    <Image
      source={source as ImageSource}
      style={style}
      contentFit={contentFit}
      cachePolicy="memory-disk"
      transition={transitionMs}
    />
  );
}
