import { useState } from 'react';
import { Minimize2, Maximize2, X, Camera, Activity, Power, ShieldAlert } from 'lucide-react';
import { VerticalTaskBar, PageType } from './VerticalTaskBar';
import { HomeDashboard } from '../components/HomeDashboard';
import { useSrika } from '../context/SrikaContext';
import { useEngine } from '../context/EngineContext';

export function MainScreen() {
  const [activePage, setActivePage] = useState<PageType>('dashboard');
  const context = useSrika();
  const { engineMode, setEngineMode, emergencyStop } = useEngine();

  const renderPage = () => {
    return <HomeDashboard onNavigate={(screen) => console.log('Nav:', screen)} />;
  };

  return (
    <div className="w-full h-screen flex flex-col bg-[#0f172a] bg-linear-to-tr from-white/[0.02] via-transparent to-blue-500/[0.05] relative overflow-hidden text-white font-sans">
      {/* Subdued Professional Lighting */}
      <div className="absolute top-[-10%] left-[-5%] w-[40%] h-[40%] bg-blue-400/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-[-5%] right-[0%] w-[30%] h-[30%] bg-indigo-400/5 rounded-full blur-[80px] pointer-events-none" />

      {/* Top Application Bar */}
      <div
        className="h-12 bg-white/[0.03] backdrop-blur-[80px] border-b border-white/10 flex items-center justify-between px-4 shrink-0 relative z-[100] shadow-2xl"
        style={{ WebkitAppRegion: 'drag' } as any}
      >
        {/* Left: Status + Profiles */}
        <div className="flex items-center gap-3" style={{ WebkitAppRegion: 'no-drag' } as any}>
          <div className="flex items-center gap-2 px-1 py-1 transition-opacity">
            <Camera className={`w-3.5 h-3.5 ${context.cameraConnected ? 'text-emerald-400' : 'text-gray-500'}`} strokeWidth={2.5} />
            <span className="font-bold tracking-tight uppercase" style={{ fontSize: '11px', color: context.cameraConnected ? '#34d399' : '#6b7280' }}>
              {context.cameraConnected ? 'Connected' : 'Disconnected'}
            </span>
          </div>

          <div className="flex items-center gap-2 px-1 py-1 transition-opacity">
            <Activity className={`w-3.5 h-3.5 ${engineMode === 'ACTIVE' ? 'text-cyan-400' : 'text-gray-500'}`} strokeWidth={2.5} />
            <span className="font-bold tracking-tight uppercase text-gray-400" style={{ fontSize: '11px' }}>
              {engineMode}
            </span>
          </div>

        </div>

        {/* Right: Controls + Windows */}
        <div className="flex items-center gap-4" style={{ WebkitAppRegion: 'no-drag' } as any}>
          {/* Functional Buttons */}
          <div className="flex items-center gap-2 px-2 py-1 bg-black/20 rounded-xl border border-white/5">
            <button
              onClick={() => {
                if (engineMode === 'IDLE' || engineMode === 'EMERGENCY_STOP') {
                  setEngineMode('ACTIVE');
                } else {
                  setEngineMode('IDLE');
                }
              }}
              className={`flex items-center gap-2 px-3 py-1 rounded-lg font-bold transition-all ${engineMode === 'ACTIVE'
                ? 'bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20'
                : 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20'
                }`}
              style={{ fontSize: '12px' }}
            >
              <Power className="w-3.5 h-3.5" strokeWidth={2.5} />
              <span>{engineMode === 'ACTIVE' ? 'STOP' : 'START'}</span>
            </button>

            <button
              onClick={emergencyStop}
              className="flex items-center gap-2 px-3 py-1 rounded-lg border border-gray-800 text-gray-500 hover:bg-red-900/20 hover:border-red-900/30 hover:text-red-400 transition-all font-bold"
              style={{ fontSize: '12px' }}
            >
              <ShieldAlert className="w-3.5 h-3.5" strokeWidth={2.5} />
              <span>ESTOP</span>
            </button>

            <button
              onClick={() => context.setIsMirrored(!context.isMirrored)}
              className={`flex items-center gap-2 px-3 py-1 rounded-lg border font-bold transition-all ${context.isMirrored
                ? 'bg-blue-500/10 border-blue-500/30 text-blue-400'
                : 'border-gray-800 text-gray-500 hover:bg-gray-800/30'
                }`}
              style={{ fontSize: '12px' }}
            >
              <Activity className="w-3.5 h-3.5" strokeWidth={2.5} />
              <span>MIRROR</span>
            </button>
          </div>

          {/* Window controls - Interactive balanced icons */}
          <div className="flex items-center gap-0.5 ml-1">
            <button
              onClick={() => window.electronAPI?.minimize()}
              className="w-6.5 h-6.5 flex items-center justify-center rounded-md hover:bg-white/5 active:scale-90 transition-all group"
            >
              <Minimize2 className="w-3 h-3 text-gray-500 group-hover:text-white" />
            </button>
            <button
              onClick={() => window.electronAPI?.maximize()}
              className="w-6.5 h-6.5 flex items-center justify-center rounded-md hover:bg-white/5 active:scale-90 transition-all group"
            >
              <Maximize2 className="w-3 h-3 text-gray-500 group-hover:text-white" />
            </button>
            <button
              onClick={() => window.electronAPI?.close()}
              className="w-6.5 h-6.5 flex items-center justify-center rounded-md hover:bg-rose-500/10 active:scale-90 transition-all group"
            >
              <X className="w-3.5 h-3.5 text-gray-500 group-hover:text-rose-500" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Vertical Task Bar */}
        <VerticalTaskBar
          activePage={activePage}
          onPageChange={setActivePage}
        />

        {/* Page Content */}
        <div className="flex-1 overflow-hidden relative">
          {renderPage()}
        </div>
      </div>
    </div >
  );
}
