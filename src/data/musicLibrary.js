/**
 * Kho Nhạc Tuyển Chọn Phong Cách Facebook / Instagram Story
 * Chứa các bài hát THẬT, phát trực tiếp từ máy chủ web
 */

import { TET_MELODY_TRACKS } from '../utils/tetMelodySynth';

export const CURATED_MUSIC_LIBRARY = [
  {
    id: "real-song-1",
    title: "Dôi Lời",
    artist: "Hoàng Dũng",
    genre: "Acoustic 🎸",
    cover: "https://images.unsplash.com/photo-1518895949257-7621c3c786d7?q=80&w=400&auto=format&fit=crop",
    url: "/music/doi-loi.mp3",
    duration: "4:08",
    trending: true,
  },
  {
    id: "real-song-2",
    title: "Đừng Làm Trái Tim Anh Đau",
    artist: "Sơn Tùng M-TP / Obito",
    genre: "Trending TikTok 🔥",
    cover: "https://images.unsplash.com/photo-1518199266791-5375a83190b7?q=80&w=400&auto=format&fit=crop",
    url: "/music/dung-lam-trai-tim-anh-dau.mp3",
    duration: "3:45",
    trending: true,
  },
  {
    id: "real-song-3",
    title: "Dancing In The Dark",
    artist: "SOOBIN",
    genre: "Chill & Lo-fi ☕",
    cover: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?q=80&w=400&auto=format&fit=crop",
    url: "/music/dancing-in-the-dark.mp3",
    duration: "3:52",
    trending: true,
  },
  {
    id: "real-song-4",
    title: "Một Ngày Nào Đó",
    artist: "Hoàng Dũng ft. Đen Vâu",
    genre: "Lãng mạn 💕",
    cover: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?q=80&w=400&auto=format&fit=crop",
    url: "/music/mot-ngay-nao-do.mp3",
    duration: "4:20",
    trending: true,
  },
  {
    id: "real-song-5",
    title: "Lý Giải",
    artist: "Hoàng Dũng",
    genre: "Acoustic 🎸",
    cover: "https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?q=80&w=400&auto=format&fit=crop",
    url: "/music/ly-giai.mp3",
    duration: "3:58",
    trending: true,
  },
  ...TET_MELODY_TRACKS,
];
