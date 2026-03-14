import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, Pause, SkipBack, SkipForward, Search, Heart, 
  ListMusic, User as UserIcon, LogIn, LogOut, 
  ChevronRight, Volume2, Music, Home, Library,
  Plus, Trash2, Edit2, X, Download, CloudOff, CheckCircle, Loader2
} from 'lucide-react';
import { quranApi } from './services/quranApi';
import { Reciter, Surah, Favorite, Playlist } from './types';
import { useFirebase } from './hooks/useFirebase';
import { useOffline } from './hooks/useOffline';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [reciters, setReciters] = useState<Reciter[]>([]);
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [selectedReciter, setSelectedReciter] = useState<Reciter | null>(null);
  const [currentSurah, setCurrentSurah] = useState<Surah | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'home' | 'reciters' | 'favorites' | 'playlists' | 'offline'>('home');
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [playlistSort, setPlaylistSort] = useState<'name' | 'date'>('date');
  const [viewingPlaylist, setViewingPlaylist] = useState<Playlist | null>(null);
  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState('');
  const [autoPlay, setAutoPlay] = useState(true);
  const [currentQueue, setCurrentQueue] = useState<{ surahIds: number[], reciter: Reciter } | null>(null);
  const [volume, setVolume] = useState(1);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const { user, favorites, playlists, login, logout, toggleFavorite, createPlaylist, deletePlaylist, updatePlaylist } = useFirebase();
  const { offlineSurahs, downloadSurah, deleteOfflineSurah, isDownloaded, isDownloading } = useOffline();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [recitersData, surahsData] = await Promise.all([
          quranApi.getReciters(),
          quranApi.getSurahs()
        ]);
        setReciters(recitersData);
        setSurahs(surahsData);
      } catch (error) {
        console.error('Error fetching data:', error);
      }
    };
    fetchData();
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  const handlePlaySurah = (surah: Surah, reciter: Reciter, queueSurahIds?: number[]) => {
    setSelectedReciter(reciter);
    setCurrentSurah(surah);
    setIsPlaying(true);
    
    if (queueSurahIds) {
      setCurrentQueue({ surahIds: queueSurahIds, reciter });
    }

    if (audioRef.current) {
      const moshaf = reciter.moshaf[0]; // Default to first moshaf
      audioRef.current.src = quranApi.getAudioUrl(moshaf.server, surah.id);
      audioRef.current.play();
    }
  };

  const playNext = () => {
    if (!currentQueue || !currentSurah) return;
    
    const currentIndex = currentQueue.surahIds.indexOf(currentSurah.id);
    const nextIndex = currentIndex + 1;
    
    if (nextIndex < currentQueue.surahIds.length) {
      const nextSurahId = currentQueue.surahIds[nextIndex];
      const nextSurah = surahs.find(s => s.id === nextSurahId);
      if (nextSurah) {
        handlePlaySurah(nextSurah, currentQueue.reciter);
      }
    } else {
      setIsPlaying(false);
    }
  };

  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const filteredReciters = reciters.filter(r => 
    r.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredSurahs = surahs.filter(s => 
    s.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const isFavorite = (surahId: number) => {
    return favorites.some(f => f.surahId === surahId && f.reciterId === selectedReciter?.id);
  };

  const sortedPlaylists = [...playlists].sort((a, b) => {
    if (playlistSort === 'name') return a.name.localeCompare(b.name);
    return b.createdAt - a.createdAt;
  });

  const moveSurah = (playlistId: string, index: number, direction: 'up' | 'down') => {
    const playlist = playlists.find(p => p.id === playlistId);
    if (!playlist) return;
    
    const newSurahIds = [...playlist.surahIds];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    
    if (targetIndex < 0 || targetIndex >= newSurahIds.length) return;
    
    const temp = newSurahIds[index];
    newSurahIds[index] = newSurahIds[targetIndex];
    newSurahIds[targetIndex] = temp;
    
    updatePlaylist(playlistId, playlist.name, newSurahIds);
    // Update local viewing state if open
    if (viewingPlaylist?.id === playlistId) {
      setViewingPlaylist({ ...playlist, surahIds: newSurahIds });
    }
  };

  const removeSurahFromPlaylist = (playlistId: string, surahId: number) => {
    const playlist = playlists.find(p => p.id === playlistId);
    if (!playlist) return;
    const newSurahIds = playlist.surahIds.filter(id => id !== surahId);
    updatePlaylist(playlistId, playlist.name, newSurahIds);
    if (viewingPlaylist?.id === playlistId) {
      setViewingPlaylist({ ...playlist, surahIds: newSurahIds });
    }
  };

  const addSurahToPlaylist = (playlistId: string, surahId: number) => {
    const playlist = playlists.find(p => p.id === playlistId);
    if (!playlist || playlist.surahIds.includes(surahId)) return;
    const newSurahIds = [...playlist.surahIds, surahId];
    updatePlaylist(playlistId, playlist.name, newSurahIds);
  };

  return (
    <div className="relative h-screen w-full flex overflow-hidden">
      <div className="atmosphere" />
      
      {/* Sidebar */}
      <aside className="w-64 glass flex flex-col z-10">
        <div className="p-8">
          <h1 className="text-2xl font-serif italic tracking-wider text-[#ff4e00] flex items-center gap-2">
            <Music className="w-6 h-6" />
            Quran MP3
          </h1>
        </div>

        <nav className="flex-1 px-4 space-y-2">
          <button 
            onClick={() => setActiveTab('home')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all",
              activeTab === 'home' ? "bg-white/10 text-white" : "text-white/50 hover:text-white hover:bg-white/5"
            )}
          >
            <Home className="w-5 h-5" />
            Home
          </button>
          <button 
            onClick={() => setActiveTab('reciters')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all",
              activeTab === 'reciters' ? "bg-white/10 text-white" : "text-white/50 hover:text-white hover:bg-white/5"
            )}
          >
            <UserIcon className="w-5 h-5" />
            Reciters
          </button>
          <button 
            onClick={() => setActiveTab('favorites')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all",
              activeTab === 'favorites' ? "bg-white/10 text-white" : "text-white/50 hover:text-white hover:bg-white/5"
            )}
          >
            <Heart className="w-5 h-5" />
            Favorites
          </button>
          <button 
            onClick={() => setActiveTab('playlists')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all",
              activeTab === 'playlists' ? "bg-white/10 text-white" : "text-white/50 hover:text-white hover:bg-white/5"
            )}
          >
            <ListMusic className="w-5 h-5" />
            Playlists
          </button>
          <button 
            onClick={() => setActiveTab('offline')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all",
              activeTab === 'offline' ? "bg-white/10 text-white" : "text-white/50 hover:text-white hover:bg-white/5"
            )}
          >
            <CloudOff className="w-5 h-5" />
            Offline
          </button>
        </nav>

        <div className="p-4 border-t border-white/10">
          {user ? (
            <div className="flex items-center justify-between px-4 py-2">
              <div className="flex items-center gap-2 overflow-hidden">
                <div className="w-8 h-8 rounded-full bg-[#ff4e00]/20 flex items-center justify-center text-[#ff4e00]">
                  {user.email[0].toUpperCase()}
                </div>
                <span className="text-sm truncate opacity-70">{user.email}</span>
              </div>
              <button onClick={logout} className="p-2 hover:text-[#ff4e00] transition-colors">
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button 
              onClick={login}
              className="w-full flex items-center justify-center gap-2 bg-[#ff4e00]/20 text-[#ff4e00] py-3 rounded-xl hover:bg-[#ff4e00]/30 transition-all"
            >
              <LogIn className="w-5 h-5" />
              Sign In
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative overflow-hidden">
        {/* Header */}
        <header className="h-20 flex items-center justify-between px-8 z-10">
          <div className="relative w-96">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
            <input 
              type="text"
              placeholder="Search reciters or surahs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-full py-2 pl-12 pr-4 focus:outline-none focus:border-[#ff4e00]/50 transition-all"
            />
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto px-8 pb-32 custom-scrollbar">
          <AnimatePresence mode="wait">
            {activeTab === 'home' && (
              <motion.div 
                key="home"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-12 py-8"
              >
                <section>
                  <h2 className="text-4xl font-serif italic mb-8">Featured Reciters</h2>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                    {reciters.slice(0, 8).map(reciter => (
                      <button 
                        key={reciter.id}
                        onClick={() => {
                          setSelectedReciter(reciter);
                          setActiveTab('reciters');
                        }}
                        className="group relative aspect-square rounded-3xl overflow-hidden glass hover:border-[#ff4e00]/50 transition-all"
                      >
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                        <div className="absolute bottom-6 left-6 right-6 text-left">
                          <p className="text-xs uppercase tracking-widest text-[#ff4e00] mb-1">Reciter</p>
                          <h3 className="text-xl font-medium group-hover:text-[#ff4e00] transition-colors">{reciter.name}</h3>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>

                <section>
                  <h2 className="text-4xl font-serif italic mb-8">Quick Play</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {surahs.slice(0, 6).map(surah => (
                      <div 
                        key={surah.id}
                        className="flex items-center justify-between p-4 rounded-2xl glass hover:bg-white/10 transition-all group"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-xs font-mono opacity-50">
                            {surah.id.toString().padStart(3, '0')}
                          </div>
                          <div>
                            <h4 className="font-medium">{surah.name}</h4>
                            <p className="text-xs opacity-50">{surah.makkia === 1 ? 'Makkia' : 'Madania'}</p>
                          </div>
                        </div>
                        <button 
                          onClick={() => handlePlaySurah(surah, reciters[0], surahs.slice(0, 6).map(s => s.id))}
                          className="w-10 h-10 rounded-full bg-[#ff4e00]/20 text-[#ff4e00] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all"
                        >
                          <Play className="w-4 h-4 fill-current" />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              </motion.div>
            )}

            {activeTab === 'reciters' && (
              <motion.div 
                key="reciters"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="py-8"
              >
                {!selectedReciter ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredReciters.map(reciter => (
                      <button 
                        key={reciter.id}
                        onClick={() => setSelectedReciter(reciter)}
                        className="flex items-center gap-4 p-4 rounded-2xl glass hover:bg-white/10 transition-all text-left"
                      >
                        <div className="w-12 h-12 rounded-full bg-[#ff4e00]/20 flex items-center justify-center text-[#ff4e00] font-serif italic text-xl">
                          {reciter.name[0]}
                        </div>
                        <div>
                          <h3 className="font-medium">{reciter.name}</h3>
                          <p className="text-xs opacity-50">{reciter.moshaf[0]?.name || 'Standard Moshaf'}</p>
                        </div>
                        <ChevronRight className="w-4 h-4 ml-auto opacity-30" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-8">
                    <button 
                      onClick={() => setSelectedReciter(null)}
                      className="flex items-center gap-2 text-sm opacity-50 hover:opacity-100 transition-opacity"
                    >
                      <SkipBack className="w-4 h-4" />
                      Back to Reciters
                    </button>
                    <div className="flex items-end gap-8">
                      <div className="w-48 h-48 rounded-3xl bg-[#ff4e00]/20 flex items-center justify-center text-[#ff4e00] text-6xl font-serif italic">
                        {selectedReciter.name[0]}
                      </div>
                      <div className="pb-4">
                        <p className="text-sm uppercase tracking-[0.2em] text-[#ff4e00] mb-2">Reciter Profile</p>
                        <h2 className="text-6xl font-serif italic mb-4">{selectedReciter.name}</h2>
                        <p className="opacity-50">{selectedReciter.moshaf[0]?.surah_total} Surahs available</p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {surahs.map(surah => (
                        <div 
                          key={surah.id}
                          className="flex items-center justify-between p-4 rounded-xl hover:bg-white/5 transition-all group"
                        >
                          <div className="flex items-center gap-6">
                            <span className="w-8 text-xs font-mono opacity-30">{surah.id}</span>
                            <div>
                              <h4 className="font-medium group-hover:text-[#ff4e00] transition-colors">{surah.name}</h4>
                              <p className="text-xs opacity-40">{surah.makkia === 1 ? 'Makkia' : 'Madania'}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <button 
                              onClick={() => {
                                const url = quranApi.getAudioUrl(selectedReciter.moshaf[0].server, surah.id);
                                if (isDownloaded(surah.id, selectedReciter.id)) {
                                  deleteOfflineSurah(surah.id, selectedReciter.id);
                                } else {
                                  downloadSurah(surah.id, selectedReciter.id, surah.name, selectedReciter.name, url);
                                }
                              }}
                              className={cn(
                                "p-2 rounded-full transition-all",
                                isDownloaded(surah.id, selectedReciter.id) ? "text-emerald-500" : "opacity-0 group-hover:opacity-50 hover:opacity-100"
                              )}
                            >
                              {isDownloading(surah.id, selectedReciter.id) ? (
                                <Loader2 className="w-5 h-5 animate-spin" />
                              ) : isDownloaded(surah.id, selectedReciter.id) ? (
                                <CheckCircle className="w-5 h-5" />
                              ) : (
                                <Download className="w-5 h-5" />
                              )}
                            </button>
                            {user && (
                              <>
                                <div className="relative group/playlist">
                                  <button className="p-2 rounded-full opacity-0 group-hover:opacity-50 hover:opacity-100 transition-all">
                                    <Plus className="w-5 h-5" />
                                  </button>
                                  <div className="absolute right-0 top-full mt-2 w-48 glass rounded-xl py-2 hidden group-hover/playlist:block z-30">
                                    <p className="px-4 py-1 text-[10px] uppercase tracking-widest opacity-40">Add to Playlist</p>
                                    {playlists.length === 0 && <p className="px-4 py-2 text-xs opacity-50 italic">No playlists</p>}
                                    {playlists.map(p => (
                                      <button 
                                        key={p.id}
                                        onClick={() => addSurahToPlaylist(p.id, surah.id)}
                                        className="w-full text-left px-4 py-2 text-sm hover:bg-white/10 transition-colors"
                                      >
                                        {p.name}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                                <button 
                                  onClick={() => toggleFavorite(surah.id, selectedReciter.id)}
                                  className={cn(
                                    "p-2 rounded-full transition-all",
                                    isFavorite(surah.id) ? "text-[#ff4e00]" : "opacity-0 group-hover:opacity-50 hover:opacity-100"
                                  )}
                                >
                                  <Heart className={cn("w-5 h-5", isFavorite(surah.id) && "fill-current")} />
                                </button>
                              </>
                            )}
                            <button 
                              onClick={() => handlePlaySurah(surah, selectedReciter, surahs.map(s => s.id))}
                              className="w-10 h-10 rounded-full bg-[#ff4e00]/10 text-[#ff4e00] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all hover:scale-110"
                            >
                              <Play className="w-4 h-4 fill-current" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {activeTab === 'favorites' && (
              <motion.div 
                key="favorites"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="py-8"
              >
                <h2 className="text-4xl font-serif italic mb-8">My Favorites</h2>
                {favorites.length === 0 ? (
                  <div className="h-64 flex flex-col items-center justify-center opacity-30">
                    <Heart className="w-12 h-12 mb-4" />
                    <p>No favorites yet. Heart a surah to see it here.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {favorites.map(fav => {
                      const surah = surahs.find(s => s.id === fav.surahId);
                      const reciter = reciters.find(r => r.id === fav.reciterId);
                      if (!surah || !reciter) return null;
                      return (
                        <div key={fav.id} className="flex items-center justify-between p-4 rounded-xl glass hover:bg-white/10 transition-all">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-[#ff4e00]/20 flex items-center justify-center text-[#ff4e00]">
                              <Music className="w-4 h-4" />
                            </div>
                            <div>
                              <h4 className="font-medium">{surah.name}</h4>
                              <p className="text-xs opacity-50">{reciter.name}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <button 
                              onClick={() => toggleFavorite(surah.id, reciter.id)}
                              className="text-[#ff4e00]"
                            >
                              <Heart className="w-5 h-5 fill-current" />
                            </button>
                            <button 
                              onClick={() => {
                                const url = quranApi.getAudioUrl(reciter.moshaf[0].server, surah.id);
                                if (isDownloaded(surah.id, reciter.id)) {
                                  deleteOfflineSurah(surah.id, reciter.id);
                                } else {
                                  downloadSurah(surah.id, reciter.id, surah.name, reciter.name, url);
                                }
                              }}
                              className={cn(
                                "p-2 rounded-full transition-all",
                                isDownloaded(surah.id, reciter.id) ? "text-emerald-500" : "opacity-50 hover:opacity-100"
                              )}
                            >
                              {isDownloading(surah.id, reciter.id) ? (
                                <Loader2 className="w-5 h-5 animate-spin" />
                              ) : isDownloaded(surah.id, reciter.id) ? (
                                <CheckCircle className="w-5 h-5" />
                              ) : (
                                <Download className="w-5 h-5" />
                              )}
                            </button>
                            <button 
                              onClick={() => handlePlaySurah(surah, reciter, favorites.map(f => f.surahId))}
                              className="w-10 h-10 rounded-full bg-[#ff4e00]/20 text-[#ff4e00] flex items-center justify-center"
                            >
                              <Play className="w-4 h-4 fill-current" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}

            {activeTab === 'playlists' && (
              <motion.div 
                key="playlists"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="py-8"
              >
                {!viewingPlaylist ? (
                  <>
                    <div className="flex items-center justify-between mb-8">
                      <h2 className="text-4xl font-serif italic">My Playlists</h2>
                      <div className="flex items-center gap-4">
                        <select 
                          value={playlistSort}
                          onChange={(e) => setPlaylistSort(e.target.value as 'name' | 'date')}
                          className="bg-white/5 border border-white/10 rounded-full px-4 py-2 text-sm focus:outline-none"
                        >
                          <option value="date">Newest First</option>
                          <option value="name">Name A-Z</option>
                        </select>
                        <button 
                          onClick={() => setShowPlaylistModal(true)}
                          className="flex items-center gap-2 bg-[#ff4e00] text-white px-6 py-2 rounded-full hover:bg-[#ff4e00]/80 transition-all"
                        >
                          <Plus className="w-4 h-4" />
                          Create Playlist
                        </button>
                      </div>
                    </div>

                    {playlists.length === 0 ? (
                      <div className="h-64 flex flex-col items-center justify-center opacity-30">
                        <ListMusic className="w-12 h-12 mb-4" />
                        <p>No playlists yet. Create one to organize your listening.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {sortedPlaylists.map(playlist => (
                          <div key={playlist.id} className="p-6 rounded-3xl glass hover:border-[#ff4e00]/30 transition-all group">
                            <div className="flex items-center justify-between mb-4">
                              <div className="w-12 h-12 rounded-2xl bg-[#ff4e00]/20 flex items-center justify-center text-[#ff4e00]">
                                <ListMusic className="w-6 h-6" />
                              </div>
                              <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button onClick={() => setViewingPlaylist(playlist)} className="p-2 hover:text-accent">
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button onClick={() => deletePlaylist(playlist.id)} className="p-2 hover:text-red-400">
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                            <h3 className="text-xl font-medium mb-2">{playlist.name}</h3>
                            <p className="text-xs opacity-50 mb-6">{playlist.surahIds.length} Surahs</p>
                            <button 
                              onClick={() => {
                                const surah = surahs.find(s => s.id === playlist.surahIds[0]);
                                const reciter = reciters.find(r => r.id === playlist.reciterId);
                                if (surah && reciter) handlePlaySurah(surah, reciter, playlist.surahIds);
                              }}
                              className="w-full py-3 rounded-xl bg-white/5 hover:bg-white/10 transition-all text-sm font-medium"
                            >
                              Play All
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="space-y-8">
                    <button 
                      onClick={() => setViewingPlaylist(null)}
                      className="flex items-center gap-2 text-sm opacity-50 hover:opacity-100 transition-opacity"
                    >
                      <SkipBack className="w-4 h-4" />
                      Back to Playlists
                    </button>
                    <div className="flex items-end gap-8">
                      <div className="w-32 h-32 rounded-3xl bg-[#ff4e00]/20 flex items-center justify-center text-[#ff4e00]">
                        <ListMusic className="w-12 h-12" />
                      </div>
                      <div className="pb-4 flex-1">
                        <p className="text-sm uppercase tracking-[0.2em] text-[#ff4e00] mb-2">Playlist</p>
                        <div className="flex items-center gap-4 mb-2">
                          {isEditingName ? (
                            <input
                              autoFocus
                              type="text"
                              value={editedName}
                              onChange={(e) => setEditedName(e.target.value)}
                              onBlur={() => {
                                if (editedName.trim() && editedName !== viewingPlaylist.name) {
                                  updatePlaylist(viewingPlaylist.id, editedName, viewingPlaylist.surahIds);
                                  setViewingPlaylist({ ...viewingPlaylist, name: editedName });
                                }
                                setIsEditingName(false);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  if (editedName.trim() && editedName !== viewingPlaylist.name) {
                                    updatePlaylist(viewingPlaylist.id, editedName, viewingPlaylist.surahIds);
                                    setViewingPlaylist({ ...viewingPlaylist, name: editedName });
                                  }
                                  setIsEditingName(false);
                                }
                              }}
                              className="text-5xl font-serif italic bg-white/5 border-b border-[#ff4e00] focus:outline-none w-full max-w-xl"
                            />
                          ) : (
                            <h2 
                              onClick={() => {
                                setEditedName(viewingPlaylist.name);
                                setIsEditingName(true);
                              }}
                              className="text-5xl font-serif italic cursor-pointer hover:text-[#ff4e00] transition-colors flex items-center gap-3 group"
                            >
                              {viewingPlaylist.name}
                              <Edit2 className="w-5 h-5 opacity-0 group-hover:opacity-50 transition-opacity" />
                            </h2>
                          )}
                        </div>
                        <div className="flex items-center gap-4">
                          <p className="text-lg font-medium opacity-80">
                            Reciter: {reciters.find(r => r.id === viewingPlaylist.reciterId)?.name || 'Unknown'}
                          </p>
                          <span className="w-1 h-1 rounded-full bg-white/20" />
                          <p className="opacity-50">{viewingPlaylist.surahIds.length} Surahs</p>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {viewingPlaylist.surahIds.map((surahId, index) => {
                        const surah = surahs.find(s => s.id === surahId);
                        if (!surah) return null;
                        return (
                          <div 
                            key={`${viewingPlaylist.id}-${surahId}-${index}`}
                            className="flex items-center justify-between p-4 rounded-xl glass hover:bg-white/5 transition-all group"
                          >
                            <div className="flex items-center gap-6">
                              <span className="w-8 text-xs font-mono opacity-30">{index + 1}</span>
                              <div>
                                <h4 className="font-medium">{surah.name}</h4>
                                <p className="text-xs opacity-40">{surah.makkia === 1 ? 'Makkia' : 'Madania'}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity mr-4">
                                <button 
                                  onClick={() => {
                                    const reciter = reciters.find(r => r.id === viewingPlaylist.reciterId);
                                    if (!reciter) return;
                                    const url = quranApi.getAudioUrl(reciter.moshaf[0].server, surah.id);
                                    if (isDownloaded(surah.id, reciter.id)) {
                                      deleteOfflineSurah(surah.id, reciter.id);
                                    } else {
                                      downloadSurah(surah.id, reciter.id, surah.name, reciter.name, url);
                                    }
                                  }}
                                  className={cn(
                                    "p-2 rounded-full transition-all",
                                    isDownloaded(surah.id, viewingPlaylist.reciterId) ? "text-emerald-500 opacity-100" : "hover:text-accent"
                                  )}
                                >
                                  {isDownloading(surah.id, viewingPlaylist.reciterId) ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : isDownloaded(surah.id, viewingPlaylist.reciterId) ? (
                                    <CheckCircle className="w-4 h-4" />
                                  ) : (
                                    <Download className="w-4 h-4" />
                                  )}
                                </button>
                                <button 
                                  disabled={index === 0}
                                  onClick={() => moveSurah(viewingPlaylist.id, index, 'up')}
                                  className="p-2 hover:text-accent disabled:opacity-20"
                                >
                                  <ChevronRight className="w-4 h-4 -rotate-90" />
                                </button>
                                <button 
                                  disabled={index === viewingPlaylist.surahIds.length - 1}
                                  onClick={() => moveSurah(viewingPlaylist.id, index, 'down')}
                                  className="p-2 hover:text-accent disabled:opacity-20"
                                >
                                  <ChevronRight className="w-4 h-4 rotate-90" />
                                </button>
                                <button 
                                  onClick={() => removeSurahFromPlaylist(viewingPlaylist.id, surahId)}
                                  className="p-2 hover:text-red-400"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                              <button 
                                onClick={() => {
                                  const reciter = reciters.find(r => r.id === viewingPlaylist.reciterId);
                                  if (reciter) handlePlaySurah(surah, reciter, viewingPlaylist.surahIds);
                                }}
                                className="w-10 h-10 rounded-full bg-accent/10 text-accent flex items-center justify-center"
                              >
                                <Play className="w-4 h-4 fill-current" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </motion.div>
            )}
            {activeTab === 'offline' && (
              <motion.div 
                key="offline"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="py-8"
              >
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-4xl font-serif italic">Offline Library</h2>
                  <div className="flex items-center gap-2 text-xs opacity-50">
                    <CloudOff className="w-4 h-4" />
                    <span>Available without internet</span>
                  </div>
                </div>

                {offlineSurahs.length === 0 ? (
                  <div className="h-64 flex flex-col items-center justify-center opacity-30">
                    <Download className="w-12 h-12 mb-4" />
                    <p>No offline surahs yet. Download some to listen anywhere.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {offlineSurahs.map(offline => {
                      const surah = surahs.find(s => s.id === offline.surahId);
                      const reciter = reciters.find(r => r.id === offline.reciterId);
                      return (
                        <div key={`${offline.reciterId}-${offline.surahId}`} className="flex items-center justify-between p-4 rounded-xl glass hover:bg-white/10 transition-all group">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-500">
                              <CheckCircle className="w-4 h-4" />
                            </div>
                            <div>
                              <h4 className="font-medium">{offline.surahName}</h4>
                              <p className="text-xs opacity-50">{offline.reciterName}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <button 
                              onClick={() => deleteOfflineSurah(offline.surahId, offline.reciterId)}
                              className="p-2 opacity-0 group-hover:opacity-50 hover:opacity-100 hover:text-red-400 transition-all"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => {
                                if (surah && reciter) handlePlaySurah(surah, reciter, offlineSurahs.map(s => s.surahId));
                              }}
                              className="w-10 h-10 rounded-full bg-[#ff4e00]/20 text-[#ff4e00] flex items-center justify-center"
                            >
                              <Play className="w-4 h-4 fill-current" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Player Bar */}
        <footer className="absolute bottom-0 left-0 right-0 h-24 glass z-20 px-8 flex items-center justify-between">
          <div className="flex items-center gap-4 w-1/3">
            {currentSurah ? (
              <>
                <div className="w-12 h-12 rounded-xl bg-[#ff4e00]/20 flex items-center justify-center text-[#ff4e00]">
                  <Music className="w-6 h-6" />
                </div>
                <div className="overflow-hidden">
                  <h4 className="font-medium truncate">{currentSurah.name}</h4>
                  <p className="text-xs opacity-50 truncate">{selectedReciter?.name}</p>
                </div>
                {user && (
                  <div className="flex items-center gap-2 ml-2">
                    <button 
                      onClick={() => selectedReciter && toggleFavorite(currentSurah.id, selectedReciter.id)}
                      className={cn("transition-colors", isFavorite(currentSurah.id) ? "text-[#ff4e00]" : "opacity-30 hover:opacity-100")}
                    >
                      <Heart className={cn("w-4 h-4", isFavorite(currentSurah.id) && "fill-current")} />
                    </button>
                    {selectedReciter && isDownloaded(currentSurah.id, selectedReciter.id) && (
                      <CheckCircle className="w-4 h-4 text-emerald-500" />
                    )}
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm opacity-30 italic">Select a surah to play</p>
            )}
          </div>

          <div className="flex flex-col items-center gap-2 w-1/3">
            <div className="flex items-center gap-6">
              <button className="opacity-50 hover:opacity-100 transition-opacity">
                <SkipBack className="w-5 h-5" />
              </button>
              <button 
                onClick={togglePlay}
                className="w-12 h-12 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 transition-all"
              >
                {isPlaying ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current ml-1" />}
              </button>
              <button className="opacity-50 hover:opacity-100 transition-opacity">
                <SkipForward className="w-5 h-5" />
              </button>
            </div>
            <div className="w-full max-w-md h-1 bg-white/10 rounded-full overflow-hidden">
              <motion.div 
                className="h-full bg-[#ff4e00]"
                initial={{ width: 0 }}
                animate={{ width: isPlaying ? '100%' : '0%' }}
                transition={{ duration: 100, ease: "linear" }}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-4 w-1/3">
            <button 
              onClick={() => setAutoPlay(!autoPlay)}
              className={cn(
                "flex items-center gap-2 px-3 py-1 rounded-full text-[10px] uppercase tracking-widest transition-all",
                autoPlay ? "bg-accent/20 text-accent" : "bg-white/5 text-white/30"
              )}
            >
              Auto-play {autoPlay ? 'On' : 'Off'}
            </button>
            <Volume2 className="w-4 h-4 opacity-50" />
            <div className="group relative flex items-center">
              <input 
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="w-24 h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-white hover:accent-accent transition-all"
                style={{
                  background: `linear-gradient(to right, white ${volume * 100}%, rgba(255,255,255,0.1) ${volume * 100}%)`
                }}
              />
            </div>
          </div>
        </footer>

        <audio 
          ref={audioRef} 
          onEnded={() => {
            if (autoPlay) {
              playNext();
            } else {
              setIsPlaying(false);
            }
          }} 
          className="hidden" 
        />
      </main>

      {/* Playlist Modal */}
      <AnimatePresence>
        {showPlaylistModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPlaylistModal(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-md glass p-8 rounded-[2rem] z-10"
            >
              <div className="flex items-center justify-between mb-8">
                <h3 className="text-2xl font-serif italic">New Playlist</h3>
                <button onClick={() => setShowPlaylistModal(false)} className="p-2 opacity-50 hover:opacity-100">
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="space-y-6">
                <div>
                  <label className="text-xs uppercase tracking-widest opacity-50 mb-2 block">Playlist Name</label>
                  <input 
                    type="text"
                    value={newPlaylistName}
                    onChange={(e) => setNewPlaylistName(e.target.value)}
                    placeholder="e.g. Morning Adhkar"
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-[#ff4e00]/50 transition-all"
                  />
                </div>
                <button 
                  onClick={() => {
                    if (newPlaylistName && selectedReciter) {
                      createPlaylist(newPlaylistName, [], selectedReciter.id);
                      setNewPlaylistName('');
                      setShowPlaylistModal(false);
                    }
                  }}
                  className="w-full bg-[#ff4e00] text-white py-4 rounded-xl font-medium hover:bg-[#ff4e00]/80 transition-all"
                >
                  Create Playlist
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
