import type { ImageSourcePropType } from 'react-native';
import type { StemMeta, StoryHighlight, StudioTrack } from '../types/raoprime';

export const BrandAssets: {
  logo: ImageSourcePropType;
  studioHero: ImageSourcePropType;
  covers: Record<string, ImageSourcePropType>;
} = {
  logo: require('../../assets/rp-logo.jpg'),
  studioHero: require('../../assets/studio-hero.jpg'),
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
  'Punjabi',
  'Haryanvi / Folk',
  'Hip-Hop / Rap',
  'Sufi Classical',
  'Lofi Chill',
  'Other',
] as const;

export const DEMO_GENRE_OPTIONS: Array<{
  label: (typeof DEMO_GENRES)[number];
  icon: 'musical-notes-outline' | 'mic-outline' | 'sparkles-outline' | 'flame-outline' | 'headset-outline' | 'layers-outline';
}> = [
  { label: 'Indie Acoustic', icon: 'musical-notes-outline' },
  { label: 'Punjabi', icon: 'flame-outline' },
  { label: 'Haryanvi / Folk', icon: 'flame-outline' },
  { label: 'Hip-Hop / Rap', icon: 'mic-outline' },
  { label: 'Sufi Classical', icon: 'sparkles-outline' },
  { label: 'Lofi Chill', icon: 'headset-outline' },
  { label: 'Other', icon: 'layers-outline' },
];

export const CURATED_SHORTS_FALLBACK = [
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

export const MAX_DEMO_UPLOAD_MB = 50;
export const MAX_DEMO_UPLOAD_BYTES = MAX_DEMO_UPLOAD_MB * 1024 * 1024;
export const APP_VERSION = '3.1.1';
export const APP_VERSION_CODE = 10;
