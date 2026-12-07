import type { ImageSourcePropType } from 'react-native';
import type { StemMeta, StoryHighlight, StudioTrack, YouTubeMusicSong, YouTubeVideoItem } from '../types/raoprime';

export const BrandAssets: {
  logo: ImageSourcePropType;
  studioHero: ImageSourcePropType;
  chatWallpaper: ImageSourcePropType;
  covers: Record<string, ImageSourcePropType>;
} = {
  logo: require('../../assets/rp-logo.jpg'),
  studioHero: require('../../assets/studio-hero.jpg'),
  chatWallpaper: require('../../assets/chat-wallpaper.png'),
  covers: {
    'midnight-ragas': require('../../assets/cover-acoustic.jpg'),
    'dil-se-awaz': require('../../assets/cover-vocal.jpg'),
    'underground-frequency': require('../../assets/cover-underground.jpg'),
    'lofi-chai': require('../../assets/cover-lofi.jpg'),
  },
};

export const RAOPRIME_TRACKS: StudioTrack[] = [
  {
    slug: 'midnight-ragas',
    title: 'Midnight Ragas',
    artist: 'Raoprime Collective ft. Underground Strings',
    genre: 'Indie Sitar Fusion',
    durationSec: 20,
    ambientHex: '#2C1B12',
    ytUrl: 'https://www.youtube.com/@raoprime',
    thumbPath: '/assets/cover-acoustic.jpg',
  },
  {
    slug: 'dil-se-awaz',
    title: 'Dil Se Awaz',
    artist: 'Raw Studio Sessions',
    genre: 'Acoustic Soul',
    durationSec: 20,
    ambientHex: '#182433',
    ytUrl: 'https://www.youtube.com/@raoprime',
    thumbPath: '/assets/cover-vocal.jpg',
  },
  {
    slug: 'underground-frequency',
    title: 'Underground Frequency',
    artist: 'Hip-Hop & Spoken Word Movement',
    genre: 'Spoken Poetry',
    durationSec: 20,
    ambientHex: '#251D2B',
    ytUrl: 'https://www.youtube.com/@raoprime',
    thumbPath: '/assets/cover-underground.jpg',
  },
  {
    slug: 'lofi-chai',
    title: 'Lofi Chai Beats',
    artist: 'Open Stem Library',
    genre: 'Royalty-Free Lofi',
    durationSec: 20,
    ambientHex: '#1F261E',
    ytUrl: 'https://www.youtube.com/@raoprime',
    thumbPath: '/assets/cover-lofi.jpg',
  },
];

export const STEMS_META: StemMeta[] = [
  { key: 'melody', label: 'Lead melody', defaultVolume: 0.85 },
  { key: 'chords', label: 'Acoustic chords', defaultVolume: 0.75 },
  { key: 'bass', label: 'Bass & drums', defaultVolume: 0.90 },
  { key: 'foley', label: 'Room vinyl foley', defaultVolume: 0.60 },
];

export const STUDIO_HIGHLIGHTS: StoryHighlight[] = [
  {
    id: 'raoprime-charter',
    label: 'Raoprime',
    title: 'Zero Label Cut Charter',
    subtitle: '100% master ownership and free mixing desk for independent voices.',
    thumbPath: '/assets/rp-logo.jpg',
    ringColor: '#3EA6FF',
    badgeText: '100% Creator Rights',
  },
  {
    id: 'stems-vault',
    label: 'Stems Vault',
    title: 'Lossless 4-Stem WAV Exchange',
    subtitle: 'Share multitracks, clean vocal stems, or zip folders directly in Producer Chat.',
    thumbPath: '/assets/cover-underground.jpg',
    ringColor: '#2BA640',
    badgeText: '24-Bit WAV',
  },
  {
    id: 'voice-notes',
    label: 'Voice Notes',
    title: 'Direct Studio Voice Memos',
    subtitle: 'Hum a chorus or share rough mic ideas straight to @raoprime producers.',
    thumbPath: '/assets/cover-acoustic.jpg',
    ringColor: '#F59E0B',
    badgeText: 'Instant Sync',
  },
  {
    id: 'studio-a',
    label: 'Dil Bada',
    title: 'Studio A · Mastering Suite',
    subtitle: 'Response under 48 hours for demos, acoustic recordings, and festival cuts.',
    thumbPath: '/assets/studio-hero.jpg',
    ringColor: '#FF0033',
    badgeText: 'Active Desk',
  },
];

