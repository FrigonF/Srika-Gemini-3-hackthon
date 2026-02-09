import type { NormalizedLandmarkList } from '@mediapipe/pose';
import type { NormalizedLandmarkList as HandLandmarkList } from '@mediapipe/hands';
import { SystemState } from '../context/SrikaContext';
import { InputController } from './InputController';
import { ProfileManager } from '../managers/ProfileManager';

// Control Intents (Abstract Gesture IDs)
export type VirtualControl =
    'JUMP' | 'LEFT' | 'RIGHT' | 'CROUCH' | 'PUNCH_U' | 'STRIKE_I' | 'GUARD' | 'RAGE' | // Tekken descriptive
    'ACCEL' | 'STEER_L' | 'STEER_R' | 'BRAKE' | 'NITRO' | 'DRIFT' | // Racing descriptive
    'U' | 'I' | 'K' | 'J' | 'P' | ';' | 'W' | 'A' | 'S' | 'D' | 'SPACE' | null; // Compatibility

export interface DetectionResult {
    intents: VirtualControl[];  // All detected controls
    confidence: number;         // Average/Max confidence
    state: SystemState;         // IDLE, TRACKING, etc.
    debug?: string;             // Reason for detection
}

class GestureEngine {
    constructor() {
        if (window.electronAPI?.onSidecarAction) {
            window.electronAPI.onSidecarAction((tokens: string[]) => {
                const now = Date.now();
                tokens.forEach(t => {
                    // Validation Interception
                    if (t.startsWith('REJECT:')) {
                        const reason = t.split(':')[1];
                        window.dispatchEvent(new CustomEvent('srika-move-validation', {
                            detail: { status: 'REJECTED', reason, timestamp: now }
                        }));
                        return; // Done
                    }

                    // Map back to internal VirtualControl
                    let key: VirtualControl = null;
                    if (t.includes(':')) {
                        key = t as VirtualControl;
                    } else {
                        key = t.toUpperCase() as VirtualControl;
                    }

                    if (key) {
                        this.sidecarIntents[key] = now;
                        // For official moves (u, i, j, k), they are ACCEPTED
                        if (['U', 'I', 'J', 'K'].includes(key as string)) {
                            window.dispatchEvent(new CustomEvent('srika-move-validation', {
                                detail: { status: 'ACCEPTED', action: key, timestamp: now }
                            }));
                        }
                    }
                });
            });
        }

        // 2. Clear state on profile switch
        window.addEventListener('srika-active-profile-changed', () => {
            console.log('[GestureEngine] Profile switch detected, resetting internal state.');
            this.reset();
        });
    }

    private confidenceDebt: Record<string, number> = {};
    private sidecarIntents: Record<string, number> = {}; // Action -> Timestamp

    // --- ACTION PIPELINE STATE ---
    private actionStates: Record<string, {
        stableFrames: number;
        cooldownExits: number; // Frames remaining in cooldown
        isTriggered: boolean;  // True if currently inside the "Hold" phase after trigger
        lastActiveTime: number; // Timestamp of last raw detection
    }> = {};

    // Pipeline Config (ZERO LATENCY REBUILD)
    private readonly MIN_STABLE_FRAMES = 1;  // Instant trigger
    private readonly ACTION_COOLDOWN = 1;    // No artificial gap
    private readonly PERSISTENCE_DURATION = 15;

    // Action Categories (CONTROLLER NATIVE REBUILD)
    private readonly DISCRETE_ACTIONS = ['U', 'I', 'J', 'K', 'P', 'ACCEL', 'BRAKE', 'NITRO'];
    private readonly CONTINUOUS_ACTIONS = [];

    // Configuration
    private readonly CONFIDENCE_THRESHOLD = 65;
    private readonly MAX_DEBT = 40;
    private readonly DEBT_PENALTY = 5;
    private readonly DEBT_RECOVERY = 2;
    private readonly DEBT_DECAY = 0.5;

    public setMode(mode: string) { // Fixed input type
        if (mode !== 'ACTIVE') this.reset();
    }

