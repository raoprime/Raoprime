/**
 * Generates lush, musical 4-stem WAV tracks (melody, chords, bass, foley)
 * for each Raoprime Soundstage track using Karplus-Strong plucked strings,
 * warm Rhodes/pad chords, analog bass+percussion, and vinyl atmosphere.
 */
const fs = require('fs');
const path = require('path');

const SAMPLE_RATE = 16000;
const DURATION_SEC = 20; // 20s seamless studio loop cuts (~640KB per stem)
const NUM_SAMPLES = SAMPLE_RATE * DURATION_SEC;
const OUT_DIR = path.join(__dirname, '..', 'public', 'assets', 'audio');

if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

function writeWav(filePath, floatSamples) {
  const buffer = Buffer.alloc(44 + floatSamples.length * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + floatSamples.length * 2, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // Mono
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(floatSamples.length * 2, 40);

  for (let i = 0; i < floatSamples.length; i++) {
    const s = Math.max(-0.98, Math.min(0.98, floatSamples[i]));
    buffer.writeInt16LE(s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7FFF), 44 + i * 2);
  }
  fs.writeFileSync(filePath, buffer);
}

// Karplus-Strong realistic acoustic / sitar string synthesis
function addPluck(out, startSec, freq, amp, durSec, brightness = 0.5) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durSec * SAMPLE_RATE);
  const N = Math.max(4, Math.round(SAMPLE_RATE / freq));
  const ring = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    ring[i] = (Math.random() * 2 - 1) * (0.4 + 0.6 * brightness);
  }
  // Light pre-smoothing for warm nylon/acoustic body
  for (let pass = 0; pass < (brightness < 0.4 ? 3 : 1); pass++) {
    for (let i = 0; i < N; i++) {
      ring[i] = 0.5 * ring[i] + 0.5 * ring[(i + 1) % N];
    }
  }
  let ptr = 0;
  const decay = 0.996;
  for (let i = 0; i < len && startIdx + i < out.length; i++) {
    const cur = ring[ptr];
    const next = ring[(ptr + 1) % N];
    ring[ptr] = decay * (brightness * 0.5 * (cur + next) + (1 - brightness) * cur);
    const fadeOut = i > len - 600 ? (len - i) / 600 : 1;
    out[startIdx + i] += cur * amp * fadeOut;
    ptr = (ptr + 1) % N;
  }
}

// Warm Rhodes / Pad Chord Tone
function addChordVoice(out, startSec, freqs, amp, durSec) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durSec * SAMPLE_RATE);
  const attack = Math.min(len * 0.12, SAMPLE_RATE * 0.18);
  const release = Math.min(len * 0.35, SAMPLE_RATE * 0.55);

  for (let i = 0; i < len && startIdx + i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    let env = 1;
    if (i < attack) env = i / attack;
    else if (i > len - release) env = (len - i) / release;

    let sum = 0;
    for (const f of freqs) {
      sum += Math.sin(2 * Math.PI * f * t) * 0.7 + Math.sin(4 * Math.PI * f * t) * 0.16;
    }
    out[startIdx + i] += (sum / freqs.length) * amp * env;
  }
}

// Warm Sub Bass + Soft Lofi Kick/Snare/Hi-Hat
function addBass(out, startSec, freq, amp, durSec) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durSec * SAMPLE_RATE);
  for (let i = 0; i < len && startIdx + i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, i / 160) * Math.exp(-t * 1.4);
    out[startIdx + i] += (Math.sin(2 * Math.PI * freq * t) * 0.85 + Math.sin(4 * Math.PI * freq * t) * 0.15) * amp * env;
  }
}

function addKick(out, startSec, amp = 0.55) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(0.28 * SAMPLE_RATE);
  let phase = 0;
  for (let i = 0; i < len && startIdx + i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const f = 135 * Math.exp(-t * 24) + 46;
    phase += (2 * Math.PI * f) / SAMPLE_RATE;
    out[startIdx + i] += Math.sin(phase) * amp * Math.exp(-t * 11);
  }
}

