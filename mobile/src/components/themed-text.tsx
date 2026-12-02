import React from 'react';
import { Text, type TextProps } from 'react-native';
import { Typography } from '../theme';

type Variant = keyof typeof Typography;

export function ThemedText({
  variant = 'body',
  style,
  ...props
}: TextProps & { variant?: Variant }) {
  return <Text style={[Typography[variant], style]} {...props} />;
}
