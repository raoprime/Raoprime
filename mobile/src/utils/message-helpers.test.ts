/// <reference types="jest" />
import {
  appendUniqueMessage,
  formatCompactViews,
  formatDurationSeconds,
  getAvatarInitial,
  getDisplayName,
  mergeChatMessages,
  parseRoomCodeInput,
} from './message-helpers';
import type { ChatMessage, UserProfile } from '../types/raoprime';

describe('Raoprime Ecosystem Mobile Helpers', () => {
  test('extracts normalized room ID from Raoprime Web chat links and handles', () => {
    expect(parseRoomCodeInput('https://raoprime.onrender.com/chat?chat=client_abc12')).toBe(
      'client_abc12',
    );
    expect(parseRoomCodeInput('raoprime://chat?room=Affaque_Ahmed')).toBe('affaque_ahmed');
    expect(parseRoomCodeInput('@Client_99XZ')).toBe('client_99xz');
    expect(parseRoomCodeInput('   ')).toBeNull();
    expect(parseRoomCodeInput('x')).toBeNull();
  });

  test('merges and deduplicates optimistic and server messages cleanly in chronological order', () => {
    const optimistic: ChatMessage = {
      id: 'msg_100',
      sender: 'Client',
      type: 'text',
      text: 'Hello desk',
      status: 'sending',
      timestamp: '2026-12-02T10:00:00.000Z',
      pendingLocal: true,
    };
    const serverConfirmed: ChatMessage = {
      ...optimistic,
      status: 'delivered',
      pendingLocal: false,
    };
    const producerReply: ChatMessage = {
      id: 'msg_101',
      sender: 'Raoprime',
      type: 'text',
      text: 'Send your vocal stems over.',
      status: 'sent',
      timestamp: '2026-12-02T10:01:00.000Z',
    };

    const merged = mergeChatMessages([optimistic], [producerReply, serverConfirmed]);
    expect(merged).toHaveLength(2);
    expect(merged[0].id).toBe('msg_100');
    expect(merged[0].pendingLocal).toBe(false);
    expect(merged[0].status).toBe('delivered');
    expect(merged[1].id).toBe('msg_101');
  });

  test('appendUniqueMessage updates existing ID rather than duplicating', () => {
    const base: ChatMessage[] = [
      {
        id: 'm1',
        sender: 'Client',
        type: 'text',
        text: 'One',
        timestamp: '2026-12-02T10:00:00.000Z',
        status: 'sending',
        pendingLocal: true,
      },
    ];
    const updated = appendUniqueMessage(base, {
      id: 'm1',
      sender: 'Client',
      type: 'text',
      text: 'One',
      timestamp: '2026-12-02T10:00:00.000Z',
      status: 'seen',
    });
    expect(updated).toHaveLength(1);
    expect(updated[0].status).toBe('seen');
    expect(updated[0].pendingLocal).toBe(false);
  });

  test('formats durations and view counts consistently', () => {
    expect(formatDurationSeconds(0)).toBe('0:00');
    expect(formatDurationSeconds(20)).toBe('0:20');
    expect(formatDurationSeconds(75)).toBe('1:15');
    expect(formatCompactViews(6420)).toBe('6.4K views');
    expect(formatCompactViews(1500000)).toBe('1.5M views');
    expect(formatCompactViews(0)).toBe('Live Stream');
  });

  test('resolves artist profile display fallback cleanly', () => {
    const p: UserProfile = {
      chatId: 'client_z12',
      verified: false,
      status: 'guest',
      provider: 'direct',
      photoUrl: null,
      email: null,
      name: '   ',
      phoneNumber: null,
      role: null,
      bio: null,
    };
    expect(getDisplayName(p)).toBe('Guest Artist');
    expect(getAvatarInitial(p)).toBe('C');
    expect(getDisplayName({ ...p, name: 'Meera' })).toBe('Meera');
    expect(getAvatarInitial({ ...p, name: 'Meera' })).toBe('M');
  });
});