function addSnareHat(out, startSec, isSnare, amp = 0.22) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const dur = isSnare ? 0.14 : 0.05;
  const len = Math.floor(dur * SAMPLE_RATE);
  let lp = 0;
  for (let i = 0; i < len && startIdx + i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const n = Math.random() * 2 - 1;
    lp = isSnare ? lp * 0.45 + n * 0.55 : n - lp * 0.6;
    const tone = isSnare ? Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t * 25) * 0.4 : 0;
    out[startIdx + i] += (lp * Math.exp(-t * (isSnare ? 18 : 55)) + tone) * amp;
  }
}

// Simple algorithmic reverb tail for spatial studio feel
function applyWarmRoom(samples, mix = 0.22) {
  const d1 = Math.floor(0.037 * SAMPLE_RATE);
  const d2 = Math.floor(0.071 * SAMPLE_RATE);
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const r1 = i >= d1 ? samples[i - d1] * 0.45 : 0;
    const r2 = i >= d2 ? samples[i - d2] * 0.3 : 0;
    out[i] = samples[i] * (1 - mix) + (r1 + r2) * mix;
  }
  return out;
}

const TRACKS = [
  {
    slug: 'midnight-ragas',
    bpm: 84,
    brightness: 0.72, // Sitar/plucky sparkle
    chords: [
      [220.0, 261.6, 329.6, 392.0], // Am7
      [196.0, 246.9, 293.7, 349.2], // G6
      [174.6, 220.0, 261.6, 329.6], // Fmaj7
      [164.8, 196.0, 246.9, 293.7]  // Em7
    ],
    melodyNotes: [440, 523.2, 587.3, 659.2, 587.3, 493.9, 440, 392, 440, 523.2, 659.2, 784, 659.2, 587.3, 523.2, 440],
    bassRoots: [110, 98, 87.3, 82.4]
  },
  {
    slug: 'dil-se-awaz',
    bpm: 76,
    brightness: 0.36, // Warm acoustic guitar
    chords: [
      [196.0, 246.9, 293.7, 370.0], // Gmaj7
      [164.8, 196.0, 246.9, 293.7], // Em7
      [261.6, 329.6, 392.0, 493.9], // Cmaj7
      [293.7, 370.0, 440.0, 523.2]  // D7
    ],
    melodyNotes: [392, 493.9, 587.3, 740, 659.2, 587.3, 493.9, 440, 523.2, 493.9, 440, 392, 440, 493.9, 587.3, 440],
    bassRoots: [98, 82.4, 130.8, 146.8]
  },
  {
    slug: 'underground-frequency',
    bpm: 92,
    brightness: 0.48, // Boom-bap soul keys + spoken vibe
    chords: [
      [174.6, 207.6, 261.6, 311.1], // Fm7
      [155.6, 196.0, 233.1, 293.7], // Eb7
      [138.6, 174.6, 207.6, 261.6], // Dbmaj7
      [130.8, 155.6, 196.0, 233.1]  // Cm7
    ],
    melodyNotes: [349.2, 415.3, 466.2, 523.2, 466.2, 415.3, 392.0, 349.2, 311.1, 349.2, 415.3, 523.2, 466.2, 392.0, 349.2, 311.1],
    bassRoots: [87.3, 77.8, 69.3, 65.4]
  },
  {
    slug: 'lofi-chai',
    bpm: 72,
    brightness: 0.28, // Ultra-warm sleepy lofi felt
    chords: [
      [261.6, 329.6, 392.0, 493.9], // Cmaj7
      [220.0, 261.6, 329.6, 392.0], // Am7
      [174.6, 220.0, 261.6, 329.6], // Fmaj7
      [196.0, 246.9, 293.7, 349.2]  // G7
    ],
    melodyNotes: [523.2, 659.2, 587.3, 523.2, 440, 392, 440, 523.2, 659.2, 784, 659.2, 587.3, 523.2, 493.9, 440, 392],
    bassRoots: [130.8, 110, 87.3, 98]
  }
];

