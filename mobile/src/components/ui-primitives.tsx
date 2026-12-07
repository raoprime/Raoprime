import React, { createContext, useContext, useEffect, useRef } from 'react';
import {
  Animated,
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { Colors, HairlineWidth } from '../theme';

export interface SafeEdgeInsets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

const DeviceInsetsContext = createContext<SafeEdgeInsets>({
  top: 0,
  bottom: 0,
  left: 0,
  right: 0,
});

/**
 * Propagates reliable device safe-area insets (notably Android bottom gesture bar & notch)
 * down into separate Android Dialog Modal windows where SafeAreaView can misread 0.
 */
export function DeviceInsetsProvider({
  insets,
  children,
}: {
  insets: SafeEdgeInsets;
  children: React.ReactNode;
}) {
  return (
    <DeviceInsetsContext.Provider value={insets}>
      {children}
    </DeviceInsetsContext.Provider>
  );
}

export function useDeviceInsets(): SafeEdgeInsets {
  return useContext(DeviceInsetsContext);
}

/**
 * Hardware-accelerated pressable that responds on touch-down with an interruptible
 * critically damped spring scale without shifting surrounding layout bounds.
 */
export function TactilePressable({
  scaleTo = 0.96,
  style,
  containerStyle,
  children,
  onPressIn,
  onPressOut,
  ...rest
}: PressableProps & {
  scaleTo?: number;
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const flatStyle = StyleSheet.flatten(style) || {};
  const { flex, flexGrow, flexShrink, flexBasis, ...innerStyle } = flatStyle as ViewStyle;
  const outerFlex: ViewStyle | undefined =
    flex !== undefined || flexGrow !== undefined || flexShrink !== undefined || flexBasis !== undefined
      ? {
          ...(flex !== undefined ? { flex } : {}),
          ...(flexGrow !== undefined ? { flexGrow } : {}),
          ...(flexShrink !== undefined ? { flexShrink } : {}),
          ...(flexBasis !== undefined ? { flexBasis } : {}),
        }
      : undefined;

  const animateTo = (target: number) => {
    Animated.spring(scaleAnim, {
      toValue: target,
      damping: 18,
      stiffness: 280,
      mass: 0.7,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Pressable
      onPressIn={(e) => {
        animateTo(scaleTo);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        animateTo(1);
        onPressOut?.(e);
      }}
      style={[outerFlex, containerStyle]}
      {...rest}
    >
      <Animated.View style={[innerStyle, { transform: [{ scale: scaleAnim }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

/**
 * Crisp 0.5px architectural divider line separating content groups without heavy borders.
 */
export function HairlineDivider({
  insetHorizontal = 0,
  style,
}: {
  insetHorizontal?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        styles.hairline,
        insetHorizontal > 0 && { marginHorizontal: insetHorizontal },
        style,
      ]}
    />
  );
}

/**
 * 60fps native-driver scaleY audio meter lines indicating active playback cleanly.
 */
export function AnimatedWaveform({
  playing,
  color = Colors.accentWhite,
  barWidth = 2,
  maxHeight = 14,
  gap = 2.5,
}: {
  playing: boolean;
  color?: string;
  barWidth?: number;
  maxHeight?: number;
  gap?: number;
}) {
  const bars = useRef([
    new Animated.Value(0.35),
    new Animated.Value(0.75),
    new Animated.Value(0.45),
    new Animated.Value(0.85),
  ]).current;

  useEffect(() => {
    if (!playing) {
      bars.forEach((b, i) => {
        b.stopAnimation();
        b.setValue([0.32, 0.52, 0.38, 0.44][i]);
      });
      return;
    }

    const loops = bars.map((val, idx) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(val, {
            toValue: 1,
            duration: 240 + idx * 80,
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0.25 + (idx % 2) * 0.15,
            duration: 260 + idx * 70,
            useNativeDriver: true,
          }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => {
      loops.forEach((l) => l.stop());
    };
  }, [bars, playing]);

  return (
    <View style={[styles.waveRow, { height: maxHeight, gap }]}>
      {bars.map((val, idx) => (
        <Animated.View
          key={idx}
          style={[
            styles.waveBar,
            {
              width: barWidth,
              height: maxHeight,
              backgroundColor: color,
              transform: [{ scaleY: val }],
            },
          ]}
        />
      ))}
    </View>
  );
}

/**
 * Calm breathing status dot reserved strictly for live server or recording telemetry.
 */
export function LiveStatusDot({
  active = true,
  color = Colors.accentGreen,
  size = 6,
}: {
  active?: boolean;
  color?: string;
  size?: number;
}) {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!active) {
      opacity.stopAnimation();
      opacity.setValue(0.75);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.35, duration: 900, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 900, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, opacity]);

  return (
    <Animated.View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        opacity,
      }}
    />
  );
}

/**
 * Safe modal root respecting full-screen edge-to-edge Android insets.
 */
export function ModalSafeContainer({
  children,
  style,
  minTop = 10,
  minBottom = 14,
  ignoreTop = false,
  ignoreBottom = false,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  minTop?: number;
  minBottom?: number;
  ignoreTop?: boolean;
  ignoreBottom?: boolean;
}) {
  const insets = useDeviceInsets();
  const topPad = ignoreTop ? 0 : Math.max(insets.top, minTop);
  const bottomPad = ignoreBottom ? 0 : Math.max(insets.bottom, minBottom);

  return (
    <View
      style={[
        styles.modalSafe,
        { paddingTop: topPad, paddingBottom: bottomPad },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/**
 * 60fps native-driver shimmer block & YouTube-grade 16:9 loading skeleton.
 */
export function ShimmerBlock({ style }: { style?: StyleProp<ViewStyle> }) {
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.9, duration: 750, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.45, duration: 750, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [pulse]);

  return <Animated.View style={[styles.shimmerBase, style, { opacity: pulse }]} />;
}

export function FeedShimmerSkeleton({ count = 2 }: { count?: number }) {
  return (
    <View style={styles.skelFeed}>
      {Array.from({ length: count }).map((_, idx) => (
        <View key={idx} style={styles.skelItem}>
          <ShimmerBlock style={styles.skelThumb} />
          <View style={styles.skelMetaRow}>
            <ShimmerBlock style={styles.skelAvatar} />
            <View style={styles.skelLines}>
              <ShimmerBlock style={[styles.skelLine, { width: '90%' }]} />
              <ShimmerBlock style={[styles.skelLine, { width: '68%' }]} />
              <ShimmerBlock style={[styles.skelLine, { width: '42%', height: 10 }]} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  hairline: {
    height: HairlineWidth,
    backgroundColor: Colors.hairline,
    width: '100%',
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  waveBar: {
    borderRadius: 1,
  },
  modalSafe: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  shimmerBase: {
    backgroundColor: '#242429',
  },
  skelFeed: {
    gap: 20,
    paddingBottom: 16,
  },
  skelItem: {
    gap: 12,
  },
  skelThumb: {
    width: '100%',
    aspectRatio: 16 / 9,
  },
  skelMetaRow: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  skelAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  skelLines: {
    flex: 1,
    gap: 7,
    paddingTop: 2,
  },
  skelLine: {
    height: 12,
    borderRadius: 6,
  },
});
