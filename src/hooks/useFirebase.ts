import { useState, useEffect } from 'react';
import { Reciter, Surah, Favorite, Playlist } from '../types';

// This is a placeholder hook that will be replaced with real Firebase logic
// once the user accepts the terms.
export function useFirebase() {
  const [user, setUser] = useState<{ uid: string; email: string } | null>(null);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [isReady, setIsReady] = useState(false);

  // Mock login for now
  const login = () => {
    setUser({ uid: 'mock-user', email: 'user@example.com' });
  };

  const logout = () => {
    setUser(null);
  };

  const toggleFavorite = async (surahId: number, reciterId: number) => {
    if (!user) return;
    setFavorites(prev => {
      const exists = prev.find(f => f.surahId === surahId && f.reciterId === reciterId);
      if (exists) {
        return prev.filter(f => f.id !== exists.id);
      }
      return [...prev, { id: Math.random().toString(), userId: user.uid, surahId, reciterId }];
    });
  };

  const createPlaylist = async (name: string, surahIds: number[], reciterId: number) => {
    if (!user) return;
    const newPlaylist: Playlist = {
      id: Math.random().toString(),
      name,
      userId: user.uid,
      surahIds,
      reciterId,
      createdAt: Date.now()
    };
    setPlaylists(prev => [...prev, newPlaylist]);
  };

  const deletePlaylist = async (id: string) => {
    setPlaylists(prev => prev.filter(p => p.id !== id));
  };

  const updatePlaylist = async (id: string, name: string, surahIds: number[]) => {
    setPlaylists(prev => prev.map(p => p.id === id ? { ...p, name, surahIds } : p));
  };

  return {
    user,
    favorites,
    playlists,
    isReady,
    login,
    logout,
    toggleFavorite,
    createPlaylist,
    deletePlaylist,
    updatePlaylist
  };
}
