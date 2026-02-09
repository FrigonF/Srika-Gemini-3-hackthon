import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, TrendingUp, Target } from 'lucide-react';
import { useSrika } from '../context/SrikaContext';
import { GeminiService, CoachingFeedback } from '../managers/GeminiService';

export function CoachingPanel() {
    const { activeIntents } = useSrika();
    const [feedback, setFeedback] = useState<CoachingFeedback | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const isPunching = activeIntents.includes('U');

    // Trigger analysis when punch finishes
    useEffect(() => {
        if (isPunching) {
            // We could collect data here
        } else {
            // Punch might have just finished
            // For the demo, we'll trigger a mock analysis every few punches or randomly
            if (Math.random() > 0.7) {
                triggerAnalysis();
            }
        }
    }, [isPunching]);

    const triggerAnalysis = async () => {
        if (isAnalyzing) return;
        setIsAnalyzing(true);

        try {
            const result = await GeminiService.analyzePunch({
                speed: 0.8 + Math.random() * 0.2,
                extension: 0.9 + Math.random() * 0.1,
                timing: 0.95
            });
            setFeedback(result);
        } catch (e) {
            console.error('Coaching failed:', e);
        } finally {
            setIsAnalyzing(false);
        }
    };

    return (
        <div className="flex flex-col h-full bg-white/[0.02] backdrop-blur-3xl rounded-2xl border border-white/10 overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-white/10 bg-gradient-to-r from-purple-500/10 to-transparent flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-400" />
                <span className="text-xs font-black uppercase tracking-widest text-purple-300">Gemini Pro Coaching</span>
            </div>

            <div className="flex-1 p-4 flex flex-col gap-4 overflow-y-auto scrollbar-hide">
                <AnimatePresence mode="wait">
                    {feedback ? (
                        <motion.div
                            key={feedback.text}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="space-y-4"
                        >
                            {/* Main Feedback */}
                            <div className="bg-white/[0.03] p-4 rounded-xl border border-white/10 shadow-inner">
                                <p className="text-sm font-medium leading-relaxed text-gray-200">
                                    {feedback.text}
                                </p>
                            </div>

                            {/* Stats Grid */}
                            <div className="grid grid-cols-2 gap-3">
                                <div className="bg-white/[0.02] p-3 rounded-xl border border-white/5 flex flex-col gap-1">
                                    <div className="flex items-center gap-1.5 opacity-60">
                                        <TrendingUp className="w-3 h-3 text-cyan-400" />
                                        <span className="text-[9px] font-bold uppercase tracking-wider">Score</span>
                                    </div>
                                    <span className="text-sm font-black text-cyan-400">{feedback.score}/100</span>
                                </div>
                                <div className="bg-white/[0.02] p-3 rounded-xl border border-white/5 flex flex-col gap-1">
                                    <div className="flex items-center gap-1.5 opacity-60">
                                        <Target className="w-3 h-3 text-emerald-400" />
                                        <span className="text-[9px] font-bold uppercase tracking-wider">Quality</span>
                                    </div>
                                    <span className="text-sm font-black text-emerald-400">Elite</span>
                                </div>
                            </div>

                            {/* Tips Section */}
                            <div className="space-y-2">
                                <span className="text-[9px] font-black uppercase tracking-[0.2em] text-gray-500 ml-1">Pro Tips</span>
                                {feedback.tips.map((tip, i) => (
                                    <motion.div
                                        key={i}
                                        initial={{ opacity: 0, x: -10 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: i * 0.1 }}
                                        className="flex items-center gap-2 bg-purple-500/5 px-3 py-2 rounded-lg border border-purple-500/10"
                                    >
                                        <div className="w-1 h-1 rounded-full bg-purple-400" />
                                        <span className="text-[11px] text-gray-400 font-medium">{tip}</span>
                                    </motion.div>
                                ))}
                            </div>
                        </motion.div>
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center opacity-40 gap-3 grayscale">
                            <div className="w-12 h-12 rounded-2xl border-2 border-dashed border-gray-500 flex items-center justify-center">
                                <Target className="w-6 h-6" />
                            </div>
                            <p className="text-[10px] font-black uppercase tracking-widest text-center">
                                Execute a Punch<br />to begin coaching
                            </p>
                        </div>
                    )}
                </AnimatePresence>
            </div>

            {isAnalyzing && (
                <div className="px-4 py-2 bg-purple-500/20 flex items-center justify-center gap-2">
                    <div className="w-2 h-2 bg-purple-400 rounded-full animate-pulse" />
                    <span className="text-[10px] font-black uppercase tracking-widest text-purple-300">Gemini is thinking...</span>
                </div>
            )}
        </div>
    );
}
