export interface Reciter {
  id: number;
  name: string;
  letter: string;
  moshaf: Moshaf[];
}

export interface Moshaf {
  id: number;
  name: string;
  server: string;
  surah_total: number;
  moshaf_type: number;
  surah_list: string;
}

export interface Surah {
  id: number;
  name: string;
  start_page: number;
  end_page: number;
  makkia: number;
  type: number;
}

export interface Playlist {
  id: string;
  name: string;
  userId: string;
  surahIds: number[]; // Array of surah IDs
  reciterId: number; // Playlists are usually tied to a reciter or we store reciter per item
  createdAt: number;
}

export interface Favorite {
  id: string;
  userId: string;
  surahId: number;
  reciterId: number;
}

export interface OfflineSurah {
  surahId: number;
  reciterId: number;
  surahName: string;
  reciterName: string;
  url: string;
  timestamp: number;
}
