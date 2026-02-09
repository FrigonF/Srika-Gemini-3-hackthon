import { createContext, useContext, useState, useEffect, useRef, ReactNode, useCallback } from 'react';
import { InputController } from '../engine/InputController';
import { CalibrationManager } from '../managers/CalibrationManager';
import { ProfileManager } from '../managers/ProfileManager';

// 1. Types
export type EngineMode = 'IDLE' | 'TRAINING' | 'ACTIVE' | 'EMERGENCY_STOP' | 'CALIBRATION';
export type CameraState = 'OFF' | 'ON' | 'ERROR';
export type CalibrationStatus = 'UNSET' | 'VALID' | 'INVALID';

interface EngineContextType {
    engineMode: EngineMode;
    cameraState: CameraState;
    calibrationStatus: CalibrationStatus;

    // Actions
    setEngineMode: (mode: EngineMode) => void;
    emergencyStop: () => void;
    setCalibrationStatus: (status: CalibrationStatus) => void;

    // Training State
    trainingActionId: string | null;
    startTraining: (actionId: string) => void;
    cancelTraining: () => void;

    // Errors
    lastError: string | null;
}

const EngineContext = createContext<EngineContextType | null>(null);

export const useEngine = () => {
    const context = useContext(EngineContext);
    if (!context) throw new Error('useEngine must be used within an EngineProvider');
    return context;
};

interface EngineProviderProps {
    children: ReactNode;
}

export function EngineProvider({ children }: EngineProviderProps) {
    // State
    const [engineMode, _setEngineMode] = useState<EngineMode>('IDLE');
    const [cameraState, setCameraState] = useState<CameraState>('OFF');
    const [calibrationStatus, _setCalibrationStatus] = useState<CalibrationStatus>('UNSET');
    const [lastError, setLastError] = useState<string | null>(null);

    // Sync Ref for synchronous checks (fixes closure bug in rapid transitions)
    const calibrationStatusRef = useRef<CalibrationStatus>('UNSET');
    const setCalibrationStatus = useCallback((status: CalibrationStatus) => {
        calibrationStatusRef.current = status;
        _setCalibrationStatus(status);
    }, []);

    // --- INVARIANT LOGIC ---

    // Transition Handler
    const setEngineMode = useCallback((newMode: EngineMode) => {
        console.log(`[Engine] Transition request: ${engineMode} -> ${newMode} (Calibration: ${calibrationStatusRef.current})`);

        // 1. ESTOP is a trap state
        if (engineMode === 'EMERGENCY_STOP' && newMode !== 'IDLE') {
            console.warn('[Engine] Blocked: Can only transition from ESTOP to IDLE.');
            return;
        }

        // 2. ACTIVE Requires VALID Calibration (Sync check via ref)
        if (newMode === 'ACTIVE' && calibrationStatusRef.current !== 'VALID') {
            console.warn('[Engine] Blocked: ACTIVE mode requires VALID calibration.');
            setLastError('Calibration required before starting');
            return;
        }

        // 3. SAFETY LATCH (Synchronous)
        // ONLY Allow input in ACTIVE mode
        if (newMode === 'ACTIVE') {
            InputController.setInputAllowed(true);
        } else {
            InputController.setInputAllowed(false);
        }

        // 4. Apply Mode
        _setEngineMode(newMode);

        // 5. Enforce Camera Invariants
        if (newMode === 'IDLE' || newMode === 'EMERGENCY_STOP') {
            setCameraState('OFF');
        } else {
            // TRAINING, ACTIVE, CALIBRATION -> ON
            setCameraState('ON');
        }

    }, [engineMode, calibrationStatus]);

    // Emergency Stop
    const emergencyStop = useCallback(() => {
        console.error('[Engine] !!! EMERGENCY STOP TRIGGERED !!!');

        // 1. LOCK INPUTS (Immediate O(1))
        InputController.setInputAllowed(false);

        // 2. HARDWARE STOP (Critical path: Bridge)
        InputController.emergencyStop();

        // 3. State & UI Updates
        _setEngineMode('EMERGENCY_STOP');
        setCameraState('OFF');
    }, []);


    // --- MOUNT/UNMOUNT LIFECYCLE ---
    useEffect(() => {
        // Startup Guarantee: IDLE & Camera OFF
        setEngineMode('IDLE');

        // Setup Safety Listeners (Flaw 3)
        if ((window as any).electronAPI) {
            (window as any).electronAPI.onEmergencyStop(() => {
                console.error('[Engine] Shortcut triggered Emergency Stop');
                emergencyStop();
            });
        }

        // Init Data Managers
        const setup = async () => {
            // HACK: Auto-verify as Developer
            if (window.electronAPI) {
                console.log('[Engine] Sending DEV_TOKEN verification...');
                window.electronAPI.triggerKey('CMD:VERIFY:DEV_TOKEN');
            }

            await ProfileManager.init();
            const isValid = CalibrationManager.load();
            const initialStatus = isValid ? 'VALID' : 'INVALID';
            calibrationStatusRef.current = initialStatus;
            _setCalibrationStatus(initialStatus);

            // Dispatch event to notify listeners (like GamePresetsPage) that profiles are ready
            window.dispatchEvent(new CustomEvent('srika-profiles-ready'));
        };

        setup();

        return () => {
            if (window.electronAPI) {
                window.electronAPI.triggerKey('idle');
            }
        };
    }, [emergencyStop]);


    const [trainingActionId, setTrainingActionId] = useState<string | null>(null);

    const startTraining = useCallback((actionId: string) => {
        setTrainingActionId(actionId);
        setEngineMode('TRAINING');
    }, [setEngineMode]);

    const cancelTraining = useCallback(() => {
        setTrainingActionId(null);
        setEngineMode('IDLE');
    }, [setEngineMode]);

    return (
        <EngineContext.Provider value={{
            engineMode,
            cameraState,
            calibrationStatus,
            setEngineMode,
            emergencyStop,
            setCalibrationStatus,
            lastError,
            trainingActionId,
            startTraining,
            cancelTraining
        }}>
            {children}
        </EngineContext.Provider>
    );
}
