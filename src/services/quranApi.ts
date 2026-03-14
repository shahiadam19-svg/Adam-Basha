import { Reciter, Surah } from '../types';

const BASE_URL = 'https://mp3quran.net/api/v3';

export const quranApi = {
  async getReciters(language = 'eng'): Promise<Reciter[]> {
    const response = await fetch(`${BASE_URL}/reciters?language=${language}`);
    if (!response.ok) throw new Error('Failed to fetch reciters');
    const data = await response.json();
    return data.reciters;
  },

  async getSurahs(language = 'eng'): Promise<Surah[]> {
    const response = await fetch(`${BASE_URL}/suwar?language=${language}`);
    if (!response.ok) throw new Error('Failed to fetch surahs');
    const data = await response.json();
    return data.suwar;
  },

  getAudioUrl(server: string, surahId: number): string {
    const paddedId = surahId.toString().padStart(3, '0');
    return `${server}${paddedId}.mp3`;
  }
};
