import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
    Plus,
    Gamepad2,
    Trash2,
    Copy,
    CheckCircle,
    AlertTriangle,
    Zap,
    Target,
    Edit3,
    Sparkles,
    Car,
    Settings2
} from 'lucide-react';
import { ProfileManager, GameProfile } from '../../managers/ProfileManager';
import { useEngine } from '../../context/EngineContext';
import { ProfileEditor } from '../ProfileEditor';
import { TrainingOverlay } from '../TrainingOverlay';
import { PresetSettingsDialog } from '../PresetSettingsDialog';

export function GamePresetsPage() {
    const { engineMode, setEngineMode } = useEngine();
    const [profiles, setProfiles] = useState<GameProfile[]>([]);
    const [activeProfile, setActiveProfile] = useState<GameProfile | undefined>();
    const [editingProfile, setEditingProfile] = useState<GameProfile | null>(null);
    const [trainingActionId, setTrainingActionId] = useState<string | null>(null);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [newProfileName, setNewProfileName] = useState('');
    const [showSwitchConfirm, setShowSwitchConfirm] = useState<string | null>(null);
    const [settingsProfile, setSettingsProfile] = useState<GameProfile | null>(null);

    const handleTrain = (id: string) => {
        setTrainingActionId(id);
        setEngineMode('TRAINING');
    };

    const handleTrainingComplete = () => {
        if (editingProfile && trainingActionId) {
            const updated = {
                ...editingProfile,
                mappings: editingProfile.mappings.map(m => m.id === trainingActionId ? { ...m, trained: true } : m)
            };
            ProfileManager.saveProfile(updated);
            setEditingProfile(updated);
            setTrainingActionId(null);
            setEngineMode('IDLE');
            refresh();
        }
    };

    useEffect(() => {
        refresh();

        // Listen for async registry sync
        window.addEventListener('srika-profiles-ready', refresh);
        return () => window.removeEventListener('srika-profiles-ready', refresh);
    }, []);

    const refresh = () => {
        setProfiles(ProfileManager.getProfiles());
        setActiveProfile(ProfileManager.getActive());
    };

    const handleActivate = (id: string) => {
        if (engineMode === 'ACTIVE') {
            setShowSwitchConfirm(id);
            return;
        }
        setEngineMode('IDLE');
        ProfileManager.setActive(id);
        refresh();
    };

    const confirmSwitch = () => {
        if (showSwitchConfirm) {
            setEngineMode('IDLE');
            ProfileManager.setActive(showSwitchConfirm);
            setShowSwitchConfirm(null);
            refresh();
        }
    };

    const handleCreate = () => {
        if (!newProfileName.trim()) return;
        ProfileManager.createProfile(newProfileName);
        setNewProfileName('');
        setShowCreateModal(false);
        refresh();
    };

    const handleClone = (id: string) => {
        const source = profiles.find(p => p.id === id);
        if (source) {
            ProfileManager.cloneProfile(id, `${source.name} (Copy)`);
            refresh();
        }
    };

    const handleDelete = (id: string) => {
        ProfileManager.deleteProfile(id);
        refresh();
    };

    const officialPresets = profiles.filter(p => p.isOfficial);
    const userProfiles = profiles.filter(p => !p.isOfficial);

    return (
        <div className="h-full flex flex-col p-10 overflow-y-auto bg-transparent scrollbar-hide selection:bg-cyan-500/30 relative">
            <style>{`
        .premium-glass {
          background: linear-gradient(135deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0.01) 100%);
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.04), 0 12px 30px rgba(0,0,0,0.35);
          backdrop-filter: blur(40px);
        }
        .nebula-glow {
          position: absolute;
          top: 20%;
          right: -10%;
          width: 800px;
          height: 800px;
          background: radial-gradient(circle, rgba(6, 182, 212, 0.08) 0%, rgba(168, 85, 247, 0.05) 50%, transparent 80%);
          filter: blur(80px);
          pointer-events: none;
          z-index: -1;
        }
        .btn-premium {
          border: none !important;
          outline: none !important;
        }
        .card-active {
           box-shadow: 
             0 0 40px rgba(6, 182, 212, 0.25),
             inset 0 0 0 1px rgba(6, 182, 212, 0.5),
             inset 0 1px 0 rgba(255, 255, 255, 0.1);
        }
        .neon-glow {
           box-shadow: 0 0 15px rgba(6, 182, 212, 0.4);
        }
      `}</style>
            <div className="nebula-glow" />

            {/* Header Area */}
            <div className="flex items-start justify-between mb-12">
                <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-cyan-600 shadow-[0_0_20px_rgba(6,182,212,0.4)] flex items-center justify-center overflow-hidden">
                            <img src="/resources/icon.png" alt="Srika" className="w-10 h-10 object-cover" />
                        </div>
                        <h1 className="text-3xl font-black text-white uppercase tracking-tighter leading-none">Control Center</h1>
                    </div>
                    <div className="flex items-center gap-2 mt-2 ml-1">
                        <span className="text-[11px] font-bold text-gray-500 tracking-wide uppercase">Active System:</span>
                        <div className="px-5 py-1.5 bg-cyan-500/5 rounded-full ring-1 ring-cyan-500/20 premium-glass">
                            <span className="text-[11px] font-black text-cyan-400 uppercase tracking-widest">{activeProfile?.name || 'IDLE'}</span>
                        </div>
                    </div>
                </div>

                <button
                    onClick={() => setShowCreateModal(true)}
                    className="btn-premium flex items-center gap-2 px-8 py-4 bg-white/5 hover:bg-white/10 text-white rounded-2xl font-black text-[11px] uppercase tracking-[0.2em] transition-all hover:shadow-[0_0_30px_rgba(255,255,255,0.05)] active:scale-95 premium-glass"
                >
                    <Plus className="w-4 h-4 text-cyan-400 font-black" />
                    Create Profile
                </button>
            </div>

            <div className="space-y-16 pb-20">
                {/* Official Library */}
                <section>
                    <h2 className="text-[12px] font-bold text-gray-500 uppercase tracking-[0.2em] mb-8">Official Build Library</h2>
                    <div className="flex flex-wrap gap-8">
                        {officialPresets.map(profile => (
                            <ProfileCard
                                key={profile.id}
                                profile={profile}
                                isActive={activeProfile?.id === profile.id}
                                onActivate={() => handleActivate(profile.id)}
                                onClone={() => handleClone(profile.id)}
                                onSettings={() => setSettingsProfile(profile)}
                            />
                        ))}
                    </div>
                </section>

                {/* User Launcher */}
                <section>
                    <h2 className="text-[12px] font-bold text-gray-500 uppercase tracking-[0.2em] mb-8">Custom Neural Presets</h2>
                    <div className="flex flex-wrap gap-8">
                        {userProfiles.length === 0 && (
                            <div className="w-[440px] p-12 bg-gray-900/10 rounded-[2.5rem] flex flex-col items-center justify-center text-center group transition-all premium-glass border-none">
                                <div className="w-18 h-18 bg-black/40 rounded-2xl flex items-center justify-center mb-8 shadow-inner">
                                    <Zap className="w-10 h-10 text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.4)]" />
                                </div>
                                <h3 className="text-white font-black uppercase tracking-tighter mb-4 text-2xl">Launcher Inactive</h3>
                                <p className="text-[11px] text-gray-400 font-bold uppercase tracking-widest leading-loose mb-12 px-6">
                                    Your personal neural cloud is empty.<br />Initialize a profile to establish linke.
                                </p>
                                <button
                                    onClick={() => setShowCreateModal(true)}
                                    className="btn-premium w-full py-5 bg-cyan-700/20 text-cyan-400 font-black text-[12px] uppercase tracking-[0.25em] rounded-2xl hover:bg-cyan-500 hover:text-white transition-all shadow-[0_0_30px_rgba(6,182,212,0.2)]"
                                >
                                    Initialize System
                                </button>
                            </div>
                        )}
                        {userProfiles.map(profile => (
                            <ProfileCard
                                key={profile.id}
                                profile={profile}
                                isActive={activeProfile?.id === profile.id}
                                onActivate={() => handleActivate(profile.id)}
                                onEdit={() => setEditingProfile(profile)}
                                onDelete={() => handleDelete(profile.id)}
                                onSettings={() => setSettingsProfile(profile)}
                            />
                        ))}
                    </div>
                </section>
            </div>

            {/* Overlays */}
            {editingProfile && (
                <ProfileEditor
                    profile={editingProfile}
                    onClose={() => { setEditingProfile(null); refresh(); }}
                    onTrain={handleTrain}
                />
            )}
            {trainingActionId && (
                <TrainingOverlay onComplete={handleTrainingComplete} />
            )}
            {settingsProfile && (
                <PresetSettingsDialog
                    profile={settingsProfile}
                    onClose={() => { setSettingsProfile(null); refresh(); }}
                />
            )}

            {/* Dialogs */}
            <AnimatePresence>
                {showCreateModal && (
                    <div className="fixed inset-0 z-[200] bg-black/90 backdrop-blur-2xl flex items-center justify-center p-4">
                        <motion.div initial={{ scale: 0.95, y: 15 }} animate={{ scale: 1, y: 0 }} className="p-14 rounded-[4rem] w-full max-w-lg premium-glass shadow-[0_40px_100px_rgba(0,0,0,0.8)] border-none">
                            <h3 className="text-3xl font-black text-white mb-10 uppercase tracking-tighter">New Registry</h3>
                            <div className="space-y-3 mb-12">
                                <label className="text-[11px] font-black text-gray-700 uppercase tracking-widest pl-4 block">Profile Name</label>
                                <input
                                    autoFocus type="text" placeholder="e.g. Tekken VII"
                                    className="w-full bg-black/40 rounded-[22px] px-8 py-6 text-white outline-none transition-all font-black uppercase text-center tracking-widest text-lg border-none shadow-inner"
                                    value={newProfileName} onChange={(e) => setNewProfileName(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-5">
                                <button onClick={() => setShowCreateModal(false)} className="py-5 bg-gray-900/50 text-gray-500 font-bold rounded-[22px] transition-all uppercase text-[10px] tracking-widest">Abort</button>
                                <button onClick={handleCreate} className="py-5 bg-cyan-600 hover:bg-cyan-500 text-white font-black rounded-[22px] transition-all uppercase text-[10px] tracking-widest shadow-xl shadow-cyan-900/20">Establish</button>
                            </div>
                        </motion.div>
                    </div>
                )}

                {showSwitchConfirm && (
                    <div className="fixed inset-0 z-[200] bg-black/95 backdrop-blur-3xl flex items-center justify-center p-4 text-center">
                        <motion.div initial={{ y: 20 }} animate={{ y: 0 }} className="p-14 rounded-[4rem] max-w-sm premium-glass border-none">
                            <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-8" />
                            <h3 className="text-3xl font-black text-white mb-6 uppercase tracking-tighter">System Lock</h3>
                            <p className="text-gray-500 text-[11px] mb-12 uppercase tracking-widest font-bold leading-relaxed opacity-60">Engine processing active. Procedural swap will reset neural cache. Proceed?</p>
                            <div className="flex flex-col gap-4">
                                <button onClick={confirmSwitch} className="w-full py-5 bg-red-600 hover:bg-red-500 text-white rounded-[24px] font-black uppercase text-[10px] tracking-widest transition-all">Force Reset</button>
                                <button onClick={() => setShowSwitchConfirm(null)} className="w-full py-5 bg-gray-900 text-gray-600 rounded-[24px] font-bold uppercase text-[10px] tracking-widest">Abort</button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}

function ProfileCard({ profile, isActive, onActivate, onClone, onDelete, onEdit, onSettings }: any) {
    return (
        <motion.div
            whileHover={{ y: -4, scale: 1.01 }}
            className={`relative w-[440px] bg-gray-950/60 rounded-[2.5rem] overflow-hidden transition-all duration-500 premium-glass border-none ${isActive ? 'card-active' : 'hover:shadow-[0_20px_50px_rgba(0,0,0,0.4)]'
                }`}
            style={{
                boxShadow: isActive
                    ? '0 0 50px rgba(6, 182, 212, 0.3), inset 0 0 0 1px rgba(6,182,212,0.5)'
                    : 'inset 0 1px 0 rgba(255,255,255,0.04), 0 15px 40px rgba(0,0,0,0.4)'
            }}
        >
            {/* HUD Body */}
            <div className="p-9 relative z-10">
                <div className="flex items-start justify-between mb-8">
                    <div className="flex items-center gap-5">
                        <div className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-all bg-black/40 premium-glass ${isActive ? 'text-cyan-400 drop-shadow-[0_0_10px_rgba(6,182,212,0.6)]' : 'text-gray-800'
                            }`}>
                            {profile.category === 'Racing' ? <Car className="w-9 h-9" /> : <Gamepad2 className="w-9 h-9" />}
                        </div>
                        <div className="space-y-1">
                            <h3 className="text-2xl font-black text-white tracking-tighter leading-none uppercase">{profile.name}</h3>
                            <div className="flex items-center gap-2">
                                <span className="text-[11px] font-bold text-gray-500 uppercase tracking-widest">{profile.category || 'Fighting'}</span>
                                <span className="text-[11px] font-bold text-gray-800">/</span>
                                <span className="text-[11px] font-bold text-gray-500 uppercase tracking-widest">{profile.isOfficial ? 'OS: Native' : 'Custom Build'}</span>
                            </div>
                        </div>
                    </div>

                    {isActive && (
                        <div className="flex items-center gap-1.5 px-3 py-1 bg-cyan-500/10 rounded-full ring-1 ring-cyan-500/30 premium-glass">
                            <Sparkles className="w-3.5 h-3.5 text-cyan-400 fill-cyan-400" />
                            <span className="text-[9px] font-black text-cyan-400 uppercase tracking-widest">Live</span>
                        </div>
                    )}
                </div>

                {/* Mapping Surface */}
                <div className="flex flex-wrap gap-4 mb-10 overflow-hidden">
                    {profile.mappings.slice(0, 6).map((m: any) => (
                        <div key={m.id} className="flex items-center gap-2.5 bg-black/20 rounded-xl p-1 pr-4 transition-all hover:bg-white/5 group/pill">
                            <div className="w-9 h-8 flex items-center justify-center bg-gray-900 rounded-lg text-[11px] font-black text-cyan-400 border border-white/5 transition-all group-hover/pill:neon-glow">
                                {m.key}
                            </div>
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest group-hover/pill:text-white transition-colors capitalize">{m.name}</span>
                        </div>
                    ))}
                    {profile.mappings.length > 4 && (
                        <div className="flex items-center justify-center px-4 py-2 text-[9px] font-black text-gray-700 uppercase tracking-widest italic opacity-40">
                            + {profile.mappings.length - 4} DATA NODES
                        </div>
                    )}
                    {profile.mappings.length === 0 && (
                        <div className="w-full py-4 text-center text-[10px] text-gray-800 font-bold uppercase tracking-widest opacity-30 italic">No Registry Data</div>
                    )}
                </div>
            </div>

            {/* Active Bar Footer */}
            {isActive ? (
                <div className="w-full py-6 bg-gradient-to-r from-cyan-600/50 via-cyan-500/40 to-cyan-600/50 flex items-center justify-center gap-4 relative">
                    <div className="absolute inset-0 bg-white/5 backdrop-blur-sm" />
                    <div className="w-[1px] h-full absolute left-0 bg-cyan-500/50" />
                    <div className="w-[1px] h-full absolute right-0 bg-cyan-500/50" />

                    <div className="relative z-10 flex items-center gap-4">
                        <div className="w-6 h-6 rounded-full bg-transparent border-2 border-white flex items-center justify-center shadow-[0_0_15px_rgba(255,255,255,0.4)]">
                            <CheckCircle className="w-3.5 h-3.5 text-white" />
                        </div>
                        <span className="text-[11px] font-black text-white uppercase tracking-[0.2em] drop-shadow-md">Active System</span>
                    </div>

                    <div className="absolute right-6 opacity-30">
                        <Target className="w-5 h-5 text-white" />
                    </div>
                </div>
            ) : (
                <div className="p-9 pt-0 flex items-center gap-4">
                    <button
                        onClick={onActivate}
                        className="flex-1 py-4.5 bg-gray-900 border border-white/5 hover:bg-white text-gray-500 hover:text-black font-black text-[10px] uppercase tracking-[0.3em] rounded-2xl transition-all shadow-xl group/btn overflow-hidden relative"
                    >
                        <div className="absolute inset-0 bg-cyan-400 translate-y-full group-hover/btn:translate-y-0 transition-transform duration-300" />
                        <span className="relative z-10">Launch Module</span>
                    </button>
                    <div className="flex items-center gap-3">
                        {profile.isOfficial ? (
                            <div className="flex gap-3">
                                <button onClick={onSettings} className="p-4.5 bg-black/40 rounded-2xl text-gray-700 hover:text-cyan-400 transition-all shadow-inner"><Settings2 className="w-5 h-5" /></button>
                                <button onClick={onClone} className="p-4.5 bg-black/40 rounded-2xl text-gray-700 hover:text-white transition-all shadow-inner"><Copy className="w-5 h-5" /></button>
                            </div>
                        ) : (
                            <div className="flex gap-3">
                                <button onClick={onSettings} className="p-4.5 bg-black/40 rounded-2xl text-gray-700 hover:text-cyan-400 transition-all shadow-inner"><Settings2 className="w-5 h-5" /></button>
                                <button onClick={onEdit} className="p-4.5 bg-black/40 rounded-2xl text-gray-700 hover:text-cyan-400 transition-all shadow-inner"><Edit3 className="w-5 h-5" /></button>
                                <button onClick={onDelete} className="p-4.5 bg-black/40 rounded-2xl text-gray-700 hover:text-red-500 transition-all shadow-inner"><Trash2 className="w-5 h-5" /></button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </motion.div>
    );
}
