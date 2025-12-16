import React, { useEffect, useState, useMemo } from 'react';
import { getWizFeedUpdates } from '../services/geminiService';
import { NewsItem } from '../types';
import { 
  RefreshCw, Newspaper, AlertTriangle, Info, Truck, Activity, Pill, 
  Loader2, ExternalLink, Globe, Inbox, Search, Bookmark, Share2, 
  Filter, Clock, ChevronRight, Zap, X
} from 'lucide-react';

// Module-level cache to persist data across tab switches (component unmounts)
let feedCache: { data: NewsItem[], timestamp: number } | null = null;
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

const CATEGORIES = [
  { id: 'ALL', label: 'All Updates' },
  { id: 'MCAZ ALERT', label: 'MCAZ Alerts', icon: AlertTriangle },
  { id: 'EPIDEMIOLOGY', label: 'Outbreaks', icon: Activity },
  { id: 'EDLIZ UPDATE', label: 'EDLIZ', icon: Newspaper },
  { id: 'SUPPLY CHAIN', label: 'Supply Chain', icon: Truck },
  { id: 'NEW DRUG', label: 'New Drugs', icon: Pill },
];

export const WIZFeed: React.FC = () => {
  const [news, setNews] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  
  // UI State
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showBookmarksOnly, setShowBookmarksOnly] = useState(false);
  const [bookmarks, setBookmarks] = useState<Set<string>>(() => {
    const saved = localStorage.getItem('wizfeed-bookmarks');
    return saved ? new Set(JSON.parse(saved)) : new Set();
  });

  const fetchNews = async (force: boolean = false) => {
    const now = Date.now();

    // 1. Check Cache: If not forced and cache is fresh (< 5 mins), use it.
    if (!force && feedCache && (now - feedCache.timestamp < CACHE_DURATION)) {
      setNews(feedCache.data);
      setLoading(false);
      return;
    }

    // 2. Fetch New Data
    setLoading(true);
    try {
      const updates = await getWizFeedUpdates();
      // Update Cache
      feedCache = {
        data: updates,
        timestamp: Date.now()
      };
      setNews(updates);
    } catch (e) {
      console.error(e);
      // Fallback: If network fails but we have stale cache, show that instead of empty
      if (feedCache) {
        setNews(feedCache.data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNews(false);
    const intervalId = setInterval(() => { fetchNews(true); }, CACHE_DURATION);
    return () => clearInterval(intervalId);
  }, []);

  const toggleBookmark = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setBookmarks(prev => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        localStorage.setItem('wizfeed-bookmarks', JSON.stringify(Array.from(next)));
        return next;
    });
  };

  const handleShare = (item: NewsItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const text = `${item.title}\n\n${item.content}\n\nSource: ${item.sourceName || 'DrugWIZ Feed'}\n${item.sourceUrl || ''}`;
    if (navigator.share) {
        navigator.share({ title: item.title, text: text, url: item.sourceUrl });
    } else {
        navigator.clipboard.writeText(text);
        alert("Link copied to clipboard");
    }
  };

  // --- Filtering Logic ---
  const filteredNews = useMemo(() => {
    let data = news;

    // 1. Bookmark Filter
    if (showBookmarksOnly) {
        data = data.filter(item => bookmarks.has(item.id));
    } 
    // 2. Category Filter (only if not viewing bookmarks)
    else if (activeFilter !== 'ALL') {
        data = data.filter(item => item.category === activeFilter);
    }

    // 3. Search Filter
    if (searchQuery) {
        const q = searchQuery.toLowerCase();
        data = data.filter(item => 
            item.title.toLowerCase().includes(q) || 
            item.content.toLowerCase().includes(q) ||
            (item.sourceName && item.sourceName.toLowerCase().includes(q))
        );
    }
    
    // 4. Sort: High Impact first, then generic (unless searching/bookmarking)
    if (!searchQuery && !showBookmarksOnly && activeFilter === 'ALL') {
        return data.sort((a, b) => {
            if (a.impactLevel === 'HIGH' && b.impactLevel !== 'HIGH') return -1;
            if (a.impactLevel !== 'HIGH' && b.impactLevel === 'HIGH') return 1;
            return 0;
        });
    }

    return data;
  }, [news, activeFilter, searchQuery, showBookmarksOnly, bookmarks]);

  // Extract Hero Item: The first HIGH impact item (only show in 'ALL' view with no search)
  const heroItem = !searchQuery && !showBookmarksOnly && activeFilter === 'ALL' 
    ? filteredNews.find(item => item.impactLevel === 'HIGH') 
    : null;
    
  // Main list excludes the hero item if it exists
  const listItems = heroItem ? filteredNews.filter(i => i.id !== heroItem.id) : filteredNews;

  const getCategoryColor = (cat: string) => {
    switch (cat) {
      case 'MCAZ ALERT': return 'text-red-600 bg-red-50 dark:bg-red-900/20 dark:text-red-300 border-red-100 dark:border-red-900';
      case 'SUPPLY CHAIN': return 'text-orange-600 bg-orange-50 dark:bg-orange-900/20 dark:text-orange-300 border-orange-100 dark:border-orange-900';
      case 'EPIDEMIOLOGY': return 'text-purple-600 bg-purple-50 dark:bg-purple-900/20 dark:text-purple-300 border-purple-100 dark:border-purple-900';
      case 'NEW DRUG': return 'text-blue-600 bg-blue-50 dark:bg-blue-900/20 dark:text-blue-300 border-blue-100 dark:border-blue-900';
      default: return 'text-slate-600 bg-slate-50 dark:bg-slate-800 dark:text-slate-300 border-slate-100 dark:border-slate-700';
    }
  };

  const HeroCard: React.FC<{ item: NewsItem }> = ({ item }) => (
    <div className="mb-6 relative group">
      <div className="absolute inset-0 bg-gradient-to-r from-red-500 to-orange-500 rounded-2xl blur opacity-20 dark:opacity-30"></div>
      <div className="relative bg-white dark:bg-slate-800 rounded-2xl border border-red-100 dark:border-red-900 overflow-hidden shadow-lg hover:shadow-xl transition-all">
         <div className="bg-red-500 text-white text-[10px] font-bold px-4 py-1 flex items-center gap-2">
            <Zap size={12} className="fill-current" />
            BREAKING CLINICAL ALERT
         </div>
         <div className="p-6">
            <div className="flex justify-between items-start mb-4">
                <span className={`px-2 py-1 rounded text-[10px] font-bold border ${getCategoryColor(item.category)}`}>
                   {item.category}
                </span>
                <div className="flex gap-2">
                    <button onClick={(e) => toggleBookmark(item.id, e)} className="text-slate-400 hover:text-brand-navy dark:hover:text-blue-400 transition-colors">
                        <Bookmark size={18} className={bookmarks.has(item.id) ? "fill-brand-navy text-brand-navy dark:fill-blue-400 dark:text-blue-400" : ""} />
                    </button>
                    <button onClick={(e) => handleShare(item, e)} className="text-slate-400 hover:text-brand-navy dark:hover:text-blue-400 transition-colors">
                        <Share2 size={18} />
                    </button>
                </div>
            </div>
            
            <h3 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white mb-3 leading-tight">
                {item.title}
            </h3>
            <p className="text-slate-600 dark:text-slate-300 mb-6 leading-relaxed">
                {item.content}
            </p>

            <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-700 pt-4">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <Clock size={14} />
                    <span>{item.date}</span>
                    {item.sourceName && (
                        <>
                           <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                           <span className="uppercase font-semibold tracking-wider text-slate-700 dark:text-slate-300">{item.sourceName}</span>
                        </>
                    )}
                </div>
                {item.sourceUrl && (
                    <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-sm font-bold text-red-600 dark:text-red-400 hover:underline">
                        Read Full Bulletin <ChevronRight size={16} />
                    </a>
                )}
            </div>
         </div>
      </div>
    </div>
  );

  const StandardCard: React.FC<{ item: NewsItem }> = ({ item }) => (
     <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-md transition-all flex flex-col h-full group">
        <div className="p-5 flex-1">
            <div className="flex justify-between items-start mb-3">
                 <div className="flex items-center gap-2">
                    {item.impactLevel === 'HIGH' && (
                        <span className="flex h-2 w-2 relative">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                        </span>
                    )}
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border flex items-center gap-1 ${getCategoryColor(item.category)}`}>
                        {CATEGORIES.find(c => c.id === item.category)?.icon && React.createElement(CATEGORIES.find(c => c.id === item.category)!.icon!, {size: 10})}
                        {item.category}
                    </span>
                 </div>
            </div>

            <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-2 group-hover:text-brand-navy dark:group-hover:text-blue-400 transition-colors line-clamp-2">
                {item.title}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3 mb-4">
                {item.content}
            </p>
        </div>

        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-700 rounded-b-xl flex justify-between items-center">
             <div className="text-[10px] text-slate-400 font-medium flex items-center gap-1.5">
                {item.sourceName ? (
                   <>
                     <Globe size={12} /> {item.sourceName}
                   </>
                ) : (
                   <>
                     <Activity size={12} /> DrugWIZ AI
                   </>
                )}
             </div>

             <div className="flex items-center gap-3">
                <button onClick={(e) => toggleBookmark(item.id, e)} className="text-slate-400 hover:text-brand-navy dark:hover:text-blue-400 transition-colors" title="Save for later">
                   <Bookmark size={16} className={bookmarks.has(item.id) ? "fill-current text-brand-navy dark:text-blue-400" : ""} />
                </button>
                <button onClick={(e) => handleShare(item, e)} className="text-slate-400 hover:text-brand-navy dark:hover:text-blue-400 transition-colors" title="Share">
                   <Share2 size={16} />
                </button>
                {item.sourceUrl && item.sourceUrl !== '#' && (
                    <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-brand-navy dark:text-blue-400 hover:underline text-xs font-bold flex items-center gap-1">
                        Read <ExternalLink size={12} />
                    </a>
                )}
             </div>
        </div>
     </div>
  );

  return (
    <div className="space-y-6 animate-fade-in max-w-6xl mx-auto">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
         <div>
            <h2 className="text-2xl font-bold text-brand-navy dark:text-white flex items-center gap-2">
              <Newspaper size={28} className="text-brand-navy dark:text-blue-500" /> 
              Medical News & Alerts
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
               Curated updates from MCAZ, MoHCC, and WHO Zimbabwe.
            </p>
         </div>
         
         <div className="flex gap-2">
            <button 
                onClick={() => setShowBookmarksOnly(!showBookmarksOnly)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold border transition-all ${
                    showBookmarksOnly 
                    ? 'bg-brand-navy text-white border-brand-navy' 
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
            >
                <Bookmark size={16} className={showBookmarksOnly ? "fill-current" : ""} />
                <span className="hidden sm:inline">Saved</span>
                {bookmarks.size > 0 && <span className="bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-white px-1.5 py-0.5 rounded-md text-[10px]">{bookmarks.size}</span>}
            </button>
            <button 
                onClick={() => fetchNews(true)}
                disabled={loading}
                className="p-2.5 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-all"
                title="Refresh Feed"
            >
                <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
            </button>
         </div>
      </div>

      {/* Controls: Search & Filter */}
      <div className="flex flex-col gap-4 sticky top-0 z-20 bg-slate-50 dark:bg-slate-900 pt-2 pb-4">
         <div className="relative">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
            <input 
               type="text" 
               placeholder="Search drugs, diseases, or regulations..." 
               value={searchQuery}
               onChange={(e) => setSearchQuery(e.target.value)}
               className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-sm outline-none focus:ring-2 focus:ring-brand-navy dark:focus:ring-blue-500 text-sm text-slate-900 dark:text-white placeholder-slate-400"
            />
         </div>

         {!showBookmarksOnly && (
            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                {CATEGORIES.map(cat => (
                    <button
                        key={cat.id}
                        onClick={() => setActiveFilter(cat.id)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all border ${
                            activeFilter === cat.id 
                            ? 'bg-brand-navy text-white border-brand-navy shadow-md' 
                            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                    >
                        {cat.icon && <cat.icon size={14} />}
                        {cat.label}
                    </button>
                ))}
            </div>
         )}
      </div>

      {/* Content Area */}
      {loading && !news.length ? (
         <div className="flex flex-col items-center justify-center py-20 text-slate-400 dark:text-slate-500">
            <Loader2 size={40} className="animate-spin mb-4 text-brand-navy dark:text-blue-500" />
            <p>Scanning trusted health sources...</p>
         </div>
      ) : filteredNews.length === 0 ? (
         <div className="flex flex-col items-center justify-center py-20 text-slate-400 dark:text-slate-500 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 border-dashed">
            {showBookmarksOnly ? <Bookmark size={48} className="mb-4 text-slate-300" /> : <Inbox size={48} className="mb-4 text-slate-300" />}
            <h3 className="font-bold text-lg mb-1">{showBookmarksOnly ? 'No Saved Items' : 'No Updates Found'}</h3>
            <p className="text-sm opacity-80 mb-4">{showBookmarksOnly ? 'Bookmark interesting articles to read them here.' : 'Try adjusting your search or filters.'}</p>
            {!showBookmarksOnly && (
                <button onClick={() => fetchNews(true)} className="text-xs font-bold text-brand-navy hover:underline">Try Refreshing</button>
            )}
         </div>
      ) : (
        <div className="animate-fade-in">
           {/* Hero Section: Only if not searching, not in bookmarks view, and All selected */}
           {heroItem && <HeroCard item={heroItem} />}
           
           {/* Grid Layout */}
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {listItems.map(item => (
                 <StandardCard key={item.id} item={item} />
              ))}
           </div>
           
           <div className="mt-8 text-center">
              <p className="text-[10px] text-slate-400 uppercase tracking-widest">
                 End of Feed • Updates every 5 mins
              </p>
           </div>
        </div>
      )}
    </div>
  );
};