import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Colors } from '../theme';
import { StudioImage } from './studio-image';

interface EmbedVideoFrameProps {
  videoId: string;
  serverBaseUrl: string;
  posterUri: string;
  muted?: boolean;
  loop?: boolean;
  contentFit?: 'cover' | 'contain';
}

/**
 * Hardware-layered HTTPS player frame: renders crisp cached poster instantly, fades in
 * the active stream without persistent spinner overlays blocking artwork.
 */
export function EmbedVideoFrame({
  videoId,
  serverBaseUrl,
  posterUri,
  muted = false,
  loop = false,
  contentFit = 'cover',
}: EmbedVideoFrameProps) {
  const [loaded, setLoaded] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const barAnim = useRef(new Animated.Value(0.25)).current;

  const cleanBase = serverBaseUrl.replace(/\/+$/, '');
  const embedUri = `${cleanBase}/embed/${encodeURIComponent(videoId)}?mute=${muted ? '1' : '0'}&loop=${loop ? '1' : '0'}`;

  useEffect(() => {
    setLoaded(false);
    fadeAnim.setValue(0);

    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(barAnim, { toValue: 1, duration: 750, useNativeDriver: true }),
        Animated.timing(barAnim, { toValue: 0.25, duration: 750, useNativeDriver: true }),
      ]),
    );
    pulse.start();

    // Failsafe clear so slow networks never trap the poster behind a frozen loader
    const timer = setTimeout(() => {
      setLoaded(true);
    }, 2200);

    return () => {
      pulse.stop();
      clearTimeout(timer);
    };
  }, [barAnim, fadeAnim, videoId]);

  useEffect(() => {
    if (!loaded) return;
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 240,
      useNativeDriver: true,
    }).start();
  }, [fadeAnim, loaded]);

  return (
    <View style={styles.root}>
      <StudioImage source={{ uri: posterUri }} style={styles.poster} contentFit={contentFit} />

      <Animated.View style={[styles.playerLayer, { opacity: fadeAnim }]}>
        {Platform.OS === 'web' ? (
          React.createElement('iframe', {
            src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&playsinline=1&rel=0&modestbranding=1&mute=${muted ? '1' : '0'}${loop ? `&loop=1&playlist=${encodeURIComponent(videoId)}` : ''}`,
            style: {
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              border: 'none',
            },
            allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
            onLoad: () => setLoaded(true),
          })
        ) : (
          <WebView
            source={{ uri: embedUri, headers: { Referer: cleanBase } }}
            style={styles.webview}
            allowsFullscreenVideo
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            javaScriptEnabled
            domStorageEnabled
            androidLayerType="hardware"
            setSupportMultipleWindows={false}
            onMessage={(e) => {
              if (e.nativeEvent.data === 'yt-ready') setLoaded(true);
            }}
            onLoadEnd={() => setLoaded(true)}
          />
        )}
      </Animated.View>

      {!loaded ? (
        <Animated.View
          style={[styles.loadingHairline, { opacity: barAnim }]}
          pointerEvents="none"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000',
    position: 'relative',
    overflow: 'hidden',
  },
  poster: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  playerLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  loadingHairline: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    backgroundColor: Colors.accentWhite,
  },
});
