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

        // 2. Set Profile Type (e.g., 'tekken-official' or 'asphalt9')
        window.electronAPI.triggerKey(`SET_PROFILE:${profile.id}`);

        // 3. Sync initial settings if any
        if (profile.settings) {
            this.syncSettings(profile.settings);
        }

        console.log(`[InputController] Profile characteristics synced for: ${profile.id}`);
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

        // --- EMERGENCY BYPASS MAPPING ---
        // LP -> 'u' | RP -> 'i' | LK -> 'j' | RK -> 'k'
        const mappedTokens: string[] = [];
        if (intents.includes('U')) mappedTokens.push('u');
        if (intents.includes('I')) mappedTokens.push('i');
        if (intents.includes('J')) mappedTokens.push('j');
        if (intents.includes('K')) mappedTokens.push('k');
        if (intents.includes('P')) mappedTokens.push('p');

        // 1. Dispatch Native Event (Bridge) with FORCED tokens
        if (mappedTokens.length > 0 && window.electronAPI) {
            // Only send if tokens changed to prevent spam
            const tokenStr = mappedTokens.join(',');
            if (tokenStr !== this.activeKeys.join(',')) {
                window.electronAPI.triggerKey(tokenStr);
            }
        } else if (this.activeKeys.length > 0) {
            // Intent lost or filtered out
            window.electronAPI?.triggerKey('idle');
        }

        // 2. Dispatch Web Events (UI Feedback) - Keep 'U' for the Recent Actions UI
        if (intents.includes('U')) {
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'U', code: 'KeyU' }));
        }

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
