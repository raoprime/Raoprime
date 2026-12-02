import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../theme';

export function VerifiedBadge({
  size = 14,
  color = Colors.textSecondary,
}: {
  size?: number;
  color?: string;
}) {
  return <Ionicons name="checkmark-circle" size={size} color={color} />;
}
