import { useState, useEffect } from 'react';
import { OfflineSurah } from '../types';

const CACHE_NAME = 'quran-mp3-offline-v1';
const METADATA_KEY = 'quran-mp3-offline-metadata';

export function useOffline() {
  const [offlineSurahs, setOfflineSurahs] = useState<OfflineSurah[]>([]);
  const [downloadingIds, setDownloadingIds] = useState<string[]>([]);

  useEffect(() => {
    const stored = localStorage.getItem(METADATA_KEY);
    if (stored) {
      setOfflineSurahs(JSON.parse(stored));
    }
  }, []);

  const saveMetadata = (data: OfflineSurah[]) => {
    localStorage.setItem(METADATA_KEY, JSON.stringify(data));
    setOfflineSurahs(data);
  };

  const downloadSurah = async (surahId: number, reciterId: number, surahName: string, reciterName: string, url: string) => {
    const id = `${reciterId}-${surahId}`;
    if (downloadingIds.includes(id)) return;

    setDownloadingIds(prev => [...prev, id]);

    try {
      const cache = await caches.open(CACHE_NAME);
      const response = await fetch(url);
      if (!response.ok) throw new Error('Download failed');
      
      await cache.put(url, response);

      const newItem: OfflineSurah = {
        surahId,
        reciterId,
        surahName,
        reciterName,
        url,
        timestamp: Date.now()
      };

      const updated = [...offlineSurahs, newItem];
      saveMetadata(updated);
    } catch (error) {
      console.error('Error downloading surah:', error);
    } finally {
      setDownloadingIds(prev => prev.filter(d => d !== id));
    }
  };

  const deleteOfflineSurah = async (surahId: number, reciterId: number) => {
    const item = offlineSurahs.find(s => s.surahId === surahId && s.reciterId === reciterId);
    if (!item) return;

    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.delete(item.url);
      
      const updated = offlineSurahs.filter(s => !(s.surahId === surahId && s.reciterId === reciterId));
      saveMetadata(updated);
    } catch (error) {
      console.error('Error deleting offline surah:', error);
    }
  };

  const isDownloaded = (surahId: number, reciterId: number) => {
    return offlineSurahs.some(s => s.surahId === surahId && s.reciterId === reciterId);
  };

  const isDownloading = (surahId: number, reciterId: number) => {
    return downloadingIds.includes(`${reciterId}-${surahId}`);
  };

  return {
    offlineSurahs,
    downloadSurah,
    deleteOfflineSurah,
    isDownloaded,
    isDownloading
  };
}
