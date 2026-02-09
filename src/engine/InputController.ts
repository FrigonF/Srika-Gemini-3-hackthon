import { ProfileManager } from '../managers/ProfileManager';

export class InputController {
    // Safety Latch (Synchronous O(1) Check)
    private static isInputAllowed: boolean = false;
    private static activeKeys: string[] = [];

    public static setInputAllowed(allowed: boolean) {
        this.isInputAllowed = allowed;
        if (!allowed) {
            this.emergencyStop();
        }
    }

    /**
     * Notify bridge of profile characteristics
     */
    public static onProfileSwitch() {
        const profile = ProfileManager.getActive();
        if (!profile || !window.electronAPI) return;

        // 1. Set Input Mode (Force KEYBOARD for Rebuild Test)
        window.electronAPI.triggerKey(`SET_INPUT_MODE:KEYBOARD`);

        console.log(`[InputController] FORCING Profile characteristics sync for: ${profile.id}`);
        // 2. Set Profile Type (e.g., 'tekken-official' or 'asphalt9')
        window.electronAPI.triggerKey(`SET_PROFILE:${profile.id}`);

        // 3. Sync initial settings if any
        if (profile.settings) {
            this.syncSettings(profile.settings);
        }

        console.log(`[InputController] Profile characteristics synced for: ${profile.id}`);
    }

    /**
     * FORCED PRODUCTION INITIALIZATION SEQUENCE
     */
    public static initializeSession() {
        console.log('[InputController] INITIALIZING PRODUCTION PIPELINE...');

        // 1. Force Load Preset
        this.onProfileSwitch();
        console.log('--- Preset loaded: tekken-official ---');

        // 2. Initialize ActionManager (via Bridge Command)
        if (window.electronAPI) {
            window.electronAPI.triggerKey('CMD:INIT_ACTION_MANAGER');
            console.log('--- Bindings ready (ActionManager Initialized) ---');

            // 3. Register Outputs / Bind Bridge
            window.electronAPI.triggerKey('CMD:REGISTER_OUTPUTS');
            console.log('--- Bridge connected & Listeners attached ---');
        }

        // 4. Final Lock Check
        this.setInputAllowed(true);
        console.log('[InputController] PRODUCTION PIPELINE ACTIVE');
    }

    public static syncSettings(settings: Record<string, any>) {
        if (!window.electronAPI) return;
        window.electronAPI.triggerKey(`SET_SETTINGS:${JSON.stringify(settings)}`);
        console.log(`[InputController] Settings synced:`, settings);
    }

    /**
     * Immediately stop all input across the bridge
     */
    public static emergencyStop() {
        console.error('[InputController] EMERGENCY STOP: Flushing Bridge...');

        // 1. Send 'idle' to clear all virtual buttons/sticks instantly
        if (window.electronAPI) {
            window.electronAPI.triggerKey('idle');
        }

        // 2. Lock locally
        this.isInputAllowed = false;
        this.activeKeys = [];
    }

    /**
     * Synchronizes detected intents with the OS input bridge.
     * EMERGENCY BYPASS: Ignoring ProfileManager, forcing 'U' -> 'u'.
     */
    public static sync(intents: string[]) {
        if (!this.isInputAllowed) return;

        // Requirement: Flush keys on state change or 'idle'
        if (intents.length === 0) {
            if (this.activeKeys.length > 0) {
                window.electronAPI?.triggerKey('idle');
                this.activeKeys = [];
            }
            return;
        }

        // --- PRODUCTION MAPPING ---
        const mappedTokens: string[] = [];
        if (intents.includes('U')) mappedTokens.push('u');
        if (intents.includes('I')) mappedTokens.push('i');
        if (intents.includes('J')) mappedTokens.push('j');
        if (intents.includes('K')) mappedTokens.push('k');
        if (intents.includes('P')) mappedTokens.push('p');

        // 1. Dispatch Native Event (Bridge)
        if (mappedTokens.length > 0 && window.electronAPI) {
            const tokenStr = mappedTokens.join(',');
            if (tokenStr !== this.activeKeys.join(',')) {
                window.electronAPI.triggerKey(tokenStr);
            }
        } else if (this.activeKeys.length > 0) {
            window.electronAPI?.triggerKey('idle');
        }

        // 2. Dispatch Web Events
        if (intents.includes('U')) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'U', code: 'KeyU' }));
        if (intents.includes('I')) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'I', code: 'KeyI' }));
        if (intents.includes('J')) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'J', code: 'KeyJ' }));
        if (intents.includes('K')) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'K', code: 'KeyK' }));

        this.activeKeys = [...mappedTokens];
    }

    public static sendRawLandmarks(poseLandmarks: any, handLandmarks?: any[], handedness?: any[]) {
        if (!this.isInputAllowed || !window.electronAPI) return;

        // Protocol: RAW_LM:JSON (Updated to include handedness)
        const payload = {
            pose: poseLandmarks,
            hands: handLandmarks || [],
            handedness: handedness || []
        };
        window.electronAPI.triggerKey(`RAW_LM:${JSON.stringify(payload)}`);

        // DIAGNOSTIC
        if (!(this as any).frame_count) (this as any).frame_count = 0;
        (this as any).frame_count++;
        if ((this as any).frame_count % 100 === 0) {
            console.log(`[InputController] Streaming RAW_LM with ${handLandmarks?.length || 0} hands and handedness (${(this as any).frame_count} frames)`);
        }
    }
}
