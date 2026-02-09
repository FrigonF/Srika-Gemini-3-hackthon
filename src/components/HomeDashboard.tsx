import { LiveCameraPanel } from '../components_legacy/LiveCameraPanel';
import { GestureDisplay } from '../components_legacy/GestureDisplay';
import { MovesExecutedPanel } from '../components_legacy/MovesExecutedPanel';
import { useSrika } from '../context/SrikaContext';
import { PageType } from '../components_legacy/VerticalTaskBar';
import { CoachingPanel } from './CoachingPanel';
import { ResultOverlay } from './ResultOverlay';

interface HomeDashboardProps {
  onNavigate: (screen: PageType) => void;
}

export function HomeDashboard({ }: HomeDashboardProps) {
  const { fps, latencyMs, confidence, activeIntents } = useSrika();
  const isPunching = activeIntents.length > 0; // Show glow for any intent now

  return (
    <div className="h-full w-full bg-transparent p-4 flex gap-4 overflow-hidden">
      {/* Camera Section - Takes ALL available space */}
      <div className="flex-1 flex flex-col min-h-0 min-w-0">
        <div className={`flex-1 bg-gradient-to-br from-cyan-500/10 to-blue-500/5 backdrop-blur-3xl rounded-2xl border transition-all duration-200 p-2 overflow-hidden ${isPunching
          ? 'border-cyan-400 shadow-[0_0_80px_rgba(34,211,238,0.3)]'
          : 'border-white/10 shadow-[0_0_50px_rgba(6,182,212,0.15)]'
          }`}>
          <div className="h-full relative bg-transparent rounded-xl overflow-hidden">
            <LiveCameraPanel />
            <ResultOverlay />
          </div>
        </div>
      </div>

      {/* Right Panel - FIXED WIDTH (Compact) */}
      <div className="w-80 flex flex-col gap-3 min-h-0 shrink-0">

        {/* Gemini Coaching - PROMINENT */}
        <div className="flex-1 min-h-0">
          <CoachingPanel />
        </div>

        {/* Current Action */}
        <div className="shrink-0">
          <h3 className="font-bold uppercase tracking-wider text-gray-500/60 mb-2" style={{ fontSize: '11px' }}>Movement Sensor</h3>
          <GestureDisplay />
        </div>

        {/* Performance (Compact) */}
        <div className="shrink-0 bg-white/[0.02] backdrop-blur-3xl rounded-xl border border-white/10 p-3 flex justify-around">
          <div className="flex flex-col items-center">
            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">FPS</span>
            <span className="text-xs font-black text-cyan-400">{fps}</span>
          </div>
          <div className="flex flex-col items-center border-l border-white/5 pl-4">
            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Latency</span>
            <span className="text-xs font-black text-emerald-400">{Math.round(latencyMs)}ms</span>
          </div>
          <div className="flex flex-col items-center border-l border-white/5 pl-4">
            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Confidence</span>
            <span className="text-xs font-black text-amber-400">{Math.round(confidence)}%</span>
          </div>
        </div>

        {/* Recent Moves */}
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <h3 className="font-bold uppercase tracking-wider text-gray-500 mb-2" style={{ fontSize: '14px' }}>Recent Moves</h3>
          <div className="flex-1 bg-gradient-to-br from-purple-500/10 to-indigo-500/5 backdrop-blur-3xl rounded-2xl border border-purple-500/30 p-2 overflow-hidden shadow-[0_0_40px_rgba(168,85,247,0.1)]">
            <MovesExecutedPanel />
          </div>
        </div>
      </div>
    </div>
  );
}
