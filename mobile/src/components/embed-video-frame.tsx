import React, { useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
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
 * Displays crisp poster thumbnail immediately at 0ms while loading hardware-accelerated
 * HTTPS /embed/:videoId wrapper inside Android WebView (or standard iframe on web).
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
  const cleanBase = serverBaseUrl.replace(/\/+$/, '');
  const embedUri = `${cleanBase}/embed/${encodeURIComponent(videoId)}?mute=${muted ? '1' : '0'}&loop=${loop ? '1' : '0'}`;

  return (
    <View style={styles.root}>
      <StudioImage source={{ uri: posterUri }} style={styles.poster} contentFit={contentFit} />

      {Platform.OS === 'web' ? (
        React.createElement('iframe', {
          src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&playsinline=1&rel=0&modestbranding=1&mute=${muted ? '1' : '0'}${loop ? `&loop=1&playlist=${encodeURIComponent(videoId)}` : ''}`,
          style: {
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            border: 'none',
            opacity: loaded ? 1 : 0,
          },
          allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
          onLoad: () => setLoaded(true),
        })
      ) : (
        <WebView
          source={{ uri: embedUri, headers: { Referer: cleanBase } }}
          style={[styles.webview, !loaded && styles.hidden]}
          allowsFullscreenVideo
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          javaScriptEnabled
          domStorageEnabled
          onLoadEnd={() => setLoaded(true)}
          setSupportMultipleWindows={false}
        />
      )}

      {!loaded ? (
        <View style={styles.loaderOverlay} pointerEvents="none">
          <ActivityIndicator size="small" color={Colors.accentWhite} />
        </View>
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
  webview: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'transparent',
  },
  hidden: {
    opacity: 0,
  },
  loaderOverlay: {
    position: 'absolute',
    right: 12,
    top: 12,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(9, 9, 11, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