export const ARTIST_ROLES = [
  'Indie Vocalist',
  'Music Producer',
  'Songwriter / Lyricist',
  'Instrumentalist',
  'Sound Engineer',
  'Fan / Listener',
] as const;

export const DEMO_GENRES = [
  'Indie Acoustic',
  'Hip-Hop / Rap',
  'Sufi Classical',
  'Haryanvi / Folk',
  'Lofi Chill',
  'Other',
] as const;

export const DEMO_GENRE_OPTIONS: Array<{
  label: (typeof DEMO_GENRES)[number];
  icon: 'musical-notes-outline' | 'mic-outline' | 'sparkles-outline' | 'flame-outline' | 'headset-outline' | 'layers-outline';
}> = [
  { label: 'Indie Acoustic', icon: 'musical-notes-outline' },
  { label: 'Hip-Hop / Rap', icon: 'mic-outline' },
  { label: 'Sufi Classical', icon: 'sparkles-outline' },
  { label: 'Haryanvi / Folk', icon: 'flame-outline' },
  { label: 'Lofi Chill', icon: 'headset-outline' },
  { label: 'Other', icon: 'layers-outline' },
];

export const CURATED_YT_MUSIC_FALLBACK: YouTubeMusicSong[] = [
  {
    id: '3XoWYQwEy7w',
    title: 'Rohtak 4',
    artist: 'Amit Saini Rohtakiya, Dj Sky & Kanhoriaalashayar',
    duration: '2:48',
    plays: 4800000,
    showPlays: true,
    playsLabel: '4.8M plays',
    releaseType: 'Single • 2026',
    thumbnail: 'https://i.ytimg.com/vi/3XoWYQwEy7w/hqdefault.jpg',
    ytMusicUrl: 'https://music.youtube.com/watch?v=3XoWYQwEy7w',
  },
  {
    id: 'L6rE9fgHzkU',
    title: 'Dudh Ke Dhoye',
    artist: 'Amit Saini Rohtakiya',
    duration: '2:50',
    plays: 37000000,
    showPlays: true,
    playsLabel: '37M plays',
    rank: 1,
    isMostPlayed: true,
    releaseType: 'Single • 2026',
    thumbnail: 'https://i.ytimg.com/vi/L6rE9fgHzkU/hqdefault.jpg',
    ytMusicUrl: 'https://music.youtube.com/watch?v=L6rE9fgHzkU',
  },
  {
    id: 'yRW1TIpEk5w',
    title: 'Beleda Ke Nishan',
    artist: 'Amit Saini Rohtakiya',
    duration: '3:20',
    plays: 29000000,
    showPlays: true,
    playsLabel: '29M plays',
    releaseType: 'Single • 2026',
    thumbnail: 'https://i.ytimg.com/vi/yRW1TIpEk5w/hqdefault.jpg',
    ytMusicUrl: 'https://music.youtube.com/watch?v=yRW1TIpEk5w',
  },
  {
    id: 'rSsUdbtsoLw',
    title: 'Khappar Bharni',
    artist: 'Amit Saini Rohtakiya & Kanhoriaalashayar',
    duration: '3:14',
    plays: 6200000,
    showPlays: true,
    playsLabel: '6.2M plays',
    releaseType: 'Single • 2026',
    thumbnail: 'https://i.ytimg.com/vi/rSsUdbtsoLw/hqdefault.jpg',
    ytMusicUrl: 'https://music.youtube.com/watch?v=rSsUdbtsoLw',
  },
  {
    id: 'xG0du8EyrGY',
    title: 'Khokhe',
    artist: 'Amit Saini Rohtakiya',
    duration: '2:48',
    plays: 11000000,
    showPlays: true,
    playsLabel: '11M plays',
    releaseType: 'Single • 2026',
    thumbnail: 'https://i.ytimg.com/vi/xG0du8EyrGY/hqdefault.jpg',
    ytMusicUrl: 'https://music.youtube.com/watch?v=xG0du8EyrGY',
  },
  {
    id: 'AGO9SIYQ2Eg',
    title: 'On Road (From "Movie Angad")',
    artist: 'Amit Saini Rohtakiya',
    duration: '3:08',
    plays: 7800000,
    showPlays: true,
    playsLabel: '7.8M plays',
    releaseType: 'Single • 2026',
    thumbnail: 'https://i.ytimg.com/vi/AGO9SIYQ2Eg/hqdefault.jpg',
    ytMusicUrl: 'https://music.youtube.com/watch?v=AGO9SIYQ2Eg',
  },
  {
    id: 'ANM5XHC1Fdw',
    title: 'Meri Gail-Lofi Version',
    artist: 'Amit Saini Rohtakiya',
    duration: '2:58',
    plays: 2500000,
    showPlays: true,
    playsLabel: '2.5M plays',
    releaseType: 'Single • 2026',
    thumbnail: 'https://i.ytimg.com/vi/ANM5XHC1Fdw/hqdefault.jpg',
    ytMusicUrl: 'https://music.youtube.com/watch?v=ANM5XHC1Fdw',
  },
  {
    id: 'bOcupIcckbs',
    title: 'Bhai Sahab',
    artist: 'Amit Saini Rohtakiya',
    duration: '1:52',
    plays: 641000,
    showPlays: true,
    playsLabel: '641K plays',
    releaseType: 'Single • 2026',
    thumbnail: 'https://i.ytimg.com/vi/bOcupIcckbs/hqdefault.jpg',
    ytMusicUrl: 'https://music.youtube.com/watch?v=bOcupIcckbs',
  },
];

