import React from 'react';
import { StyleSheet, Text, type ImageStyle, type StyleProp } from 'react-native';
import { Image, type ImageSource } from 'expo-image';

export interface Emoji3DItem {
  id: string;
  glyph: string;
  label: string;
  category: 'studio' | 'reactions' | 'faces';
  source: ImageSource;
}

/**
 * Curated MIT-licensed Microsoft Fluent 3D Emoji pack bundled directly offline
 * so Android 8–17 and Web render uniform, high-gloss volumetric 3D emojis in 0ms.
 */
export const EMOJI_3D_CATALOG: Emoji3DItem[] = [
  // Reactions
  { id: 'heart', glyph: '❤️', label: 'Love', category: 'reactions', source: require('../../assets/emojis3d/heart.png') },
  { id: 'fire', glyph: '🔥', label: 'Fire', category: 'reactions', source: require('../../assets/emojis3d/fire.png') },
  { id: 'thumbs_up', glyph: '👍', label: 'Approve', category: 'reactions', source: require('../../assets/emojis3d/thumbs_up.png') },
  { id: 'hundred', glyph: '💯', label: '100%', category: 'reactions', source: require('../../assets/emojis3d/hundred.png') },
  { id: 'clap', glyph: '👏', label: 'Clap', category: 'reactions', source: require('../../assets/emojis3d/clap.png') },
  { id: 'raised_hands', glyph: '🙌', label: 'Praise', category: 'reactions', source: require('../../assets/emojis3d/raised_hands.png') },
  { id: 'fold_hands', glyph: '🙏', label: 'Respect', category: 'reactions', source: require('../../assets/emojis3d/fold_hands.png') },
  { id: 'handshake', glyph: '🤝', label: 'Collab', category: 'reactions', source: require('../../assets/emojis3d/handshake.png') },
  { id: 'ok_hand', glyph: '👌', label: 'Clean', category: 'reactions', source: require('../../assets/emojis3d/ok_hand.png') },
  { id: 'broken_heart', glyph: '💔', label: 'Heartbreak', category: 'reactions', source: require('../../assets/emojis3d/broken_heart.png') },

  // Studio & Sound
  { id: 'headphone', glyph: '🎧', label: 'Mix', category: 'studio', source: require('../../assets/emojis3d/headphone.png') },
  { id: 'mic', glyph: '🎙️', label: 'Vocal', category: 'studio', source: require('../../assets/emojis3d/mic.png') },
  { id: 'note', glyph: '🎵', label: 'Note', category: 'studio', source: require('../../assets/emojis3d/note.png') },
  { id: 'notes', glyph: '🎶', label: 'Melody', category: 'studio', source: require('../../assets/emojis3d/notes.png') },
  { id: 'guitar', glyph: '🎸', label: 'Guitar', category: 'studio', source: require('../../assets/emojis3d/guitar.png') },
  { id: 'piano', glyph: '🎹', label: 'Keys', category: 'studio', source: require('../../assets/emojis3d/piano.png') },
  { id: 'drum', glyph: '🥁', label: 'Drums', category: 'studio', source: require('../../assets/emojis3d/drum.png') },
  { id: 'sparkles', glyph: '✨', label: 'Polish', category: 'studio', source: require('../../assets/emojis3d/sparkles.png') },
  { id: 'rocket', glyph: '🚀', label: 'Launch', category: 'studio', source: require('../../assets/emojis3d/rocket.png') },
  { id: 'crown', glyph: '👑', label: 'King', category: 'studio', source: require('../../assets/emojis3d/crown.png') },
  { id: 'gem', glyph: '💎', label: 'Master', category: 'studio', source: require('../../assets/emojis3d/gem.png') },
  { id: 'bolt', glyph: '⚡', label: 'Energy', category: 'studio', source: require('../../assets/emojis3d/bolt.png') },
  { id: 'star', glyph: '⭐', label: 'Star', category: 'studio', source: require('../../assets/emojis3d/star.png') },

  // Expressive 3D Faces
  { id: 'joy', glyph: '😂', label: 'Laugh', category: 'faces', source: require('../../assets/emojis3d/joy.png') },
  { id: 'heart_eyes', glyph: '😍', label: 'Adore', category: 'faces', source: require('../../assets/emojis3d/heart_eyes.png') },
  { id: 'star_struck', glyph: '🤩', label: 'Hyped', category: 'faces', source: require('../../assets/emojis3d/star_struck.png') },
  { id: 'sunglasses', glyph: '😎', label: 'Vibe', category: 'faces', source: require('../../assets/emojis3d/sunglasses.png') },
  { id: 'party', glyph: '🥳', label: 'Release', category: 'faces', source: require('../../assets/emojis3d/party.png') },
  { id: 'mind_blown', glyph: '🤯', label: 'Unreal', category: 'faces', source: require('../../assets/emojis3d/mind_blown.png') },
  { id: 'salute', glyph: '🫡', label: 'Salute', category: 'faces', source: require('../../assets/emojis3d/salute.png') },
  { id: 'pleading', glyph: '🥺', label: 'Please', category: 'faces', source: require('../../assets/emojis3d/pleading.png') },
  { id: 'sob', glyph: '😭', label: 'Emotional', category: 'faces', source: require('../../assets/emojis3d/sob.png') },
];

export const QUICK_REACTION_GLYPHS = ['❤️', '🔥', '👍', '🎧', '😂', '🙌'];

const GLYPH_INDEX = new Map<string, Emoji3DItem>();
for (const item of EMOJI_3D_CATALOG) {
  GLYPH_INDEX.set(item.glyph, item);
  GLYPH_INDEX.set(item.glyph.replace(/\uFE0F/g, ''), item);
}

export function find3DEmoji(glyph: string): Emoji3DItem | undefined {
  return GLYPH_INDEX.get(glyph) || GLYPH_INDEX.get(glyph.replace(/\uFE0F/g, ''));
}

export function Emoji3D({
  glyph,
  size = 24,
  style,
}: {
  glyph: string;
  size?: number;
  style?: StyleProp<ImageStyle>;
}) {
  const entry = find3DEmoji(glyph);
  if (!entry) {
    return (
      <Text style={[styles.fallbackText, { fontSize: Math.round(size * 0.84), lineHeight: Math.round(size * 1.05) }]}>
        {glyph}
      </Text>
    );
  }
  return (
    <Image
      source={entry.source}
      style={[{ width: size, height: size }, style]}
      contentFit="contain"
      transition={0}
      accessibilityLabel={entry.label}
    />
  );
}

const styles = StyleSheet.create({
  fallbackText: {
    textAlign: 'center',
  },
});
