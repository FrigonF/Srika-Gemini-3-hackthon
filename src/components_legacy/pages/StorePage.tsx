import React, { useState, useEffect } from 'react';
import { Search, ShoppingBag, Plus, Gamepad2, Zap, Monitor, Activity } from 'lucide-react';
import { motion } from 'framer-motion';

interface StoreItem {
    id: string;
    name: string;
    game: string;
    description: string;
    longDescription?: string;
    price: string;
    bgGradient: string;
    tags: string[];
    featured?: boolean;
    rating: number;
    owned?: boolean;
    size?: 'large' | 'medium' | 'small'; // For Mixed Grid
}

const CATEGORIES = ["All", "Racing", "Fighting", "FPS", "Casual", "Hardcore", "Community"];

export function StorePage() {
    const [catalog, setCatalog] = useState<StoreItem[]>([]);
    const [selectedCategory, setSelectedCategory] = useState("All");
    const [heroIndex] = useState(0);

    useEffect(() => {
        setCatalog([
            {
                id: "tekken8_mishima",
                name: "Mishima God Fist",
                game: "Tekken 8",
                description: "Master the Electric Wind God Fist with gesture-perfect timing.",
                price: "$12.99",
                bgGradient: "from-yellow-600/80 via-red-900/80 to-black",
                tags: ["Fighting", "Hardcore"],
                rating: 4.9,
                featured: true,
                size: 'large'
            },
            {
                id: "asphalt9_pro",
                name: "Asphalt Legends Pro",
                game: "Asphalt 9",
                price: "Free",
                description: "Competitive racing config.",
                bgGradient: "from-blue-600/80 via-cyan-900/80 to-black",
                tags: ["Racing", "Casual"],
                rating: 4.8,
                owned: true,
                size: 'large'
            },
            {
                id: "sf6_modern",
                name: "SF6 Modern",
                game: "Street Fighter 6",
                description: "One-button Hadokens.",
                price: "$4.99",
                bgGradient: "from-purple-600/80 via-indigo-900/80 to-black",
                tags: ["Fighting", "Casual"],
                rating: 4.5,
                size: 'medium'
            },
            {
                id: "forza_horizon",
                name: "Horizon Cruiser",
                game: "Forza Horizon 5",
                description: "Relaxed open-world drive.",
                price: "Free",
                bgGradient: "from-pink-600/80 via-rose-900/80 to-black",
                tags: ["Racing", "Casual"],
                rating: 4.7,
                size: 'medium'
            },
            {
                id: "cod_warzone",
                name: "Warzone Tactician",
                game: "Call of Duty",
                description: "Body-lean aiming.",
                price: "$9.99",
                bgGradient: "from-emerald-600/80 via-green-900/80 to-black",
                tags: ["FPS", "Hardcore"],
                rating: 4.2,
                size: 'medium'
            },
            {
                id: "elden_ring_motion",
                name: "Elden Motion",
                game: "Elden Ring",
                description: "Dodge with real squats.",
                price: "$14.99",
                bgGradient: "from-amber-700/80 via-yellow-900/80 to-black",
                tags: ["RPG", "Hardcore"],
                rating: 4.9,
                size: 'large'
            }
        ]);
    }, []);

    const handleDownload = (id: string, e?: React.MouseEvent) => {
        e?.stopPropagation();
        console.log(`Downloading ${id}...`);
        if ((window as any).electronAPI) {
            (window as any).electronAPI.sendToPython(`CMD:BUY:${id}`);
        }
    };

    const featuredItems = catalog.filter(i => i.featured) || [catalog[0]];
    const activeHero = featuredItems[heroIndex % featuredItems.length] || catalog[0];
    const filteredItems = catalog.filter(i =>
        (selectedCategory === "All" || i.tags.includes(selectedCategory)) && i.id !== activeHero?.id
    );

    return (
        <div className="h-full bg-gradient-to-b from-[#0F1320] to-[#050608] text-white flex flex-col overflow-hidden font-sans">
            {/* Header Area */}
            <div className="h-20 px-8 flex items-center justify-between shrink-0 bg-[#0F1320]/90 backdrop-blur-xl border-b border-white/5 z-20">
                <div className="flex items-center gap-4">
                    <h1 className="text-2xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500">STORE</h1>
                    <div className="bg-[#1A2133] rounded-full px-4 py-2 flex items-center gap-3 w-64 border border-white/5">
                        <Search size={14} className="text-gray-500" />
                        <input type="text" placeholder="Search" className="bg-transparent text-sm focus:outline-none w-full text-white placeholder:text-gray-600" />
                    </div>
                </div>
                <div className="flex items-center gap-6">
                    <div className="flex gap-4 text-sm font-bold text-gray-400">
                        <span className="text-white cursor-pointer border-b-2 border-cyan-500 pb-5 translate-y-2.5">Discover</span>
                        <span className="hover:text-white cursor-pointer transition-colors">Browse</span>
                        <span className="hover:text-white cursor-pointer transition-colors">News</span>
                    </div>
                    <div className="h-6 w-[1px] bg-white/10" />
                    <button className="flex items-center gap-2 hover:bg-white/5 rounded-lg px-3 py-1.5 transition-colors">
                        <ShoppingBag size={18} className="text-gray-400" />
                        <span className="text-sm font-bold">Cart</span>
                    </button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto px-8 py-8 custom-scrollbar">

                {/* 1. HERO BLOCK SECTION */}
                <div className="flex gap-6 h-[400px] mb-12">
                    {/* Featured Hero (70%) */}
                    {activeHero && (
                        <div className="flex-[2.5] relative rounded-2xl overflow-hidden shadow-2xl shadow-cyan-900/10 group cursor-pointer border border-white/5 bg-[#141A2B]">
                            <div className={`absolute inset-0 bg-gradient-to-br ${activeHero.bgGradient} transition-transform duration-1000 group-hover:scale-105`} />

                            {/* Gradient Overlay (Bottom to Top) */}
                            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E14] via-transparent to-transparent opacity-90" />

                            <div className="absolute bottom-0 left-0 p-10 w-2/3">
                                <div className="mb-4 flex items-center gap-3">
                                    <span className="px-2 py-1 bg-white text-black text-[10px] font-black uppercase rounded shadow-lg">Featured</span>
                                    <h2 className="text-xs font-bold text-gray-300 uppercase tracking-widest flex items-center gap-2">
                                        <Gamepad2 size={12} /> {activeHero.game}
                                    </h2>
                                </div>
                                <h1 className="text-5xl font-black mb-4 leading-tight drop-shadow-xl">{activeHero.name}</h1>

                                <div className="flex items-center gap-4 mt-8">
                                    <button
                                        onClick={(e) => handleDownload(activeHero.id, e)}
                                        className="h-12 px-8 bg-cyan-500 hover:bg-cyan-400 text-black font-extrabold rounded-lg flex items-center gap-2 transition-transform hover:scale-105 shadow-[0_0_20px_rgba(6,182,212,0.4)]"
                                    >
                                        <span>{activeHero.price === 'Free' ? 'GET NOW' : `BUY ${activeHero.price}`}</span>
                                    </button>
                                    <button className="h-12 w-12 bg-white/10 hover:bg-white/20 backdrop-blur rounded-lg flex items-center justify-center transition-colors border border-white/10">
                                        <Plus size={20} className="text-white" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Side Info Block (30%) */}
                    <div className="flex-1 bg-[#141A2B] rounded-2xl border border-white/5 p-6 flex flex-col justify-between shadow-xl">
                        <div>
                            <div className="flex justify-between items-center mb-6">
                                <span className="text-xs font-bold text-gray-500 uppercase">Available Now</span>
                                <div className="flex gap-1">
                                    {[1, 2, 3, 4, 5].map(i => <div key={i} className={`w-1 h-1 rounded-full ${i <= 3 ? 'bg-cyan-500' : 'bg-gray-700'}`} />)}
                                </div>
                            </div>
                            <h3 className="text-xl font-bold text-white mb-2">{activeHero?.name}</h3>
                            <p className="text-sm text-gray-400 leading-relaxed mb-4">{activeHero?.description}</p>

                            <div className="space-y-3 mt-6">
                                <div className="flex items-center gap-3 text-sm text-gray-300 bg-[#0B0E14] p-3 rounded-lg border border-white/5">
                                    <Zap size={16} className="text-yellow-500" />
                                    <span>Engine: v2.4 Compatible</span>
                                </div>
                                <div className="flex items-center gap-3 text-sm text-gray-300 bg-[#0B0E14] p-3 rounded-lg border border-white/5">
                                    <Monitor size={16} className="text-blue-500" />
                                    <span>Type: Gesture Mapping</span>
                                </div>
                                <div className="flex items-center gap-3 text-sm text-gray-300 bg-[#0B0E14] p-3 rounded-lg border border-white/5">
                                    <Activity size={16} className="text-green-500" />
                                    <span>Rating: {activeHero?.rating}/5.0</span>
                                </div>
                            </div>
                        </div>

                        <div className="mt-4 pt-6 border-t border-white/5">
                            <div className="text-xs text-center text-gray-500 hover:text-white cursor-pointer transition-colors">View Update History</div>
                        </div>
                    </div>
                </div>

                {/* 2. CATEGORY STRIP */}
                <div className="flex gap-3 mb-10 overflow-x-auto pb-4 no-scrollbar">
                    {CATEGORIES.map(cat => (
                        <button
                            key={cat}
                            onClick={() => setSelectedCategory(cat)}
                            className={`px-6 py-2.5 rounded-xl text-sm font-bold uppercase tracking-wider transition-all ${selectedCategory === cat
                                ? 'bg-white text-black shadow-lg scale-105'
                                : 'bg-[#1A2133] text-gray-400 hover:bg-[#252E42] hover:text-white border border-white/5'
                                }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>

                {/* 3. BLOCK GRID (Mixed Sizes) */}
                <div className="grid grid-cols-4 gap-6 auto-rows-[220px]">
                    {filteredItems.map((item, idx) => {
                        const isLarge = item.size === 'large';

                        return (
                            <motion.div
                                key={item.id}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.05 }}
                                onClick={(e) => handleDownload(item.id, e)}
                                className={`relative group rounded-2xl overflow-hidden cursor-pointer border border-white/5 hover:border-cyan-500/50 transition-all duration-300 shadow-lg hover:shadow-cyan-900/20 active:scale-95 ${isLarge ? 'col-span-2' : 'col-span-1'
                                    }`}
                            >
                                {/* Background */}
                                <div className={`absolute inset-0 bg-gradient-to-br ${item.bgGradient} transition-transform duration-500 group-hover:scale-110`} />
                                <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors" />
                                <div className={`absolute inset-0 bg-gradient-to-t ${isLarge ? 'from-[#0B0E14] via-transparent' : 'from-[#0B0E14]/90 via-[#0B0E14]/40'} to-transparent`} />

                                {/* Content */}
                                <div className="absolute bottom-0 left-0 p-6 w-full">
                                    <div className="flex justify-between items-end">
                                        <div>
                                            <div className="text-[10px] font-black text-white/60 uppercase mb-1 tracking-widest">{item.game}</div>
                                            <h3 className={`${isLarge ? 'text-2xl' : 'text-lg'} font-bold text-white mb-2 leading-tight group-hover:text-cyan-400 transition-colors`}>{item.name}</h3>
                                            {isLarge && <p className="text-sm text-gray-300 max-w-[80%] line-clamp-1">{item.description}</p>}
                                        </div>

                                        <div className="flex flex-col items-end gap-2">
                                            {item.owned ? (
                                                <span className="bg-[#1A2133]/90 backdrop-blur px-2 py-1 rounded text-[10px] text-emerald-400 font-bold uppercase border border-emerald-500/30">Installed</span>
                                            ) : (
                                                <span className={`text-sm font-bold ${item.price === 'Free' ? 'text-green-400' : 'text-white'}`}>{item.price}</span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Hover Overlay */}
                                <div className="absolute inset-0 bg-cyan-900/20 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                            </motion.div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
