import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles } from 'lucide-react';

interface OverlayState {
    result: {
        status: 'ACCEPTED' | 'REJECTED';
        reason?: string;
        action?: string;
        timestamp: number;
    } | null;
    coachingText: string | null;
    isAnalyzing: boolean;
}

const FAILURE_MAP: Record<string, string> = {
    'LOW_ELBOW_EXTENSION': 'Extend your arm more.',
    'LOW_VELOCITY': 'Punch faster.',
    'POOR_STABILITY': 'Hold your position steady.',
    'POOR_PUNCH_DEPTH': 'Punch deeper.',
    'POOR_KICK_SNAP': 'Snap your kick.',
    'DEFAULT': 'Adjust your form.'
};

const ACTION_NAME_MAP: Record<string, string> = {
    'U': 'LEFT_PUNCH',
    'I': 'RIGHT_PUNCH',
    'J': 'LEFT_KICK',
    'K': 'RIGHT_KICK',
    'P': 'GUARD'
};

export function GameOverlay() {
    const [state, setState] = useState<OverlayState>({
        result: null,
        coachingText: null,
        isAnalyzing: false
    });

    useEffect(() => {
        (window as any).electronAPI?.onOverlayUpdate((data: any) => {
            console.log('[GameOverlay] Received overlay update:', data);
            setState(data);
        });
        return () => {
            // Unsubscribe logic if required
        };
    }, []);

    const { result, coachingText, isAnalyzing } = state;

    console.log('[GameOverlay] Rendering. result:', !!result, 'coachingText:', coachingText);

    if (!result) return null;

    return (
        <div className="w-full h-full flex flex-col items-end justify-start p-6 pointer-events-none select-none overflow-hidden">
            <AnimatePresence mode="wait">
                <motion.div
                    key={result.timestamp}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="flex flex-col items-end gap-3 w-full max-w-md"
                >
                    {/* TOP ROW: ACTION NAME & STATUS */}
                    <div className="flex items-center gap-4">
                        <div className="text-xl font-black text-white uppercase tracking-widest drop-shadow-lg">
                            {ACTION_NAME_MAP[result.action || ''] || result.action || 'ACTION'}
                        </div>
                        <div className={`
                            px-4 py-1 rounded-full border-4 shadow-xl
                            ${result.status === 'ACCEPTED'
                                ? 'bg-emerald-600/90 border-white text-white'
                                : 'bg-rose-600/90 border-white text-white'}
                        `}>
                            <span className="text-2xl font-black uppercase tracking-tight">
                                {result.status === 'ACCEPTED' ? 'ACCEPTED' : 'REJECTED'}
                            </span>
                        </div>
                    </div>

                    {/* COACHING / ANALYSIS BOX (Only on rejection or analysis) */}
                    {(result.status === 'REJECTED' || isAnalyzing || coachingText) && (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="bg-black/50 backdrop-blur-xl border-2 border-white/20 px-6 py-3 rounded-2xl flex flex-col items-end gap-2 shadow-2xl text-right"
                        >
                            {/* Immediate Fallback or Gemini Result */}
                            <span className="text-xl font-black uppercase text-rose-400 leading-tight">
                                {coachingText || (result.reason ? (FAILURE_MAP[result.reason] || result.reason) : '')}
                            </span>

                            {/* Analyzing Indicator */}
                            {isAnalyzing && !coachingText && (
                                <div className="flex items-center gap-2 pt-1">
                                    <div className="flex gap-1">
                                        <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
                                        <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
                                        <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" />
                                    </div>
                                    <span className="text-[10px] font-black uppercase tracking-widest text-purple-300">Analyzing</span>
                                </div>
                            )}

                            {coachingText && (
                                <motion.div
                                    initial={{ scale: 0 }}
                                    animate={{ scale: 1 }}
                                    className="pt-1"
                                >
                                    <Sparkles className="w-4 h-4 text-purple-400" />
                                </motion.div>
                            )}
                        </motion.div>
                    )}
                </motion.div>
            </AnimatePresence>
        </div>
    );
}
