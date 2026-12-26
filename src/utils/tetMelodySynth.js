/**
 * Tuyển tập Nhạc Tết hòa tấu Web Audio (chạy mượt 100% cả khi offline)
 * + Hàm tải nhạc Tết V-Pop trực tuyến từ iTunes Search API.
 */

const NOTE_FREQ = {
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, B5: 987.77,
  C6: 1046.5,
};

const SONG_SCORES = {
  'synth://tet/ngay-tet-que-em': {
    tempo: 122,
    instrument: 'bell',
    notes: [
      ['G4', 0.5, 'C3'], ['G4', 0.5], ['A4', 0.5], ['C5', 1], ['A4', 0.5], ['G4', 1],
      ['E4', 0.5, 'G3'], ['G4', 0.5], ['A4', 0.5], ['G4', 1], ['E4', 0.5], ['D4', 1],
      ['C4', 0.5, 'F3'], ['D4', 0.5], ['E4', 0.5], ['G4', 1], ['E4', 0.5], ['D4', 1],
      ['E4', 0.5, 'C3'], ['G4', 0.5], ['D4', 0.5], ['C4', 1.5], ['_', 0.5],
      ['C5', 0.5, 'C3'], ['C5', 0.5], ['D5', 0.5], ['E5', 1], ['D5', 0.5], ['C5', 1],
      ['A4', 0.5, 'F3'], ['C5', 0.5], ['D5', 0.5], ['C5', 1], ['A4', 0.5], ['G4', 1],
      ['E4', 0.5, 'G3'], ['G4', 0.5], ['A4', 0.5], ['C5', 0.5], ['D5', 0.5], ['E5', 1],
      ['D5', 0.5, 'C3'], ['C5', 0.5], ['A4', 0.5], ['G4', 1], ['C5', 1.5], ['_', 0.5],
    ],
  },
  'synth://tet/mua-xuan-oi': {
    tempo: 118,
    instrument: 'pluck',
    notes: [
      ['E4', 0.5, 'C3'], ['G4', 0.5], ['C5', 1], ['E5', 0.5], ['D5', 0.5], ['C5', 1],
      ['A4', 0.5, 'F3'], ['C5', 0.5], ['D5', 1], ['C5', 0.5], ['A4', 0.5], ['G4', 1],
      ['E4', 0.5, 'C3'], ['G4', 0.5], ['A4', 0.5], ['G4', 0.5], ['E4', 1], ['D4', 1],
      ['C4', 0.5, 'G3'], ['D4', 0.5], ['E4', 0.5], ['G4', 0.5], ['C5', 1.5], ['_', 0.5],
      ['G4', 0.5, 'C3'], ['A4', 0.5], ['C5', 0.5], ['D5', 0.5], ['E5', 1], ['G5', 1],
      ['E5', 0.5, 'A3'], ['D5', 0.5], ['C5', 1], ['A4', 0.5], ['G4', 1.5],
      ['F4', 0.5, 'F3'], ['A4', 0.5], ['C5', 0.5], ['D5', 0.5], ['E5', 1], ['D5', 0.5], ['C5', 0.5],
      ['D5', 0.5, 'G3'], ['E5', 0.5], ['C5', 2],
    ],
  },
  'synth://tet/doan-xuan-ca': {
    tempo: 128,
    instrument: 'pluck',
    notes: [
      ['G4', 0.5, 'G3'], ['E4', 0.5], ['G4', 0.5], ['A4', 0.5], ['C5', 1], ['C5', 1],
      ['D5', 0.5, 'F3'], ['C5', 0.5], ['A4', 0.5], ['G4', 0.5], ['E4', 1], ['G4', 1],
      ['A4', 0.5, 'D3'], ['C5', 0.5], ['D5', 0.5], ['E5', 0.5], ['D5', 1], ['C5', 1],
      ['A4', 0.5, 'G3'], ['G4', 0.5], ['E4', 0.5], ['D4', 0.5], ['C4', 1.5], ['_', 0.5],
      ['E5', 0.5, 'C3'], ['E5', 0.5], ['G5', 1], ['E5', 0.5], ['D5', 0.5], ['C5', 1],
      ['D5', 0.5, 'G3'], ['D5', 0.5], ['E5', 1], ['D5', 0.5], ['C5', 0.5], ['A4', 1],
      ['G4', 0.5, 'F3'], ['A4', 0.5], ['C5', 0.5], ['D5', 0.5], ['E5', 1], ['D5', 1],
      ['C5', 1, 'C3'], ['G4', 0.5], ['C5', 1.5],
    ],
  },
  'synth://tet/chuc-mung-nam-moi': {
    tempo: 102,
    instrument: 'piano',
    notes: [
      ['C5', 1, 'C3'], ['E5', 0.5], ['G5', 1], ['E5', 0.5], ['D5', 1.5], ['_', 0.5],
      ['B4', 1, 'G3'], ['D5', 0.5], ['F5', 1], ['D5', 0.5], ['C5', 1.5], ['_', 0.5],
      ['A4', 1, 'F3'], ['C5', 0.5], ['E5', 1], ['D5', 0.5], ['C5', 1], ['A4', 1],
      ['G4', 1.5, 'G3'], ['A4', 0.5], ['G4', 1], ['E4', 1], ['_', 0.5],
      ['C5', 0.5, 'C3'], ['D5', 0.5], ['E5', 1], ['G5', 1], ['E5', 1], ['C5', 1],
      ['D5', 0.5, 'F3'], ['E5', 0.5], ['D5', 1], ['C5', 1], ['A4', 1], ['G4', 1],
      ['C5', 1, 'C3'], ['D5', 0.5], ['E5', 0.5], ['G5', 1.5], ['E5', 0.5], ['C5', 2],
    ],
  },
  'synth://tet/tet-binh-an': {
    tempo: 96,
    instrument: 'bell',
    notes: [
      ['E5', 1, 'C3'], ['D5', 0.5], ['C5', 0.5], ['A4', 1], ['C5', 1],
      ['G4', 1.5, 'G3'], ['A4', 0.5], ['G4', 1], ['E4', 1],
      ['D4', 0.5, 'F3'], ['E4', 0.5], ['G4', 1], ['A4', 1], ['C5', 1],
      ['D5', 1.5, 'G3'], ['E5', 0.5], ['D5', 2],
      ['G5', 1, 'C3'], ['E5', 0.5], ['D5', 0.5], ['C5', 1], ['A4', 1],
      ['C5', 1, 'F3'], ['D5', 0.5], ['C5', 0.5], ['A4', 1], ['G4', 1],
      ['E4', 0.5, 'G3'], ['G4', 0.5], ['A4', 1], ['D5', 1], ['C5', 2],
    ],
  },
  'synth://tet/don-xuan-sum-vay': {
    tempo: 132,
    instrument: 'pluck',
    notes: [
      ['G4', 0.5, 'C3'], ['A4', 0.5], ['C5', 0.5], ['D5', 0.5], ['E5', 1], ['G5', 1],
      ['E5', 0.5, 'G3'], ['D5', 0.5], ['C5', 1], ['A4', 0.5], ['G4', 1.5],
      ['C5', 0.5, 'F3'], ['D5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 1], ['A4', 1],
      ['G4', 0.5, 'G3'], ['E4', 0.5], ['G4', 1], ['C5', 1.5], ['_', 0.5],
      ['G5', 0.5, 'C3'], ['E5', 0.5], ['D5', 0.5], ['C5', 0.5], ['D5', 1], ['E5', 1],
      ['A4', 0.5, 'F3'], ['C5', 0.5], ['D5', 1], ['E5', 0.5], ['G5', 1.5],
      ['E5', 0.5, 'C3'], ['D5', 0.5], ['C5', 0.5], ['A4', 0.5], ['G4', 1], ['C5', 2],
    ],
  },
};

export const TET_MELODY_TRACKS = [
  {
    id: 'tet-synth-1',
    title: 'Ngày Tết Quê Em (Xuân Hòa Tấu)',
    artist: 'Nhạc Tết Truyền Thống 🧧',
    genre: 'Nhạc Tết 🧧',
    cover: 'https://images.unsplash.com/photo-1548625361-58a9b86aa83b?q=80&w=400&auto=format&fit=crop',
    url: 'synth://tet/ngay-tet-que-em',
    duration: '0:24',
  },
  {
    id: 'tet-synth-2',
    title: 'Mùa Xuân Ơi (Đàn Tranh Xuân)',
    artist: 'Giai Điệu Giao Thừa 🌸',
    genre: 'Nhạc Tết 🧧',
    cover: 'https://images.unsplash.com/photo-1518199266791-5375a83190b7?q=80&w=400&auto=format&fit=crop',
    url: 'synth://tet/mua-xuan-oi',
    duration: '0:26',
  },
  {
    id: 'tet-synth-3',
    title: 'Đoản Xuân Ca (Nhịp Phách Tết)',
    artist: 'Rộn Ràng Đón Lộc 🏮',
    genre: 'Nhạc Tết 🧧',
    cover: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?q=80&w=400&auto=format&fit=crop',
    url: 'synth://tet/doan-xuan-ca',
    duration: '0:25',
  },
  {
    id: 'tet-synth-4',
    title: 'Chúc Mừng Năm Mới (Piano Xuân)',
    artist: 'Êm Dịu Đêm Giao Thừa ✨',
    genre: 'Nhạc Tết 🧧',
    cover: 'https://images.unsplash.com/photo-1467810563316-b5476525c0f9?q=80&w=400&auto=format&fit=crop',
    url: 'synth://tet/chuc-mung-nam-moi',
    duration: '0:28',
  },
  {
    id: 'tet-synth-5',
    title: 'Tết Bình An (Chuông Ngọc Xuân)',
    artist: 'An Khang Thịnh Vượng 🎍',
    genre: 'Nhạc Tết 🧧',
    cover: 'https://images.unsplash.com/photo-1522748906645-95d8adfd52c7?q=80&w=400&auto=format&fit=crop',
    url: 'synth://tet/tet-binh-an',
    duration: '0:27',
  },
  {
    id: 'tet-synth-6',
    title: 'Long Phụng Sum Vầy (Hòa Tấu)',
    artist: 'Tân Niên Hạnh Phúc 🎆',
    genre: 'Nhạc Tết 🧧',
    cover: 'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?q=80&w=400&auto=format&fit=crop',
    url: 'synth://tet/don-xuan-sum-vay',
    duration: '0:24',
  },
];

let synthCtx = null;
let synthMasterGain = null;
let synthTimerIds = [];
let activeSessionId = 0;

function ensureSynthContext(muted) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!synthCtx) {
    synthCtx = new AudioCtx();
    synthMasterGain = synthCtx.createGain();
    synthMasterGain.connect(synthCtx.destination);
  }
  if (synthCtx.state === 'suspended') {
    synthCtx.resume().catch(() => {});
  }
  if (synthMasterGain) {
    synthMasterGain.gain.setValueAtTime(muted ? 0 : 0.75, synthCtx.currentTime);
  }
  return synthCtx;
}

