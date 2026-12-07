import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { APP_VERSION } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { fetchSupportDiagnostics } from '../services/api';
import { Colors, Fonts, Radii, Spacing, WebInputReset } from '../theme';
import type {
  SupportCategory,
  SupportDiagnosticsPayload,
  SupportPriority,
  SupportTicketRecord,
} from '../types/raoprime';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';
import { formatTimeShort } from '../utils/message-helpers';
import { HairlineDivider, LiveStatusDot, ModalSafeContainer, TactilePressable } from './ui-primitives';

type SupportTabKey = 'assist' | 'new' | 'tickets';

const CATEGORIES: Array<{
  key: SupportCategory;
  icon: keyof typeof Feather.glyphMap;
  title: string;
  desc: string;
}> = [
  {
    key: 'Demo Upload',
    icon: 'upload-cloud',
    title: 'Demo Upload',
    desc: 'WAV/MP3 upload & A&R queue',
  },
  {
    key: 'Audio & Stems',
    icon: 'sliders',
    title: 'Audio & Stems',
    desc: 'Playback, speed & mixer stems',
  },
  {
    key: 'Room Sync & Chat',
    icon: 'refresh-cw',
    title: 'Web & Room Sync',
    desc: 'Mirror desktop @handle cleanly',
  },
  {
    key: 'Account & Verification',
    icon: 'shield',
    title: 'Account & Badge',
    desc: 'Password, handle & verification',
  },
];

const QUICK_GUIDES = [
  {
    q: 'Which audio formats & sizes can I pitch?',
    a: 'Studio accepts lossless .wav, .flac, .mp3, .m4a, .aac, .ogg, and .zip stem archives up to 50 MB directly, or unlimited cloud links.',
  },
  {
    q: 'How do I sync my laptop room with the phone app?',
    a: 'Open Settings -> Room Handle & Sync to copy or paste your @handle. Messages, playlists, and tickets stay mirrored in real time.',
  },
  {
    q: 'Does Raoprime take royalties or song rights?',
    a: 'Never. Artists retain 100% master and publishing ownership with zero label cut.',
  },
  {
    q: 'How fast does Studio Support respond?',
    a: 'Tickets attach live diagnostics automatically and route straight to our Producer Desk with under 2-hour average turnaround.',
  },
];

/**
 * Flagship Help & Concierge Hub (`v5.8.0`):
 * Atmospheric crimson-obsidian header, 2x2 tonal topic launcher, clean accordion FAQ,
 * borderless ticket composer, and unified status tracker.
 */