for (const track of TRACKS) {
  const melody = new Float32Array(NUM_SAMPLES);
  const chords = new Float32Array(NUM_SAMPLES);
  const bass = new Float32Array(NUM_SAMPLES);
  const foley = new Float32Array(NUM_SAMPLES);

  const beatSec = 60 / track.bpm;
  const barSec = beatSec * 4;
  const numBars = Math.floor(DURATION_SEC / barSec);

  for (let bar = 0; bar < numBars + 1; bar++) {
    const barStart = bar * barSec;
    if (barStart >= DURATION_SEC) break;

    const chord = track.chords[bar % track.chords.length];
    const bassFreq = track.bassRoots[bar % track.bassRoots.length];

    // Chords stem: warm pad + strummed acoustic chord arpeggio
    addChordVoice(chords, barStart, chord, 0.28, Math.min(barSec, DURATION_SEC - barStart));
    chord.forEach((f, idx) => {
      addPluck(chords, barStart + idx * 0.08, f, 0.22, Math.min(2.2, DURATION_SEC - barStart), track.brightness * 0.7);
      if (barStart + beatSec * 2 + idx * 0.06 < DURATION_SEC) {
        addPluck(chords, barStart + beatSec * 2 + idx * 0.06, f, 0.16, 1.5, track.brightness * 0.6);
      }
    });

    // Melody stem: 4 plucked expressive notes per bar
    for (let step = 0; step < 4; step++) {
      const tPos = barStart + step * beatSec + (step % 2 === 1 ? 0.04 : 0);
      if (tPos < DURATION_SEC - 0.1) {
        const note = track.melodyNotes[(bar * 4 + step) % track.melodyNotes.length];
        addPluck(melody, tPos, note, 0.42, Math.min(1.6, DURATION_SEC - tPos), track.brightness);
      }
    }

    // Bass & Drum beat stem
    addBass(bass, barStart, bassFreq, 0.45, Math.min(beatSec * 1.8, DURATION_SEC - barStart));
    if (barStart + beatSec * 2.5 < DURATION_SEC) {
      addBass(bass, barStart + beatSec * 2.5, bassFreq * 1.5, 0.34, Math.min(beatSec * 1.2, DURATION_SEC - (barStart + beatSec * 2.5)));
    }
    for (let b = 0; b < 4; b++) {
      const pos = barStart + b * beatSec;
      if (pos >= DURATION_SEC) break;
      if (b === 0 || b === 2) addKick(bass, pos, 0.52);
      if (b === 1 || b === 3) addSnareHat(bass, pos, true, 0.22);
      addSnareHat(bass, pos, false, 0.08);
      if (pos + beatSec * 0.5 < DURATION_SEC) addSnareHat(bass, pos + beatSec * 0.5, false, 0.06);
    }
  }

  // Vinyl Foley & Cozy Analog Room Noise
  let pink = 0;
  for (let i = 0; i < NUM_SAMPLES; i++) {
    const white = Math.random() * 2 - 1;
    pink = 0.94 * pink + 0.06 * white;
    const pop = Math.random() < 0.00045 ? (Math.random() * 2 - 1) * 0.28 : 0;
    foley[i] = pink * 0.075 + pop;
  }

  writeWav(path.join(OUT_DIR, `${track.slug}_melody.wav`), applyWarmRoom(melody, 0.28));
  writeWav(path.join(OUT_DIR, `${track.slug}_chords.wav`), applyWarmRoom(chords, 0.32));
  writeWav(path.join(OUT_DIR, `${track.slug}_bass.wav`), bass);
  writeWav(path.join(OUT_DIR, `${track.slug}_foley.wav`), foley);
  console.log(`🎵 Generated 4 studio stems for ${track.slug}`);
}

console.log('✅ All 16 studio audio stems written to public/assets/audio/');