    /**
     * Main detection loop
     */
    public process(
        poseLandmarks: NormalizedLandmarkList | null,
        handLandmarks?: HandLandmarkList[],
        handedness?: any[]
    ): DetectionResult {
        if (!poseLandmarks || poseLandmarks.length === 0) {
            this.reset();
            return { intents: [], confidence: 0, state: 'IDLE', debug: 'No landmarks' };
        }

        // Decay Debt
        for (const key in this.confidenceDebt) {
            if (this.confidenceDebt[key] > 0) {
                this.confidenceDebt[key] = Math.max(0, this.confidenceDebt[key] - this.DEBT_DECAY);
            }
        }

        const activeProfile = ProfileManager.getActive();
        let detection: DetectionResult; // Fixed type

        if (activeProfile?.isOfficial) {
            // REDIRECTION: Logic now lives in sidecar presets for all official modules
            InputController.sendRawLandmarks(poseLandmarks, handLandmarks, handedness);

            // Collect recent sidecar intents (last 150ms for racing/fighting smoothness)
            const now = Date.now();
            const sidecarActive = Object.keys(this.sidecarIntents).filter(key =>
                (now - this.sidecarIntents[key]) < 150
            ) as VirtualControl[];

            detection = {
                intents: sidecarActive,
                confidence: 90,
                state: 'TRACKING',
                debug: `Sidecar [${activeProfile.name}]: ${sidecarActive.join(',')}`
            };
        } else {
            // DETECT RAW -> PIPELINE -> FINAL (Default/Custom Fighting Profiles)
            const rawDetection = this.detectFightingRaw(poseLandmarks);
            const filteredIntents = this.runActionPipeline(rawDetection.intents);

            detection = {
                ...rawDetection,
                intents: filteredIntents
            };
        }

        // Apply Confidence Debt Logic
        const validatedIntents: VirtualControl[] = [];
        let maxConf = 0;

        detection.intents.forEach(key => {
            if (!key) return;
            // Pipeline already handles stability, so we can relax debt logic for Fighting
            // Or keep it as a secondary safety. Let's keep it but trust the pipeline more.

            const debt = this.confidenceDebt[key as string] || 0;
            const effectiveScore = 85 - debt;

            if (effectiveScore > this.CONFIDENCE_THRESHOLD) {
                validatedIntents.push(key);
                maxConf = Math.max(maxConf, effectiveScore);
                this.confidenceDebt[key as string] = Math.max(0, debt - this.DEBT_RECOVERY);
            } else {
                this.confidenceDebt[key as string] = Math.min(this.MAX_DEBT, debt + this.DEBT_PENALTY);
            }
        });

        // Sync Native Input
        InputController.sync(validatedIntents as string[]);

        return {
            intents: validatedIntents,
            confidence: Math.round(maxConf || detection.confidence),
            state: validatedIntents.length > 0 ? 'READY' : 'TRACKING',
            debug: detection.debug
        };
    }

    // --- PIPELINE LOGIC (3-STAGE) ---
    private runActionPipeline(rawIntents: VirtualControl[]): VirtualControl[] {
        const output: VirtualControl[] = [];
        const rawSet = new Set(rawIntents);

        // Initialize Detectable Actions Union
        const allTracked = [...this.DISCRETE_ACTIONS, ...this.CONTINUOUS_ACTIONS];

        // --- STAGE 1: STABILITY GATE + PERSISTENCE ---
        const now = Date.now();

        // We must update state for ALL tracked actions, present or not
        allTracked.forEach(action => {
            if (!this.actionStates[action]) {
                this.actionStates[action] = {
                    stableFrames: 0,
                    cooldownExits: 0,
                    isTriggered: false,
                    lastActiveTime: 0
                };
            }
            const state = this.actionStates[action];

            // Cooldown Decay
            if (state.cooldownExits > 0) state.cooldownExits--;

            const isRawPresent = rawSet.has(action as VirtualControl);

            if (isRawPresent) {
                state.lastActiveTime = now;
                state.stableFrames++;
            } else {
                // SIGNAL LOST - CHECK PERSISTENCE
                const timeSinceActive = now - state.lastActiveTime; // NaN safe? lastActiveTime init 0.
                const isPersisting = (timeSinceActive < this.PERSISTENCE_DURATION) && (state.stableFrames > 0);

                if (isPersisting) {
                    // HOLD STATE (Phantom Presence)
                    // We do NOT increment stableFrames (don't make it "more stable"),
                    // but we do NOT reset it.
                    // Effectively, it stays "stable enough".
                } else {
                    // TRUE LOSS (Expired)
                    if (state.isTriggered) {
                        // Valid exit from a triggered state -> Enter Cooldown
                        state.cooldownExits = this.ACTION_COOLDOWN;
                    }
                    state.stableFrames = 0;
                    state.isTriggered = false; // Reset trigger state
                }
            }
        });

        // Identify Stable Candidates
        const stableCandidates = allTracked.filter(action =>
            this.actionStates[action].stableFrames >= this.MIN_STABLE_FRAMES
        );

        // --- STAGE 2: PROCESS ACTIONS ---
        // Pass Movement Through
        (stableCandidates as string[]).filter(a => (this.CONTINUOUS_ACTIONS as string[]).includes(a))
            .forEach(m => output.push(m as VirtualControl));

        // Process Discrete Action Lifecycle
        stableCandidates.filter(a => this.DISCRETE_ACTIONS.includes(a)).forEach(action => {
            const state = this.actionStates[action];

            // EDGE TRIGGER LOGIC
            // Can only trigger if NOT in cooldown AND NOT already triggered
            if (state.cooldownExits === 0 && !state.isTriggered) {
                output.push(action as VirtualControl);
                state.isTriggered = true; // Mark as fired
                state.cooldownExits = this.ACTION_COOLDOWN;
            }

            // FORCE RESET: If triggered and held > 300ms (approx 18 frames at 60fps), reset
            // This allows re-triggering and prevents sticking.
            if (state.isTriggered && state.stableFrames > 20) {
                state.isTriggered = false;
                state.stableFrames = 0;
                state.cooldownExits = 5; // Short cooldown before next
            }
        });

        return output;
    }

    // --- FIGHTING LOGIC (PORTED TO SIDECAR) ---
    private detectFightingRaw(_landmarks: NormalizedLandmarkList): DetectionResult {
        // Generic implementation - Presets use Sidecar
        return {
            intents: [],
            confidence: 0,
            state: 'IDLE',
            debug: 'Local detection disabled - using Sidecar Preset'
        };
    }

    // --- HELPERS ---

    public reset() {
        this.sidecarIntents = {};
        this.confidenceDebt = {};
        this.actionStates = {};
    }
}

export const gestureEngine = new GestureEngine();
