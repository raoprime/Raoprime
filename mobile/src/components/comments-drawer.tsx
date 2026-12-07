import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useApp } from '../context/app-context';
import {
  deleteMediaComment,
  fetchMediaComments,
  postMediaComment,
} from '../services/api';
import { Colors, Fonts, HairlineWidth, Radii, WebInputReset } from '../theme';
import type { MediaComment } from '../types/raoprime';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';
import { formatTimeShort, getDisplayName } from '../utils/message-helpers';
import { HairlineDivider } from './ui-primitives';
import { VerifiedBadge } from './verified-badge';

/**
 * Shared In-App Community Comments section reused cleanly inside
 * WatchSheetModal, FullPlayerSheet, and Shorts comments drawer.
 */
export function CommentsPanel({
  mediaId,
  maxListCount = 40,
}: {
  mediaId: string;
  maxListCount?: number;
}) {
  const { serverState, authUser, authToken, chatId, profile, showToast } = useApp();
  const [comments, setComments] = useState<MediaComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  const loadComments = useCallback(
    async (signal?: AbortSignal) => {
      if (!mediaId) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetchMediaComments(serverState.resolvedUrl, mediaId, signal);
        if (signal?.aborted) return;
        setComments(Array.isArray(res.comments) ? res.comments : []);
      } catch (err) {
        if (signal?.aborted) return;
        setError(err instanceof Error ? err.message : 'Unable to load comments');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [mediaId, serverState.resolvedUrl],
  );

  useEffect(() => {
    const ac = new AbortController();
    loadComments(ac.signal);
    return () => ac.abort();
  }, [loadComments]);

  const handleSubmit = async () => {
    const clean = draft.trim();
    if (!clean || sending) return;
    setSending(true);
    try {
      const authorLabel = authUser?.displayName || authUser?.username || getDisplayName(profile);
      const res = await postMediaComment(
        serverState.resolvedUrl,
        mediaId,
        {
          text: clean,
          authorName: authorLabel,
          chatId,
        },
        authToken,
      );
      setDraft('');
      setComments(Array.isArray(res.comments) ? res.comments : [res.comment, ...comments]);
      triggerSuccessHaptic();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not post comment');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    triggerSelectionHaptic();
    try {
      const res = await deleteMediaComment(
        serverState.resolvedUrl,
        mediaId,
        commentId,
        chatId,
        authToken,
      );
      setComments(Array.isArray(res.comments) ? res.comments : comments.filter((c) => c.id !== commentId));
      showToast('Comment removed');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete comment');
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.headerRow}>
        <Text style={styles.heading}>Comments</Text>
        <Text style={styles.countText}>{comments.length}</Text>
      </View>

      <View style={styles.composerRow}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarInitial}>
            {(authUser?.displayName || authUser?.username || getDisplayName(profile) || 'L')
              .charAt(0)
              .toUpperCase()}
          </Text>
        </View>
        <View style={styles.inputWrap}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Add a comment for @raoprime..."
            placeholderTextColor={Colors.textMuted}
            maxLength={400}
            returnKeyType="send"
            onSubmitEditing={handleSubmit}
            style={[styles.input, WebInputReset]}
          />
          {draft.trim().length > 0 ? (
            <Pressable
              onPress={handleSubmit}
              disabled={sending}
              style={styles.sendBtn}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Post comment"
            >
              {sending ? (
                <ActivityIndicator size="small" color={Colors.textInverse} />
              ) : (
                <Feather name="arrow-up" size={14} color={Colors.textInverse} />
              )}
            </Pressable>
          ) : null}
        </View>
      </View>

      {loading ? (
        <View style={styles.stateBox}>
          <ActivityIndicator size="small" color={Colors.textSecondary} />
        </View>
      ) : error ? (
        <View style={styles.stateBox}>
          <Text style={styles.stateText}>{error}</Text>
          <Pressable onPress={() => loadComments()} hitSlop={8}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : comments.length === 0 ? (
        <View style={styles.stateBox}>
          <Text style={styles.stateText}>No comments yet — share your thoughts above.</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {comments.slice(0, maxListCount).map((c, idx) => {
            const isMine = Boolean(
              (authUser?.username && c.username && authUser.username === c.username) ||
                (!c.username && c.chatId && c.chatId === chatId),
            );
            return (
              <View key={c.id}>
                {idx > 0 ? <HairlineDivider insetHorizontal={38} /> : null}
                <View style={styles.commentRow}>
                  <View style={styles.commentAvatar}>
                    <Text style={styles.commentAvatarTxt}>
                      {(c.authorName || 'L').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.commentBodyCol}>
                    <View style={styles.commentMetaRow}>
                      <Text style={styles.commentAuthor} numberOfLines={1}>
                        {c.authorName}
                      </Text>
                      {c.verified ? <VerifiedBadge size={11} color={Colors.accentBlue} /> : null}
                      {c.createdAt ? (
                        <Text style={styles.commentTime}>· {formatTimeShort(c.createdAt)}</Text>
                      ) : null}
                    </View>
                    <Text style={styles.commentText}>{c.text}</Text>
                  </View>
                  {isMine ? (
                    <Pressable
                      onPress={() => handleDelete(c.id)}
                      hitSlop={8}
                      style={styles.delBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Delete comment"
                    >
                      <Feather name="trash-2" size={13} color={Colors.textMuted} />
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 12,
    paddingVertical: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heading: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  countText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.pill,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    paddingLeft: 14,
    paddingRight: 5,
    minHeight: 38,
    gap: 6,
  },
  input: {
    flex: 1,
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    color: Colors.textPrimary,
    paddingVertical: 7,
  },
  sendBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateBox: {
    paddingVertical: 16,
    alignItems: 'center',
    gap: 6,
  },
  stateText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  retryText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.accentBlue,
  },
  list: {
    gap: 8,
  },
  commentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 6,
  },
  commentAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  commentAvatarTxt: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  commentBodyCol: {
    flex: 1,
    gap: 3,
  },
  commentMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  commentAuthor: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textSecondary,
    flexShrink: 1,
  },
  commentTime: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11,
    color: Colors.textMuted,
  },
  commentText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13.5,
    lineHeight: 18.5,
    color: Colors.textPrimary,
  },
  delBtn: {
    padding: 6,
  },
});