function triggerNote(ctx, freq, startTime, durationSec, instrument, isBass = false) {
  if (!synthMasterGain || !freq) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(isBass ? 420 : instrument === 'pluck' ? 2400 : 1900, startTime);

  osc.type = isBass ? 'sine' : instrument === 'pluck' ? 'triangle' : 'sine';
  osc.frequency.setValueAtTime(freq, startTime);

  const peak = isBass ? 0.14 : instrument === 'bell' ? 0.16 : 0.18;
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peak, startTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0008, startTime + Math.max(0.18, durationSec * 0.95));

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(synthMasterGain);

  osc.start(startTime);
  osc.stop(startTime + durationSec + 0.05);
}

export function stopTetSynthTrack() {
  activeSessionId++;
  synthTimerIds.forEach((id) => clearTimeout(id));
  synthTimerIds = [];
}

export function setTetSynthMuted(muted) {
  if (synthMasterGain && synthCtx) {
    synthMasterGain.gain.setValueAtTime(muted ? 0 : 0.75, synthCtx.currentTime);
  }
}

export function playTetSynthTrack(url, { muted = false, onEnded } = {}) {
  stopTetSynthTrack();
  const score = SONG_SCORES[url];
  if (!score) return false;

  try {
    const ctx = ensureSynthContext(muted);
    if (!ctx) return false;

    const mySession = activeSessionId;
    const beatSec = 60 / score.tempo;
    let cursor = ctx.currentTime + 0.06;

    score.notes.forEach(([note, beats, bass]) => {
      const dur = beats * beatSec;
      if (note !== '_' && NOTE_FREQ[note]) {
        triggerNote(ctx, NOTE_FREQ[note], cursor, dur * 1.15, score.instrument, false);
      }
      if (bass && NOTE_FREQ[bass]) {
        triggerNote(ctx, NOTE_FREQ[bass], cursor, dur * 1.8, score.instrument, true);
      }
      cursor += dur;
    });

    const totalMs = Math.max(1000, (cursor - ctx.currentTime) * 1000);
    const endId = setTimeout(() => {
      if (activeSessionId === mySession && typeof onEnded === 'function') {
        onEnded();
      }
    }, totalMs);
    synthTimerIds.push(endId);
    return true;
  } catch {
    return false;
  }
}

