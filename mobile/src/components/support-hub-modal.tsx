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
import { APP_VERSION } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { fetchSupportDiagnostics } from '../services/api';
import { Colors, Fonts, HairlineWidth, Radii, Spacing, WebInputReset } from '../theme';
import type {
  SupportCategory,
  SupportDiagnosticsPayload,
  SupportPriority,
  SupportTicketRecord,
} from '../types/raoprime';
import { triggerImpactHaptic, triggerSelectionHaptic } from '../utils/haptics';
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
    desc: 'WAV/MP3 limits, formats & queue',
  },
  {
    key: 'Audio & Stems',
    icon: 'sliders',
    title: 'Audio & Stems',
    desc: 'Playback, scrubbers & stem isolation',
  },
  {
    key: 'Room Sync & Chat',
    icon: 'refresh-cw',
    title: 'Web & Room Sync',
    desc: 'Match desktop ID with phone',
  },
  {
    key: 'Account & Verification',
    icon: 'shield',
    title: 'Account & Verified',
    desc: 'Profile updates & verified badge',
  },
];

const QUICK_GUIDES = [
  {
    q: 'Which audio formats & sizes can I upload?',
    a: 'Studio accepts direct lossless .wav, .flac, .mp3, .m4a, .aac, .ogg, and .zip stem archives up to 50 MB directly in the Submit tab, or unlimited private cloud links.',
  },
  {
    q: 'How do I sync my laptop room with the Android app?',
    a: 'Copy your @handle from raoprime.onrender.com/chat Profile, open You -> Web & Room Sync on Android, paste the ID and tap Join. Messages, stems, and tickets stay mirrored.',
  },
  {
    q: 'Does Raoprime take any royalties or rights on uploaded music?',
    a: 'Never. Raoprime is an open non-profit music house — artists retain 100% master and publishing rights with zero label commission.',
  },
  {
    q: 'What happens when I submit a Priority Support Ticket?',
    a: 'Your ticket is logged with live room diagnostics, assigned an #RP-reference code synced to Firestore, and can auto-notify the live Producer Desk chat immediately.',
  },
];

/**
 * High-Level Studio Support & Concierge Hub (`v3.1.0`):
 * Full-screen obsidian sheet with real latency diagnostics, guided issue launchers,
 * structured concierge ticket builder with chat escalation, and live ticket status tracker.
 */