export function SupportHubModal() {
  const {
    isSupportOpen,
    setSupportOpen,
    supportInitialTopic,
    chatId,
    profile,
    serverState,
    supportTickets,
    refreshSupportTickets,
    createSupportTicket,
    setSupportTicketStatus,
    setActiveTab,
    setWebSyncOpen,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<SupportTabKey>('assist');
  const [diagnostics, setDiagnostics] = useState<SupportDiagnosticsPayload | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [checkingDiag, setCheckingDiag] = useState(false);
  const [diagError, setDiagError] = useState(false);
  const [expandedFaqIdx, setExpandedFaqIdx] = useState<number | null>(0);

  const [category, setCategory] = useState<SupportCategory>('Audio & Stems');
  const [priority, setPriority] = useState<SupportPriority>('standard');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [contact, setContact] = useState('');
  const [escalateToChat, setEscalateToChat] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState<SupportTicketRecord | null>(null);
  const [expandedTicketId, setExpandedTicketId] = useState<string | null>(null);

  const runDiagnostics = useCallback(async () => {
    setCheckingDiag(true);
    setDiagError(false);
    try {
      const res = await fetchSupportDiagnostics(serverState.resolvedUrl);
      setDiagnostics(res.diagnostics);
      setLatencyMs(res.latencyMs);
    } catch {
      setDiagError(true);
    } finally {
      setCheckingDiag(false);
    }
  }, [serverState.resolvedUrl]);

  useEffect(() => {
    if (!isSupportOpen) return;
    setSubmittedTicket(null);
    setContact(profile.email || profile.phoneNumber || '');
    refreshSupportTickets();
    runDiagnostics();
    if (supportInitialTopic) {
      const matched = CATEGORIES.find((c) => c.key === supportInitialTopic);
      if (matched) {
        setCategory(matched.key);
        setTab('new');
      } else if (supportInitialTopic === 'tickets') {
        setTab('tickets');
      } else {
        setTab('assist');
      }
    } else {
      setTab('assist');
    }
  }, [
    isSupportOpen,
    supportInitialTopic,
    profile.email,
    profile.phoneNumber,
    refreshSupportTickets,
    runDiagnostics,
  ]);

  const handleLaunchTopic = (topicKey: SupportCategory) => {
    triggerSelectionHaptic();
    setCategory(topicKey);
    setSubmittedTicket(null);
    setTab('new');
  };

  const handleSubmitTicket = async () => {
    if (subject.trim().length < 3) {
      showToast('Please enter a short issue subject');
      return;
    }
    if (description.trim().length < 6) {
      showToast('Please describe the issue (at least 6 characters)');
      return;
    }
    setSubmitting(true);
    const res = await createSupportTicket({
      category,
      priority,
      subject: subject.trim(),
      description: description.trim(),
      contact: contact.trim() || undefined,
      escalateToChat,
    });
    setSubmitting(false);
    if (!res.ok || !res.ticket) {
      showToast(res.error || 'Could not submit support ticket');
      return;
    }
    triggerSuccessHaptic();
    setSubmittedTicket(res.ticket);
    setSubject('');
    setDescription('');
    showToast(`Ticket #${res.ticket.ticketCode} submitted`);
  };

  const handleToggleResolve = async (ticket: SupportTicketRecord) => {
    const next = ticket.status === 'resolved' ? 'open' : 'resolved';
    const res = await setSupportTicketStatus(ticket.id, next);
    if (res.ok) {
      if (next === 'resolved') triggerSuccessHaptic();
      showToast(next === 'resolved' ? 'Ticket marked resolved' : 'Ticket reopened');
    } else {
      showToast(res.error || 'Update failed');
    }
  };

  const openTicketCount = supportTickets.filter((t) => t.status !== 'resolved').length;

  return (
    <Modal
      visible={isSupportOpen}
      animationType="slide"
      transparent={false}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => setSupportOpen(false)}
    >
      <ModalSafeContainer style={styles.root}>
        <LinearGradient
          colors={['#2B1218', '#140C0F', Colors.background]}
          locations={[0, 0.55, 1]}
          style={styles.heroWash}
        >
          <View style={styles.headerRow}>
            <View style={{ gap: 4 }}>
              <Text style={styles.headerTitle}>Studio Support</Text>
              <View style={styles.liveSubRow}>
                <LiveStatusDot
                  active={!diagError}
                  color={diagError ? Colors.accentAmber : Colors.accentGreen}
                  size={6}
                />
                <Text style={styles.liveSubText}>
                  {diagnostics
                    ? `Live Desk · ${diagnostics.responseSla}`
                    : diagError
                      ? 'Offline mode'
                      : 'Connecting to Studio Desk...'}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={() => setSupportOpen(false)}
              style={styles.closeBtn}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close Studio Support"
            >
              <Feather name="x" size={20} color={Colors.textPrimary} />
            </Pressable>
          </View>

          {/* Clean Tonal Pill Switcher */}
          <View style={styles.pillTabRow}>
            {(
              [
                { key: 'assist', label: 'Help Center' },
                { key: 'new', label: 'New Request' },
                {
                  key: 'tickets',
                  label: openTicketCount > 0 ? `Tickets (${openTicketCount})` : 'Tickets',
                },
              ] as Array<{ key: SupportTabKey; label: string }>
            ).map((item) => {
              const active = tab === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => {
                    setTab(item.key);
                    if (item.key === 'tickets') refreshSupportTickets();
                  }}
                  style={[styles.pillTab, active && styles.pillTabActive]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.pillTabText, active && styles.pillTabTextActive]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </LinearGradient>

        {tab === 'assist' ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollBody}
            showsVerticalScrollIndicator={false}
          >
            {/* 2x2 Borderless Tonal Topic Launcher */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionHeading}>How can we help?</Text>
              <View style={styles.topicGrid}>
                {CATEGORIES.map((topic) => (
                  <TactilePressable
                    key={topic.key}
                    onPress={() => handleLaunchTopic(topic.key)}
                    containerStyle={styles.topicCardOuter}
                    style={styles.topicCard}
                    accessibilityRole="button"
                    accessibilityLabel={`Support topic ${topic.title}`}
                  >
                    <View style={styles.topicIconWell}>
                      <Feather name={topic.icon} size={16} color="#F3D6DC" />
                    </View>
                    <Text style={styles.topicTitle}>{topic.title}</Text>
                    <Text style={styles.topicDesc} numberOfLines={2}>
                      {topic.desc}
                    </Text>
                  </TactilePressable>
                ))}
              </View>
            </View>

            {/* Open Borderless FAQ List */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionHeading}>Common Questions</Text>
              <View>
                {QUICK_GUIDES.map((faq, idx) => {
                  const open = expandedFaqIdx === idx;
                  return (
                    <View key={faq.q}>
                      {idx > 0 ? <HairlineDivider /> : null}
                      <Pressable
                        onPress={() => setExpandedFaqIdx(open ? null : idx)}
                        style={styles.faqRow}
                      >
                        <Text style={styles.faqQuestion}>{faq.q}</Text>
                        <Feather
                          name={open ? 'chevron-up' : 'chevron-down'}
                          size={16}
                          color={Colors.textSecondary}
                        />
                      </Pressable>
                      {open ? <Text style={styles.faqAnswer}>{faq.a}</Text> : null}
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Clean Action & Live Ping Footer */}
            <View style={styles.footerUtilityBlock}>
              <Pressable
                onPress={() => {
                  setSupportOpen(false);
                  setWebSyncOpen(true);
                }}
                style={({ pressed }) => [styles.footerActionRow, pressed && { opacity: 0.72 }]}
              >
                <Feather name="settings" size={16} color={Colors.textSecondary} />
                <Text style={styles.footerActionText}>Open Studio Settings</Text>
                <Feather name="chevron-right" size={16} color={Colors.textMuted} />
              </Pressable>

              <Pressable
                onPress={runDiagnostics}
                disabled={checkingDiag}
                style={({ pressed }) => [styles.footerActionRow, pressed && { opacity: 0.72 }]}
              >
                <Feather name="activity" size={16} color={Colors.accentGreen} />
                <Text style={styles.footerActionText}>
                  {checkingDiag
                    ? 'Testing server latency...'
                    : diagError
                      ? 'Server offline · Tap to retry'
                      : `Studio API Online${latencyMs ? ` · ${latencyMs} ms` : ''}`}
                </Text>
                <Text style={styles.retestLink}>Re-test</Text>
              </Pressable>
            </View>
          </ScrollView>
        ) : null}

        {tab === 'new' ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollBody}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {submittedTicket ? (
              <View style={styles.confirmCard}>
                <View style={styles.confirmIconWrap}>
                  <Feather name="check" size={22} color={Colors.accentGreen} />
                </View>
                <Text style={styles.confirmCode}>Ticket #{submittedTicket.ticketCode}</Text>
                <Text style={styles.confirmTitle}>Request Received</Text>
                <Text style={styles.confirmDesc}>
                  {submittedTicket.escalateToChat
                    ? 'Attached room diagnostics and notified the Producer Desk chat.'
                    : 'Saved to your ticket tracker. Average response under 2 hours.'}
                </Text>

                <View style={styles.confirmActions}>
                  <TactilePressable
                    onPress={() => {
                      setSubmittedTicket(null);
                      setTab('tickets');
                    }}
                    style={styles.confirmPrimaryBtn}
                  >
                    <Text style={styles.confirmPrimaryText}>Track Status</Text>
                  </TactilePressable>

                  <TactilePressable
                    onPress={() => {
                      setSupportOpen(false);
                      setActiveTab('chat');
                    }}
                    style={styles.confirmSecondaryBtn}
                  >
                    <Text style={styles.confirmSecondaryText}>Open Chat</Text>
                  </TactilePressable>
                </View>
              </View>
            ) : (
              <>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Topic</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipStrip}
                  >
                    {(
                      [
                        'Audio & Stems',
                        'Demo Upload',
                        'Room Sync & Chat',
                        'Account & Verification',
                        'Bug Report',
                      ] as SupportCategory[]
                    ).map((cat) => {
                      const active = category === cat;
                      return (
                        <Pressable
                          key={cat}
                          onPress={() => setCategory(cat)}
                          style={[styles.catChip, active && styles.catChipActive]}
                        >
                          <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                            {cat}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Urgency</Text>
                  <View style={styles.priorityRow}>
                    {(
                      [
                        { key: 'standard', title: 'Standard', sub: '< 2 hr reply' },
                        { key: 'urgent', title: 'Urgent Release', sub: 'Fast escalation' },
                      ] as Array<{ key: SupportPriority; title: string; sub: string }>
                    ).map((item) => {
                      const active = priority === item.key;
                      return (
                        <Pressable
                          key={item.key}
                          onPress={() => setPriority(item.key)}
                          style={[styles.priorityCard, active && styles.priorityCardActive]}
                        >
                          <Text style={[styles.priorityTitle, active && { color: '#140A0D' }]}>
                            {item.title}
                          </Text>
                          <Text style={[styles.prioritySub, active && { color: '#4A2029' }]}>
                            {item.sub}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Subject</Text>
                  <TextInput
                    value={subject}
                    onChangeText={setSubject}
                    placeholder="e.g. WAV upload paused or mix question"
                    placeholderTextColor={Colors.textMuted}
                    maxLength={140}
                    style={[styles.lineInput, WebInputReset]}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Details</Text>
                  <TextInput
                    value={description}
                    onChangeText={setDescription}
                    placeholder="Describe what happened or what you need..."
                    placeholderTextColor={Colors.textMuted}
                    multiline
                    maxLength={2000}
                    style={[styles.lineInput, styles.multilineInput, WebInputReset]}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Contact (Optional)</Text>
                  <TextInput
                    value={contact}
                    onChangeText={setContact}
                    placeholder="Email or WhatsApp number"
                    placeholderTextColor={Colors.textMuted}
                    maxLength={120}
                    style={[styles.lineInput, WebInputReset]}
                  />
                </View>

                <View style={styles.toggleRow}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.toggleTitle}>Escalate to Producer Chat</Text>
                    <Text style={styles.toggleSub}>
                      Attaches @{chatId} · v{APP_VERSION} · {Platform.OS}
                    </Text>
                  </View>
                  <Switch
                    value={escalateToChat}
                    onValueChange={(v) => setEscalateToChat(v)}
                    trackColor={{ false: Colors.surfaceHighest, true: 'rgba(225, 29, 72, 0.4)' }}
                    thumbColor={escalateToChat ? '#F3D6DC' : Colors.textMuted}
                  />
                </View>

                <TactilePressable
                  onPress={handleSubmitTicket}
                  disabled={submitting}
                  style={styles.submitTicketBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Submit Support Ticket"
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#140A0D" />
                  ) : (
                    <>
                      <Feather name="send" size={15} color="#140A0D" />
                      <Text style={styles.submitTicketText}>Send Support Request</Text>
                    </>
                  )}
                </TactilePressable>
              </>
            )}
          </ScrollView>
        ) : null}

        {tab === 'tickets' ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollBody}
            showsVerticalScrollIndicator={false}
          >
            {supportTickets.length === 0 ? (
              <View style={styles.emptyTickets}>
                <View style={styles.emptyIconWell}>
                  <Feather name="inbox" size={24} color="#F3D6DC" />
                </View>
                <Text style={styles.emptyTitle}>No open requests</Text>
                <Text style={styles.emptySub}>
                  Tickets you submit appear here with real-time Producer Desk updates.
                </Text>
                <TactilePressable onPress={() => setTab('new')} style={styles.emptyBtn}>
                  <Text style={styles.emptyBtnText}>New Request</Text>
                </TactilePressable>
              </View>
            ) : (
              supportTickets.map((ticket, idx) => {
                const resolved = ticket.status === 'resolved';
                const expanded = expandedTicketId ? expandedTicketId === ticket.id : idx === 0;
                return (
                  <View key={ticket.id} style={styles.ticketCard}>
                    <Pressable
                      onPress={() => setExpandedTicketId(expanded ? '__none__' : ticket.id)}
                      style={styles.ticketTop}
                      accessibilityRole="button"
                      accessibilityLabel={`Toggle ticket ${ticket.ticketCode}`}
                    >
                      <View style={{ flex: 1, gap: 4 }}>
                        <View style={styles.ticketMetaRow}>
                          <Text style={styles.ticketCode}>#{ticket.ticketCode}</Text>
                          <Text style={styles.ticketCat}>· {ticket.category}</Text>
                          {ticket.priority === 'urgent' ? (
                            <Text style={styles.urgentTag}>URGENT</Text>
                          ) : null}
                        </View>
                        <Text style={styles.ticketSubject} numberOfLines={expanded ? undefined : 1}>
                          {ticket.subject}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.statusPill,
                          resolved ? styles.statusPillResolved : styles.statusPillOpen,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusPillText,
                            { color: resolved ? Colors.accentGreen : '#F3D6DC' },
                          ]}
                        >
                          {resolved ? 'Resolved' : 'Open'}
                        </Text>
                      </View>
                    </Pressable>

                    {expanded ? (
                      <View style={styles.ticketBody}>
                        <Text style={styles.ticketDesc}>{ticket.description}</Text>
                        <View style={styles.ticketActionsRow}>
                          <Text style={styles.ticketDate}>{formatTimeShort(ticket.createdAt)}</Text>
                          <Pressable
                            onPress={() => handleToggleResolve(ticket)}
                            style={styles.resolveToggleBtn}
                          >
                            <Text style={styles.resolveToggleText}>
                              {resolved ? 'Reopen' : 'Mark Resolved'}
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}
          </ScrollView>
        ) : null}
      </ModalSafeContainer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  flex: {
    flex: 1,
  },
  heroWash: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    gap: Spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontFamily: Fonts.displayBold,
    fontSize: 23,
    color: Colors.textPrimary,
    letterSpacing: -0.4,
  },
  liveSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveSubText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillTabRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pillTab: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  pillTabActive: {
    backgroundColor: '#F3D6DC',
  },
  pillTabText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  pillTabTextActive: {
    fontFamily: Fonts.bodySemiBold,
    color: '#140A0D',
  },
  scrollBody: {
    padding: Spacing.lg,
    gap: Spacing.xl,
    paddingBottom: 56,
  },
  sectionBlock: {
    gap: 12,
  },
  sectionHeading: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 17,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
  },
  topicGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  topicCardOuter: {
    width: '48%',
  },
  topicCard: {
    backgroundColor: 'rgba(255,255,255,0.045)',
    borderRadius: 18,
    padding: 15,
    gap: 8,
    minHeight: 112,
  },
  topicIconWell: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(225, 29, 72, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topicTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 14.5,
    color: Colors.textPrimary,
  },
  topicDesc: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    lineHeight: 16,
    color: Colors.textSecondary,
  },
  faqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 14,
  },
  faqQuestion: {
    flex: 1,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  faqAnswer: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
    paddingBottom: 14,
  },
  footerUtilityBlock: {
    gap: 2,
    paddingTop: 4,
  },
  footerActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  footerActionText: {
    flex: 1,
    fontFamily: Fonts.bodyMedium,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  retestLink: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: '#F3D6DC',
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  chipStrip: {
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  catChipActive: {
    backgroundColor: '#F3D6DC',
  },
  catChipText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  catChipTextActive: {
    fontFamily: Fonts.bodySemiBold,
    color: '#140A0D',
  },
  priorityRow: {
    flexDirection: 'row',
    gap: 10,
  },
  priorityCard: {
    flex: 1,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.05)',
    padding: 14,
    gap: 2,
  },
  priorityCardActive: {
    backgroundColor: '#F3D6DC',
  },
  priorityTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  prioritySub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  lineInput: {
    backgroundColor: 'rgba(255,255,255,0.055)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14.5,
    color: Colors.textPrimary,
  },
  multilineInput: {
    minHeight: 104,
    textAlignVertical: 'top',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  toggleTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  toggleSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textMuted,
  },
  submitTicketBtn: {
    height: 48,
    borderRadius: Radii.pill,
    backgroundColor: '#F3D6DC',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
  },
  submitTicketText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 15,
    color: '#140A0D',
  },
  confirmCard: {
    backgroundColor: 'rgba(255,255,255,0.045)',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  confirmIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.accentGreenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmCode: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.accentGreen,
  },
  confirmTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 18,
    color: Colors.textPrimary,
  },
  confirmDesc: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13.5,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  confirmPrimaryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: Radii.pill,
    backgroundColor: '#F3D6DC',
  },
  confirmPrimaryText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: '#140A0D',
  },
  confirmSecondaryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  confirmSecondaryText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  emptyTickets: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 20,
    gap: 10,
  },
  emptyIconWell: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(225, 29, 72, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 17,
    color: Colors.textPrimary,
  },
  emptySub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13.5,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyBtn: {
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: Radii.pill,
    backgroundColor: '#F3D6DC',
  },
  emptyBtnText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: '#140A0D',
  },
  ticketCard: {
    backgroundColor: 'rgba(255,255,255,0.045)',
    borderRadius: 16,
    padding: 15,
    gap: 10,
  },
  ticketTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  ticketMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ticketCode: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: '#F3D6DC',
  },
  ticketCat: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  urgentTag: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.accentAmber,
  },
  ticketSubject: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14.5,
    color: Colors.textPrimary,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  statusPillOpen: {
    backgroundColor: 'rgba(225, 29, 72, 0.2)',
  },
  statusPillResolved: {
    backgroundColor: Colors.accentGreenSoft,
  },
  statusPillText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11.5,
  },
  ticketBody: {
    gap: 10,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  ticketDesc: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13.5,
    lineHeight: 19,
    color: Colors.textSecondary,
  },
  ticketActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ticketDate: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textMuted,
  },
  resolveToggleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  resolveToggleText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textPrimary,
  },
});
