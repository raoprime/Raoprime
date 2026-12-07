/// <reference types="jest" />
import {
  appendUniqueMessage,
  extractStandaloneEmojis,
  formatCompactViews,
  formatDemoStatusLabel,
  formatDurationSeconds,
  formatHighlightedPlays,
  formatHighlightedViews,
  getAvatarInitial,
  getDisplayName,
  getMusicCatalogFromFeed,
  isShortVideoItem,
  mergeChatMessages,
  mergePlaylistCollections,
  normalizeUsername,
  parseDeepLinkTarget,
  parseRoomCodeInput,
  resolveChatAttachment,
  searchMediaCatalog,
  splitYoutubeFeed,
} from './message-helpers';
import type { ChatMessage, StudioTrack, UserProfile, YouTubeFeedResponse } from '../types/raoprime';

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

  test('separates portrait Shorts from landscape Studio Videos without duplication', () => {
    const feed: YouTubeFeedResponse = {
      success: true,
      channel: {
        handle: '@raoprime',
        name: 'Raoprime',
        url: 'https://www.youtube.com/@raoprime',
        subscribers: '5.96K+',
        videoCount: '632+',
      },
      featured: [
        { id: 'vid1', title: 'Amit Saini Live Session', tag: 'STUDIO LIVE', thumbnail: 'https://i.ytimg.com/vi/vid1/hqdefault.jpg' },
      ],
      latest: [
        { id: 'vid1', title: 'Amit Saini Live Session', thumbnail: 'https://i.ytimg.com/vi/vid1/hqdefault.jpg' },
        { id: 'sh1', title: 'Raja Gujjar Moment #Shorts', thumbnail: 'https://i.ytimg.com/vi/sh1/oar1.jpg' },
        { id: 'sh2', title: 'ANGAD 2 Promo', isShort: true, thumbnail: 'https://i.ytimg.com/vi/sh2/oar1.jpg' },
      ],
    };

    expect(isShortVideoItem(feed.latest[1])).toBe(true);
    expect(isShortVideoItem(feed.featured[0])).toBe(false);

    const { videos, shorts } = splitYoutubeFeed(feed);
    expect(videos.map((v) => v.id)).toEqual(['vid1']);
    expect(shorts.map((s) => s.id)).toEqual(['sh1', 'sh2']);
  });

  test('searches videos, shorts, and studio stems accurately and maps demo status labels', () => {
    const tracks: StudioTrack[] = [
      {
        slug: 'midnight-ragas',
        title: 'Midnight Ragas',
        artist: 'Raoprime Collective',
        genre: 'Indie Sitar Fusion',
        durationSec: 20,
        ambientHex: '#2C1B12',
        ytUrl: 'https://www.youtube.com/@raoprime',
        thumbPath: '/assets/cover-acoustic.jpg',
      },
    ];
    const hits = searchMediaCatalog(
      'ragas',
      [{ id: 'v1', title: 'Studio Session', thumbnail: 'https://i.ytimg.com/vi/v1/hqdefault.jpg' }],
      [{ id: 's1', title: 'Short Clip', isShort: true, thumbnail: 'https://i.ytimg.com/vi/s1/oar1.jpg' }],
      tracks,
    );
    expect(hits.tracks).toHaveLength(1);
    expect(hits.videos).toHaveLength(0);
    expect(formatDemoStatusLabel('shortlisted')).toBe('Shortlisted');
    expect(formatDemoStatusLabel('reviewed')).toBe('Reviewed');
    expect(formatDemoStatusLabel('pending')).toBe('In A&R Review');
  });

  test('resolves both nested msg.file payloads and legacy top-level attachment fields', () => {
    const nestedAudio: ChatMessage = {
      id: 'm_aud',
      sender: 'Raoprime',
      type: 'file',
      text: '',
      timestamp: '2026-12-06T10:00:00Z',
      file: {
        originalName: 'vocal_stem_v2.wav',
        storedName: 'stem_123.wav',
        formattedSize: '4.2 MB',
        fileType: 'audio/wav',
        downloadUrl: '/api/download/stem_123.wav',
      },
    };
    const rAudio = resolveChatAttachment(nestedAudio);
    expect(rAudio.isAttachment).toBe(true);
    expect(rAudio.kind).toBe('audio');
    expect(rAudio.name).toBe('vocal_stem_v2.wav');
    expect(rAudio.downloadUrl).toBe('/api/download/stem_123.wav');

    const legacyImg: ChatMessage = {
      id: 'm_img',
      sender: 'Client',
      type: 'file',
      timestamp: '2026-12-06T10:01:00Z',
      fileName: 'cover_art.png',
      storedName: 'img_999.png',
      fileType: 'image/png',
    };
    const rImg = resolveChatAttachment(legacyImg);
    expect(rImg.isAttachment).toBe(true);
    expect(rImg.kind).toBe('image');
    expect(rImg.downloadUrl).toBe('/api/download/img_999.png');
  });

  test('extracts 1-3 standalone emojis for jumbo 3D sticker mode while preserving text messages', () => {
    expect(extractStandaloneEmojis('🔥')).toEqual(['🔥']);
    expect(extractStandaloneEmojis('❤️ 🎵')).toEqual(['❤️', '🎵']);
    expect(extractStandaloneEmojis('Fire mix 🔥')).toBeNull();
    expect(extractStandaloneEmojis('🔥🔥🔥🔥')).toBeNull();
    expect(extractStandaloneEmojis('')).toBeNull();
  });

  test('highlights views >= 1000 and hides low view counts while sorting popular videos first', () => {
    expect(formatHighlightedViews(4100)).toBe('4.1K views');
    expect(formatHighlightedViews(1000)).toBe('1K views');
    expect(formatHighlightedViews(435)).toBeNull();
    expect(formatHighlightedViews(13)).toBeNull();
    expect(formatHighlightedViews(2500, false)).toBeNull();

    const ordered = splitYoutubeFeed({
      success: true,
      channel: {
        handle: '@raoprime',
        name: 'Raoprime',
        url: 'https://www.youtube.com/@raoprime',
        subscribers: '5.97K+',
        videoCount: '633+',
      },
      featured: [],
      videos: [
        { id: 'low1', title: 'Brand New Clip', views: 13, thumbnail: 't' },
        { id: 'hit2', title: 'Hit Two', views: 2800, thumbnail: 't' },
        { id: 'hit1', title: 'Hit One', views: 4100, thumbnail: 't' },
      ],
      shorts: [
        { id: 'sh_low', title: 'Fresh Soundcheck', views: 533, showViews: false, isShort: true, thumbnail: 't' },
        { id: 'sh_hit2', title: 'Short Hit Two', views: 1300000, showViews: true, isShort: true, thumbnail: 't' },
        { id: 'sh_hit1', title: 'Short Hit One', views: 3000000, showViews: true, isShort: true, thumbnail: 't' },
      ],
      latest: [],
    });
    expect(ordered.videos.map((v) => v.id)).toEqual(['hit1', 'hit2', 'low1']);
    expect(ordered.videosMostViewed.map((v) => v.id)).toEqual(['hit1', 'hit2']);
    expect(ordered.videosLatest.map((v) => v.id)).toEqual(['low1']);
    expect(ordered.shorts.map((s) => s.id)).toEqual(['sh_hit1', 'sh_hit2', 'sh_low']);
    expect(ordered.shortsMostViewed.map((s) => s.id)).toEqual(['sh_hit1', 'sh_hit2']);
    expect(ordered.shortsLatest.map((s) => s.id)).toEqual(['sh_low']);
    expect(normalizeUsername(' @Arjun_Beats ')).toBe('arjun_beats');
    expect(formatHighlightedPlays(4800000, true)).toBe('4.8M plays');
    expect(formatHighlightedPlays(450)).toBeNull();
    const ytm = getMusicCatalogFromFeed({
      success: true,
      channel: { handle: '@raoprime', name: 'Raoprime', url: '', subscribers: '', videoCount: '' },
      featured: [],
      latest: [],
      musicSongs: [
        { id: '3XoWYQwEy7w', title: 'Rohtak 4', artist: 'Amit Saini Rohtakiya', plays: 4800000, showPlays: true, thumbnail: 't', ytMusicUrl: 'u' },
      ],
    });
    expect(ytm.musicSongs.map((m) => m.id)).toEqual(['3XoWYQwEy7w']);
  });

  test('parses deep link URLs for tracks, videos, shorts, and chat rooms reliably', () => {
    expect(parseDeepLinkTarget('raoprime://track/3XoWYQwEy7w')).toEqual({
      tab: 'music',
      trackId: '3XoWYQwEy7w',
    });
    expect(parseDeepLinkTarget('raoprime://video/abc12345')).toEqual({
      videoId: 'abc12345',
    });
    expect(parseDeepLinkTarget('raoprime://short/xyz98765')).toEqual({
      shortId: 'xyz98765',
    });
    expect(parseDeepLinkTarget('https://raoprime.onrender.com/?chat=arjun_beats&tab=chat')).toEqual({
      chatId: 'arjun_beats',
      tab: 'chat',
    });
    expect(parseDeepLinkTarget('')).toEqual({});
  });

  test('merges local and cloud playlist collections without duplicating playlists or songs', () => {
    const local = [
      {
        id: 'pl_1',
        name: 'Night Drive',
        songs: [{ id: 's1' }, { id: 's2' }],
        createdAt: '2026-12-06T10:00:00Z',
        updatedAt: '2026-12-07T10:00:00Z',
      },
    ];
    const remote = [
      {
        id: 'pl_1',
        name: 'Night Drive Updated',
        songs: [{ id: 's2' }, { id: 's3' }],
        createdAt: '2026-12-06T10:00:00Z',
        updatedAt: '2026-12-07T12:00:00Z',
      },
      {
        id: 'pl_2',
        name: 'Studio Cuts',
        songs: [{ id: 's4' }],
        createdAt: '2026-12-06T08:00:00Z',
        updatedAt: '2026-12-06T08:00:00Z',
      },
    ];
    const merged = mergePlaylistCollections(local, remote);
    expect(merged).toHaveLength(2);
    const p1 = merged.find((p) => p.id === 'pl_1')!;
    expect(p1.name).toBe('Night Drive Updated');
    expect(p1.songs.map((s) => s.id)).toEqual(['s2', 's3', 's1']);
  });
});