export const CURATED_SHORTS_FALLBACK: YouTubeVideoItem[] = [
  {
    id: 'FSpNsvLyInQ',
    title: 'ANGAD 2 Pan India Film | Amit Saini Rohtakiya',
    tag: 'SHORTS',
    duration: 'Short',
    views: 22,
    isShort: true,
    thumbnail: 'https://i.ytimg.com/vi/FSpNsvLyInQ/oar1.jpg',
  },
  {
    id: 'mrwHyQo9D08',
    title: 'ANGAD 2: THE KHAGAD | Amit Saini Rohtakiya',
    tag: 'SHORTS',
    duration: 'Short',
    views: 14,
    isShort: true,
    thumbnail: 'https://i.ytimg.com/vi/mrwHyQo9D08/oar1.jpg',
  },
  {
    id: 'TYPrn2GZXto',
    title: 'Raja Gujjar Studio Clip',
    tag: 'SHORTS',
    duration: 'Short',
    views: 1100,
    isShort: true,
    thumbnail: 'https://i.ytimg.com/vi/TYPrn2GZXto/oar1.jpg',
  },
  {
    id: 'YGtzhlbuAK0',
    title: 'Africa Tak Pahuncha Haryanvi Song DON',
    tag: 'SHORTS',
    duration: 'Short',
    views: 686,
    isShort: true,
    thumbnail: 'https://i.ytimg.com/vi/YGtzhlbuAK0/oar1.jpg',
  },
];

export function getStemAudioUrl(baseUrl: string, slug: string, stem: StemMeta['key']): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return `${cleanBase}/assets/audio/${slug}_${stem}.wav`;
}

export const APP_VERSION = '5.8.0';
export const APP_VERSION_CODE = 28;
