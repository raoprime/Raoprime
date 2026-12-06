import React, { useEffect, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { WebView, type WebViewProps } from 'react-native-webview';
import { useApp } from '../context/app-context';
import { type BridgePlaybackEvent, useAudioStudio } from '../context/audio-context';

type WebViewHandle = { injectJavaScript?: (script: string) => void };
const ForwardedWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebViewHandle> }
>;

/**
 * Persistent headless audio bridge rendered once at the root shell.
 * Only activates when `audioEngine === 'embed'` (automatic self-healing fallback
 * whenever direct `audio/mp4` streaming is blocked by datacenter/network rules),
 * keeping real audio, timing, pause/play, seek, and auto-next alive across all tabs.
 */
export function EmbedAudioBridge() {
  const { serverState } = useApp();
  const {
    playerMode,
    audioEngine,
    currentMusicSong,
    registerEmbedCommander,
    handleBridgeEvent,
  } = useAudioStudio();

  const webViewRef = useRef<WebViewHandle | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const handleBridgeRef = useRef(handleBridgeEvent);
  handleBridgeRef.current = handleBridgeEvent;

  const active = playerMode === 'music' && audioEngine === 'embed' && Boolean(currentMusicSong?.id);
  const songId = currentMusicSong?.id || '';
  const cleanBase = serverState.resolvedUrl.replace(/\/+$/, '');
  const embedUri = songId
    ? `${cleanBase}/embed/${encodeURIComponent(songId)}?bridge=1&autoplay=1`
    : '';

  useEffect(() => {
    registerEmbedCommander((cmd, val) => {
      if (Platform.OS === 'web') {
        try {
          iframeRef.current?.contentWindow?.postMessage(
            JSON.stringify({ rpCmd: cmd, val }),
            '*',
          );
        } catch {}
        return;
      }
      const jsArg = val === undefined ? 'undefined' : JSON.stringify(val);
      webViewRef.current?.injectJavaScript?.(
        `if(window.__rpCmd){window.__rpCmd(${JSON.stringify(cmd)},${jsArg});}true;`,
      );
    });
    return () => registerEmbedCommander(null);
  }, [registerEmbedCommander]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onMsg = (ev: MessageEvent) => {
      try {
        const parsed = (typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data) as BridgePlaybackEvent;
        if (parsed && parsed.type === 'yt-bridge') {
          handleBridgeRef.current(parsed);
        }
      } catch {}
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  if (!active || !embedUri) {
    return null;
  }

  return (
    <View style={styles.bridgeBox} pointerEvents="none">
      {Platform.OS === 'web' ? (
        React.createElement('iframe', {
          ref: iframeRef,
          key: songId,
          src: embedUri,
          style: { width: 210, height: 118, border: 'none' },
          allow: 'autoplay; encrypted-media',
        })
      ) : (
        <ForwardedWebView
          ref={webViewRef}
          key={songId}
          source={{ uri: embedUri, headers: { Referer: cleanBase } }}
          style={styles.webview}
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          javaScriptEnabled
          domStorageEnabled
          mixedContentMode="compatibility"
          androidLayerType="hardware"
          onMessage={(e) => {
            try {
              const parsed = JSON.parse(e.nativeEvent.data) as BridgePlaybackEvent;
              if (parsed && parsed.type === 'yt-bridge') {
                handleBridgeRef.current(parsed);
              }
            } catch {}
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bridgeBox: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 210,
    height: 118,
    opacity: 0.01,
    overflow: 'hidden',
    zIndex: -1,
  },
  webview: {
    width: 210,
    height: 118,
    backgroundColor: 'transparent',
  },
});
