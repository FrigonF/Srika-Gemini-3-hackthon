import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles } from 'lucide-react';
import { GeminiService } from '../services/GeminiService';

interface ValidationResult {
    status: 'ACCEPTED' | 'REJECTED';
    reason?: string;
    action?: string;
    timestamp: number;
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

export function ResultOverlay() {
    const [result, setResult] = useState<ValidationResult | null>(null);
    const [coachingText, setCoachingText] = useState<string | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const abortControllerRef = useRef<AbortController | null>(null);

    useEffect(() => {
        const handleValidation = (e: any) => {
            const detail = e.detail as ValidationResult;

            // Cancel any pending AI requests for a new event
            if (abortControllerRef.current) {
                abortControllerRef.current.abort();
                abortControllerRef.current = null;
            }

            setResult(detail);
            setCoachingText(null);
            setIsAnalyzing(false);

            if (detail.status === 'REJECTED') {
                triggerCoaching(detail);
            }

            // Auto-hide logic
            const timeout = detail.status === 'ACCEPTED' ? 1500 : 7000;
            setTimeout(() => {
                setResult(prev => prev?.timestamp === detail.timestamp ? null : prev);
            }, timeout);
        };

        window.addEventListener('srika-move-validation', handleValidation);
        return () => {
            window.removeEventListener('srika-move-validation', handleValidation);
            if (abortControllerRef.current) abortControllerRef.current.abort();
        };
    }, []);

    const triggerCoaching = async (val: ValidationResult) => {
        const controller = new AbortController();
        abortControllerRef.current = controller;

        // Show "Analyzing..." after a short delay
        const analysisDelay = setTimeout(() => {
            if (!controller.signal.aborted) setIsAnalyzing(true);
        }, 300);

        try {
            const sentence = await GeminiService.getCoachingSentence({
                action: ACTION_NAME_MAP[val.action || ''] || val.action || 'Unknown',
                failureReason: val.reason || 'DEFAULT',
                confidence: 90
            }, controller.signal);

            if (!controller.signal.aborted) {
                console.log("UI APPLYING GEMINI TEXT:", sentence);
                setCoachingText(sentence);
            }
        } catch (e) {
            if ((e as any).name !== 'AbortError') {
                console.error('Coaching overlay AI failure:', e);
            }
        } finally {
            clearTimeout(analysisDelay);
            if (!controller.signal.aborted) {
                setIsAnalyzing(false);
                abortControllerRef.current = null;
            }
        }
    };

    // SYNC TO ELECTRON OVERLAY
    useEffect(() => {
        if ((window as any).electronAPI?.sendToMain) {
            console.log('[ResultOverlay] Syncing to electron overlay:', { result, coachingText, isAnalyzing });
            (window as any).electronAPI.sendToMain('sync-overlay', {
                result,
                coachingText,
                isAnalyzing
            });
        }
    }, [result, coachingText, isAnalyzing]);

    console.log('[ResultOverlay] Rendering with coachingText:', coachingText);

    return (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-[9999]">
            <AnimatePresence mode="wait">
                {result && (
                    <motion.div
                        key={result.timestamp}
                        initial={{ opacity: 0, scale: 0.8, y: 40 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 1.2 }}
                        className="flex flex-col items-center gap-2"
                    >
                        {/* ACTION NAME */}
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="text-4xl font-black text-white uppercase tracking-[0.2em] drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)] mb-2"
                        >
                            {ACTION_NAME_MAP[result.action || ''] || result.action || 'ACTION'}
                        </motion.div>

                        {/* MAIN STATUS BADGE */}
                        <div className={`
                            px-16 py-8 rounded-[40px] border-[12px] shadow-[0_0_150px_rgba(0,0,0,0.8)] flex items-center gap-6
                            ${result.status === 'ACCEPTED'
                                ? 'bg-emerald-600 border-white text-white'
                                : 'bg-rose-600 border-white text-white'}
                        `}>
                            <span className="text-8xl font-black uppercase tracking-tighter leading-none flex items-center gap-4">
                                {result.status === 'ACCEPTED' ? '✅ ACCEPTED' : '❌ REJECTED'}
                            </span>
                        </div>

                        {/* INSTANT HUMAN COACHING -> Gemini Result */}
                        {result.status === 'REJECTED' && (
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="bg-black/90 backdrop-blur-3xl border-2 border-white/20 px-8 py-5 rounded-3xl flex flex-col items-center gap-3 shadow-2xl max-w-2xl mt-6"
                            >
                                <div className="flex flex-col items-center gap-2">
                                    {/* Immediate Short Text (Fallback) or Gemini Result */}
                                    <span className="text-3xl font-black uppercase text-rose-400 drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)] text-center leading-tight">
                                        {coachingText || (result.reason ? (FAILURE_MAP[result.reason] || result.reason) : '')}
                                    </span>

                                    {/* Analyzing Indicator (Only when no result yet) */}
                                    {isAnalyzing && !coachingText && (
                                        <div className="flex items-center gap-3 pt-1">
                                            <div className="flex gap-1.5">
                                                <div className="w-2.5 h-2.5 bg-purple-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
                                                <div className="w-2.5 h-2.5 bg-purple-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
                                                <div className="w-2.5 h-2.5 bg-purple-400 rounded-full animate-bounce" />
                                            </div>
                                            <span className="text-xs font-black uppercase tracking-[0.3em] text-purple-300 ml-1">Analyzing</span>
                                        </div>
                                    )}

                                    {/* AI Sparkle Icon for Result */}
                                    {coachingText && (
                                        <motion.div
                                            initial={{ scale: 0 }}
                                            animate={{ scale: 1 }}
                                            className="pt-2"
                                        >
                                            <Sparkles className="w-5 h-5 text-purple-400" />
                                        </motion.div>
                                    )}
                                </div>
                            </motion.div>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