export function SupportHubModal() {
  const {
    isSupportOpen,
    setSupportOpen,
    supportInitialTopic,
    chatId,
    profile,
    serverState,
    wsStatus,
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
  const [diagExpanded, setDiagExpanded] = useState(false);
  const [expandedFaqIdx, setExpandedFaqIdx] = useState<number | null>(0);

  // New Ticket Form state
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
    triggerImpactHaptic();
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
    setSubmittedTicket(res.ticket);
    setSubject('');
    setDescription('');
    showToast(`Ticket #${res.ticket.ticketCode} submitted`);
  };

  const handleToggleResolve = async (ticket: SupportTicketRecord) => {
    const next = ticket.status === 'resolved' ? 'open' : 'resolved';
    triggerSelectionHaptic();
    const res = await setSupportTicketStatus(ticket.id, next);
    if (res.ok) {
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
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.headerGlyph}>
              <Feather name="headphones" size={16} color={Colors.textPrimary} />
            </View>
            <View style={{ gap: 1 }}>
              <Text style={styles.headerTitle}>Studio Support</Text>
              <View style={styles.liveSubRow}>
                <LiveStatusDot
                  active={!diagError}
                  color={diagError ? Colors.accentAmber : Colors.accentGreen}
                  size={5.5}
                />
                <Text style={styles.liveSubText}>
                  {diagnostics
                    ? `Operational · ${diagnostics.responseSla}`
                    : diagError
                    ? 'Offline Diagnostics'
                    : 'Checking Studio Status...'}
                </Text>
              </View>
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

        {/* Clean Underline Segmented Control */}
        <View style={styles.tabStrip}>
          {(
            [
              { key: 'assist', label: 'Overview' },
              { key: 'new', label: 'New Ticket' },
              { key: 'tickets', label: openTicketCount > 0 ? `Tickets (${openTicketCount})` : `Tickets (${supportTickets.length})` },
            ] as Array<{ key: SupportTabKey; label: string }>
          ).map((item) => {
            const active = tab === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => {
                  triggerSelectionHaptic();
                  setTab(item.key);
                  if (item.key === 'tickets') refreshSupportTickets();
                }}
                style={styles.tabBtn}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                  {item.label}
                </Text>
                {active ? <View style={styles.tabRule} /> : null}
              </Pressable>
            );
          })}
        </View>

        {tab === 'assist' ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollBody}
            showsVerticalScrollIndicator={false}
          >
            {/* Collapsible Live Telemetry Summary Card (zero horizontal overflow on 360px) */}
            <View style={styles.diagCard}>
              <View style={styles.diagHeader}>
                <Pressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    setDiagExpanded((v) => !v);
                  }}
                  style={styles.diagSummaryPress}
                  accessibilityRole="button"
                  accessibilityLabel="Toggle live system diagnostics details"
                >
                  <LiveStatusDot
                    active={!diagError && !checkingDiag}
                    color={
                      diagError
                        ? Colors.accentAmber
                        : checkingDiag
                          ? Colors.textSecondary
                          : Colors.accentGreen
                    }
                    size={6.5}
                  />
                  <Text style={styles.diagHeading} numberOfLines={1}>
                    {checkingDiag
                      ? 'Status: Checking...'
                      : diagError
                        ? 'Status: Offline'
                        : `Operational · ${latencyMs ? `${latencyMs}ms` : 'Online'}`}
                  </Text>
                </Pressable>

                <View style={styles.diagRightActions}>
                  <Pressable
                    onPress={runDiagnostics}
                    disabled={checkingDiag}
                    style={styles.retestPill}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel="Re-test studio server connectivity"
                  >
                    <Text style={styles.retestText}>
                      {checkingDiag ? 'Testing' : 'Re-test'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      triggerSelectionHaptic();
                      setDiagExpanded((v) => !v);
                    }}
                    hitSlop={6}
                    style={styles.diagChevronBtn}
                    accessibilityRole="button"
                    accessibilityLabel={diagExpanded ? 'Hide diagnostic details' : 'Show diagnostic details'}
                  >
                    <Feather
                      name={diagExpanded ? 'chevron-up' : 'chevron-down'}
                      size={16}
                      color={Colors.textSecondary}
                    />
                  </Pressable>
                </View>
              </View>

              {diagExpanded ? (
                <>
                  <HairlineDivider />
                  <View style={styles.diagGrid}>
                    <View style={styles.diagCell}>
                      <Text style={styles.diagKey}>API Server</Text>
                      <Text style={styles.diagVal} numberOfLines={1}>
                        {diagError ? 'Unreachable' : latencyMs ? `Online · ${latencyMs}ms` : 'Online'}
                      </Text>
                    </View>
                    <View style={styles.diagCell}>
                      <Text style={styles.diagKey}>Live Socket</Text>
                      <Text style={styles.diagVal} numberOfLines={1}>
                        {wsStatus === 'connected' ? 'Real-Time Active' : wsStatus}
                      </Text>
                    </View>
                    <View style={styles.diagCell}>
                      <Text style={styles.diagKey}>YouTube Feed</Text>
                      <Text style={styles.diagVal} numberOfLines={1}>
                        {diagnostics
                          ? `${diagnostics.youtubeCounts.videos}V · ${diagnostics.youtubeCounts.shorts}S Ready`
                          : 'Cached'}
                      </Text>
                    </View>
                    <View style={styles.diagCell}>
                      <Text style={styles.diagKey}>Room &amp; Build</Text>
                      <Text style={styles.diagVal} numberOfLines={1}>
                        @{chatId} · v{APP_VERSION}
                      </Text>
                    </View>
                  </View>
                </>
              ) : null}
            </View>

            {/* Guided Topic Grid */}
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
                    <Feather name={topic.icon} size={17} color={Colors.brandRed} />
                    <Text style={styles.topicTitle}>{topic.title}</Text>
                    <Text style={styles.topicDesc}>{topic.desc}</Text>
                  </TactilePressable>
                ))}
              </View>
            </View>

            {/* Shortcut Row for Room Sync */}
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setSupportOpen(false);
                setWebSyncOpen(true);
              }}
              style={styles.utilityShortcut}
            >
              <Feather name="sliders" size={16} color={Colors.brandRed} />
              <Text style={styles.utilityShortcutText}>Switch Server Mode or Sync Web Room ID</Text>
              <Feather name="chevron-right" size={16} color={Colors.textMuted} />
            </Pressable>

            {/* Quick Answers Accordion */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionHeading}>Quick Solutions</Text>
              <View style={styles.faqCard}>
                {QUICK_GUIDES.map((faq, idx) => {
                  const open = expandedFaqIdx === idx;
                  return (
                    <View key={faq.q}>
                      {idx > 0 ? <HairlineDivider /> : null}
                      <Pressable
                        onPress={() => {
                          triggerSelectionHaptic();
                          setExpandedFaqIdx(open ? null : idx);
                        }}
                        style={styles.faqRow}
                      >
                        <Text style={styles.faqQuestion}>{faq.q}</Text>
                        <Feather
                          name={open ? 'chevron-up' : 'chevron-down'}
                          size={15}
                          color={Colors.textMuted}
                        />
                      </Pressable>
                      {open ? <Text style={styles.faqAnswer}>{faq.a}</Text> : null}
                    </View>
                  );
                })}
              </View>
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
                <Text style={styles.confirmTitle}>Request Logged with Studio Concierge</Text>
                <Text style={styles.confirmDesc}>
                  {submittedTicket.escalateToChat
                    ? 'Attached live room diagnostics and forwarded a summary to your Producer Desk chat.'
                    : 'Saved to your ticket tracker. Our team replies within 2 hours.'}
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
                      setActiveTab('chat', { nested: true });
                    }}
                    style={styles.confirmSecondaryBtn}
                  >
                    <Text style={styles.confirmSecondaryText}>Open Producer Desk</Text>
                  </TactilePressable>
                </View>
              </View>
            ) : (
              <>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Topic Category</Text>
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
                          onPress={() => {
                            triggerSelectionHaptic();
                            setCategory(cat);
                          }}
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
                  <Text style={styles.fieldLabel}>Priority Level</Text>
                  <View style={styles.priorityRow}>
                    {(
                      [
                        { key: 'standard', title: 'Standard', sub: '< 2 hr SLA' },
                        { key: 'urgent', title: 'Urgent Release', sub: 'Fast escalation' },
                      ] as Array<{ key: SupportPriority; title: string; sub: string }>
                    ).map((item) => {
                      const active = priority === item.key;
                      return (
                        <Pressable
                          key={item.key}
                          onPress={() => {
                            triggerSelectionHaptic();
                            setPriority(item.key);
                          }}
                          style={[styles.priorityCard, active && styles.priorityCardActive]}
                        >
                          <Text style={[styles.priorityTitle, active && { color: Colors.textPrimary }]}>
                            {item.title}
                          </Text>
                          <Text style={styles.prioritySub}>{item.sub}</Text>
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
                    placeholder="e.g. WAV upload stuck or mix feedback needed"
                    placeholderTextColor={Colors.textMuted}
                    maxLength={140}
                    style={styles.lineInput}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Details</Text>
                  <TextInput
                    value={description}
                    onChangeText={setDescription}
                    placeholder="Tell us what happened, track name, or what you expect..."
                    placeholderTextColor={Colors.textMuted}
                    multiline
                    maxLength={2000}
                    style={[styles.lineInput, styles.multilineInput]}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Contact (Optional Email or WhatsApp)</Text>
                  <TextInput
                    value={contact}
                    onChangeText={setContact}
                    placeholder="artist@email.com or +91 ..."
                    placeholderTextColor={Colors.textMuted}
                    maxLength={120}
                    style={styles.lineInput}
                  />
                </View>

                <View style={styles.toggleRow}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.toggleTitle}>Forward to Live Producer Chat</Text>
                    <Text style={styles.toggleSub}>
                      Attaches @{chatId} · v{APP_VERSION} · {Platform.OS} diagnostics
                    </Text>
                  </View>
                  <Switch
                    value={escalateToChat}
                    onValueChange={(v) => {
                      triggerSelectionHaptic();
                      setEscalateToChat(v);
                    }}
                    trackColor={{ false: Colors.surfaceHighest, true: Colors.accentGreenSoft }}
                    thumbColor={escalateToChat ? Colors.accentGreen : Colors.textMuted}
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
                    <ActivityIndicator size="small" color={Colors.textInverse} />
                  ) : (
                    <>
                      <Feather name="send" size={15} color={Colors.textInverse} />
                      <Text style={styles.submitTicketText}>Submit Priority Request</Text>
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
                <Feather name="inbox" size={26} color={Colors.textMuted} />
                <Text style={styles.emptyTitle}>No support requests yet</Text>
                <Text style={styles.emptySub}>
                  Any tickets or diagnostics you submit appear here with real-time producer updates.
                </Text>
                <TactilePressable onPress={() => setTab('new')} style={styles.emptyBtn}>
                  <Text style={styles.emptyBtnText}>Create a Ticket</Text>
                </TactilePressable>
              </View>
            ) : (
              supportTickets.map((ticket, idx) => {
                const resolved = ticket.status === 'resolved';
                const expanded = expandedTicketId ? expandedTicketId === ticket.id : idx === 0;
                return (
                  <View key={ticket.id} style={styles.ticketCard}>
                    <Pressable
                      onPress={() => {
                        triggerSelectionHaptic();
                        setExpandedTicketId(expanded ? '__none__' : ticket.id);
                      }}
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
                          styles.statusBadge,
                          resolved ? styles.statusResolved : styles.statusOpen,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusBadgeText,
                            { color: resolved ? Colors.textSecondary : Colors.accentGreen },
                          ]}
                        >
                          {resolved ? 'Resolved' : ticket.status === 'in_progress' ? 'Reviewing' : 'Open'}
                        </Text>
                      </View>
                    </Pressable>

                    {expanded ? (
                      <View style={styles.ticketExpanded}>
                        <HairlineDivider />
                        <Text style={styles.ticketDesc}>{ticket.description}</Text>
                        <Text style={styles.ticketTimestamp}>
                          Logged at {formatTimeShort(ticket.createdAt)} · Room @{ticket.chatId}
                        </Text>

                        <View style={styles.ticketActions}>
                          <Pressable
                            onPress={() => handleToggleResolve(ticket)}
                            style={styles.ticketMiniBtn}
                            accessibilityRole="button"
                            accessibilityLabel={resolved ? `Reopen ${ticket.ticketCode}` : `Resolve ${ticket.ticketCode}`}
                          >
                            <Feather
                              name={resolved ? 'rotate-ccw' : 'check-circle'}
                              size={13}
                              color={Colors.textPrimary}
                            />
                            <Text style={styles.ticketMiniText}>
                              {resolved ? 'Reopen' : 'Mark Resolved'}
                            </Text>
                          </Pressable>

                          <Pressable
                            onPress={() => {
                              setSupportOpen(false);
                              setActiveTab('chat', { nested: true });
                            }}
                            style={styles.ticketMiniBtn}
                            accessibilityRole="button"
                            accessibilityLabel={`Open chat for ${ticket.ticketCode}`}
                          >
                            <Feather name="message-circle" size={13} color={Colors.brandRed} />
                            <Text style={[styles.ticketMiniText, { color: Colors.textPrimary }]}>
                              Open Chat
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

        {/* Sticky Bottom Concierge Bar on Overview Tab */}
        {tab === 'assist' ? (
          <View style={styles.bottomDock}>
            <TactilePressable
              onPress={() => {
                triggerSelectionHaptic();
                setSubmittedTicket(null);
                setTab('new');
              }}
              style={styles.bottomPrimaryCta}
              accessibilityRole="button"
              accessibilityLabel="Raise a Support Ticket"
            >
              <Feather name="plus-circle" size={15} color={Colors.textInverse} />
              <Text style={styles.bottomPrimaryText}>New Support Ticket</Text>
            </TactilePressable>

            <TactilePressable
              onPress={() => {
                triggerSelectionHaptic();
                setSupportOpen(false);
                setActiveTab('chat', { nested: true });
              }}
              style={styles.bottomSecondaryCta}
              accessibilityRole="button"
              accessibilityLabel="Message Producer Desk"
            >
              <Feather name="message-circle" size={15} color={Colors.textPrimary} />
              <Text style={styles.bottomSecondaryText}>Desk Chat</Text>
            </TactilePressable>
          </View>
        ) : null}
      </ModalSafeContainer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: Colors.background,
  },
  flex: {
    flex: 1,
  },
  header: {
    height: 58,
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  headerGlyph: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16.5,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
  },
  liveSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveSubText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  closeBtn: {
    width: 36,
    height: 36,
    alignItems: 'flex-end',
    justifyContent: 'center',
    ...WebInputReset,
  },
  tabStrip: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
    gap: 24,
  },
  tabBtn: {
    paddingVertical: 12,
    position: 'relative',
  },
  tabLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13.5,
    color: Colors.textMuted,
  },
  tabLabelActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textPrimary,
  },
  tabRule: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    borderRadius: 1,
    backgroundColor: Colors.brandRed,
  },
  scrollBody: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 44,
  },
  diagCard: {
    borderRadius: Radii.lg,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    gap: 11,
  },
  diagHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  diagSummaryPress: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  diagHeading: {
    flex: 1,
    minWidth: 0,
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    lineHeight: 17,
    color: Colors.textPrimary,
  },
  diagRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 6,
  },
  retestPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    backgroundColor: Colors.brandRedSoft,
    borderWidth: HairlineWidth,
    borderColor: Colors.brandRedBorder,
  },
  retestText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 14,
    color: Colors.textPrimary,
  },
  diagChevronBtn: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diagGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  diagCell: {
    width: '47%',
    minWidth: 0,
    gap: 2,
  },
  diagKey: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11,
    color: Colors.textMuted,
  },
  diagVal: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionHeading: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  topicGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  topicCardOuter: {
    width: '48.2%',
  },
  topicCard: {
    width: '100%',
    borderRadius: Radii.md,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    backgroundColor: Colors.surface,
    padding: 13,
    gap: 5,
  },
  topicTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textPrimary,
    marginTop: 2,
  },
  topicDesc: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    lineHeight: 15.5,
    color: Colors.textSecondary,
  },
  utilityShortcut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: Radii.md,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    backgroundColor: Colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  utilityShortcutText: {
    flex: 1,
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  faqCard: {
    borderRadius: Radii.lg,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.lg,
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
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textPrimary,
  },
  faqAnswer: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    lineHeight: 18,
    color: Colors.textSecondary,
    paddingBottom: 14,
  },
  bottomDock: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: Spacing.lg,
    paddingTop: 12,
    paddingBottom: 8,
    borderTopWidth: HairlineWidth,
    borderTopColor: Colors.hairline,
    backgroundColor: Colors.background,
  },
  bottomPrimaryCta: {
    flex: 1.45,
    height: 44,
    borderRadius: Radii.md,
    backgroundColor: Colors.accentWhite,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  bottomPrimaryText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.textInverse,
  },
  bottomSecondaryCta: {
    flex: 1,
    height: 44,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  bottomSecondaryText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  fieldGroup: {
    gap: 7,
  },
  fieldLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  chipStrip: {
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 13,
    paddingVertical: 7.5,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  catChipActive: {
    backgroundColor: Colors.accentWhite,
    borderColor: Colors.accentWhite,
  },
  catChipText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  catChipTextActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textInverse,
  },
  priorityRow: {
    flexDirection: 'row',
    gap: 10,
  },
  priorityCard: {
    flex: 1,
    borderRadius: Radii.md,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    backgroundColor: Colors.surface,
    padding: 12,
    gap: 2,
  },
  priorityCardActive: {
    borderColor: Colors.accentWhite,
    backgroundColor: Colors.surfaceElevated,
  },
  priorityTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  prioritySub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11,
    color: Colors.textMuted,
  },
  lineInput: {
    minHeight: 42,
    borderBottomWidth: 1,
    borderBottomColor: Colors.hairlineStrong,
    paddingHorizontal: 0,
    paddingVertical: 8,
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14,
    ...WebInputReset,
  },
  multilineInput: {
    minHeight: 86,
    textAlignVertical: 'top',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: Radii.md,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    backgroundColor: Colors.surface,
    padding: 13,
  },
  toggleTitle: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  toggleSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  submitTicketBtn: {
    height: 46,
    borderRadius: Radii.md,
    backgroundColor: Colors.accentWhite,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  submitTicketText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textInverse,
  },
  confirmCard: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: Colors.hairlineStrong,
    backgroundColor: Colors.surface,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: 10,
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
    letterSpacing: 0.6,
  },
  confirmTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 17,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  confirmDesc: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 8,
  },
  confirmPrimaryBtn: {
    flex: 1,
    height: 42,
    borderRadius: Radii.md,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmPrimaryText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textInverse,
  },
  confirmSecondaryBtn: {
    flex: 1,
    height: 42,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmSecondaryText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  emptyTickets: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  emptySub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
    textAlign: 'center',
    maxWidth: 280,
  },
  emptyBtn: {
    marginTop: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    backgroundColor: Colors.accentWhite,
  },
  emptyBtnText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textInverse,
  },
  ticketCard: {
    borderRadius: Radii.lg,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    backgroundColor: Colors.surface,
    padding: Spacing.lg,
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
    gap: 5,
  },
  ticketCode: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11.5,
    color: Colors.textPrimary,
  },
  ticketCat: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  urgentTag: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.accentAmber,
  },
  ticketSubject: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    borderWidth: HairlineWidth,
  },
  statusOpen: {
    backgroundColor: Colors.accentGreenSoft,
    borderColor: 'rgba(52, 211, 153, 0.28)',
  },
  statusResolved: {
    backgroundColor: Colors.surfaceElevated,
    borderColor: Colors.hairline,
  },
  statusBadgeText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11,
  },
  ticketExpanded: {
    gap: 10,
  },
  ticketDesc: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
  },
  ticketTimestamp: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11,
    color: Colors.textMuted,
  },
  ticketActions: {
    flexDirection: 'row',
    gap: 10,
  },
  ticketMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.sm,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  ticketMiniText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textPrimary,
  },
});