const TET_SEARCH_TERMS = [
  'Ngày Tết Quê Em',
  'Tết Đong Đầy',
  'Chuyện Cũ Bỏ Qua',
  'Đi Để Trở Về',
  'Mùa Xuân Ơi',
  'Tết Bình An',
  'Ngày Xuân Long Phụng Sum Vầy',
  'Đoản Xuân Ca',
];

/**
 * Tải thêm các bài nhạc Tết thật (có lời) qua Apple iTunes Search API khi có mạng.
 */
export async function fetchRealTetTracksOnline() {
  const results = [];
  const seenIds = new Set();

  await Promise.all(
    TET_SEARCH_TERMS.map(async (term) => {
      try {
        const res = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=2`
        );
        if (!res.ok) return;
        const data = await res.json();
        const item = (data.results || []).find((r) => Boolean(r.previewUrl));
        if (!item) return;
        const trackId = `tet_apple_${item.trackId}`;
        if (seenIds.has(trackId)) return;
        seenIds.add(trackId);
        results.push({
          id: trackId,
          title: item.trackName,
          artist: `${item.artistName} 🧧`,
          genre: 'Nhạc Tết V-Pop 🧧',
          cover: item.artworkUrl100 ? item.artworkUrl100.replace('100x100bb', '400x400bb') : '',
          url: item.previewUrl,
          duration: '0:30',
          isTetStream: true,
        });
      } catch {
        // Bỏ qua nếu offline
      }
    })
  );

  return results;
}
