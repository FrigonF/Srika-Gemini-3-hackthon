import type { NormalizedLandmarkList } from '@mediapipe/pose';
import { InputController } from '../engine/InputController';

export interface ActionMapping {
    id: string;
    name: string;
    key: string;
    type: 'BUILTIN' | 'CUSTOM';
    gestureId: string; // Internal ID for engine
    trained: boolean;
}

export interface EngineConfig {
    modelComplexity?: number;
    poseSmoothing?: boolean;
    handsEnabled?: boolean;
}

export interface GameProfile {
    id: string;
    name: string;
    isOfficial: boolean;
    category?: string;
    inputMode?: 'KEYBOARD' | 'GAMEPAD' | 'STEAM_INPUT';
    steamAppId?: number;
    mappings: ActionMapping[];
    customPoses: Record<string, NormalizedLandmarkList>; // id -> pose
    engineConfig?: EngineConfig;
    settings?: Record<string, any>;
    created: number;
}

const STORAGE_KEY_PROFILES = 'srika_profiles_v2'; // Bump version
const STORAGE_KEY_ACTIVE = 'srika_active_profile_id';
const STORAGE_KEY_ENC = 'srika_sec_k';

export class ProfileManager {
    private static profiles: GameProfile[] = [];
    private static activeProfileId: string | null = null;
    private static secretKey: string = '';

    public static async init() {
        let key = localStorage.getItem(STORAGE_KEY_ENC);
        if (!key) {
            key = crypto.randomUUID();
            localStorage.setItem(STORAGE_KEY_ENC, key);
        }
        this.secretKey = key;

        const raw = localStorage.getItem(STORAGE_KEY_PROFILES);
        if (raw) {
            try {
                const decrypted = this.xor(raw, this.secretKey);
                const loaded = JSON.parse(decrypted);

                // --- REPAIR/SYNC OFFICIAL PRESETS ---
                // We must ensure the new Asphalt 9 (and Tekken) are present
                const defaults = this.getDefaults();
                const userProfiles = (loaded as GameProfile[]).filter(p => !p.isOfficial);

                // Always use the latest official definitions from code
                this.profiles = [...defaults, ...userProfiles];
                this.save(); // Sync back to disk
                console.log(`[ProfileManager] Registry synced: ${this.profiles.length} items (Cache used)`);
            } catch (e) {
                console.error('[ProfileManager] Load failed, resetting to defaults', e);
                this.loadDefaults();
            }
        } else {
            console.log('[ProfileManager] No cache found, loading defaults...');
            this.loadDefaults();
        }

        this.activeProfileId = localStorage.getItem(STORAGE_KEY_ACTIVE);
        console.log(`[ProfileManager] Initialization complete. Active ID: ${this.activeProfileId}`);
        if (!this.activeProfileId && this.profiles.length > 0) {
            this.setActive(this.profiles[0].id);
        } else {
            InputController.onProfileSwitch();
        }
    }

    private static loadDefaults() {
        this.profiles = this.getDefaults();
        this.save();
    }

    private static getDefaults(): GameProfile[] {
        return [
            {
                id: 'tekken-official',
                name: 'Tekken',
                isOfficial: true,
                category: 'Fighting',
                inputMode: 'STEAM_INPUT',
                steamAppId: 1778820,
                created: Date.now(),
                mappings: [
                    { id: 't-1', name: 'Jump', key: 'W', type: 'BUILTIN', gestureId: 'W', trained: true },
                    { id: 't-2', name: 'Left', key: 'A', type: 'BUILTIN', gestureId: 'A', trained: true },
                    { id: 't-3', name: 'Right', key: 'D', type: 'BUILTIN', gestureId: 'D', trained: true },
                    { id: 't-4', name: 'Crouch', key: 'S', type: 'BUILTIN', gestureId: 'S', trained: true },
                    { id: 't-5', name: 'Punch (Y)', key: 'U', type: 'BUILTIN', gestureId: 'U', trained: true },
                    { id: 't-6', name: 'Kick (B)', key: 'I', type: 'BUILTIN', gestureId: 'I', trained: true },
                    { id: 't-7', name: 'Low Punch (X)', key: 'J', type: 'BUILTIN', gestureId: 'J', trained: true },
                    { id: 't-8', name: 'Low Kick (A)', key: 'K', type: 'BUILTIN', gestureId: 'K', trained: true },
                    { id: 't-9', name: 'Guard', key: 'P', type: 'BUILTIN', gestureId: 'GUARD', trained: true },
                    { id: 't-10', name: 'Rage Drive', key: ';', type: 'BUILTIN', gestureId: 'RAGE', trained: true }
                ],
                customPoses: {},
                engineConfig: { modelComplexity: 1, poseSmoothing: true, handsEnabled: false }
            },
            {
                id: 'asphalt9',
                name: 'Asphalt 9: Legends',
                isOfficial: true,
                category: 'Racing',
                inputMode: 'GAMEPAD',
                created: Date.now(),
                mappings: [
                    { id: 'a-1', name: 'Accelerate', key: 'W', type: 'BUILTIN', gestureId: 'ACCEL', trained: true },
                    { id: 'a-2', name: 'Steer Left', key: 'A', type: 'BUILTIN', gestureId: 'STEER_L', trained: true },
                    { id: 'a-3', name: 'Steer Right', key: 'D', type: 'BUILTIN', gestureId: 'STEER_R', trained: true },
                    { id: 'a-4', name: 'Brake', key: 'S', type: 'BUILTIN', gestureId: 'BRAKE', trained: true },
                    { id: 'a-5', name: 'Nitro', key: 'SPACE', type: 'BUILTIN', gestureId: 'NITRO', trained: true },
                    { id: 'a-6', name: 'Drift', key: 'SPACE', type: 'BUILTIN', gestureId: 'DRIFT', trained: true }
                ],
                customPoses: {},
                engineConfig: { modelComplexity: 0, poseSmoothing: true, handsEnabled: true },
                settings: { steerSensitivity: 0.22 }
            }
        ];
    }

    public static getActive(): GameProfile | undefined {
        return this.profiles.find(p => p.id === this.activeProfileId);
    }

    public static setActive(id: string) {
        if (this.profiles.find(p => p.id === id)) {
            this.activeProfileId = id;
            localStorage.setItem(STORAGE_KEY_ACTIVE, id);
            InputController.onProfileSwitch();

            // Notify UI
            window.dispatchEvent(new CustomEvent('srika-active-profile-changed', { detail: id }));
        }
    }

    public static createProfile(name: string): GameProfile {
        const profile: GameProfile = {
            id: crypto.randomUUID(),
            name,
            isOfficial: false,
            created: Date.now(),
            mappings: [], // Custom profiles start empty
            customPoses: {}
        };
        this.profiles.push(profile);
        this.save();
        return profile;
    }

    public static cloneProfile(sourceId: string, newName: string): GameProfile | null {
        const source = this.profiles.find(p => p.id === sourceId);
        if (!source) return null;

        const clone: GameProfile = {
            ...JSON.parse(JSON.stringify(source)),
            id: crypto.randomUUID(),
            name: newName,
            isOfficial: false, // Clones are always custom
            created: Date.now()
        };

        this.profiles.push(clone);
        this.save();
        return clone;
    }

    public static deleteProfile(id: string) {
        const idx = this.profiles.findIndex(p => p.id === id);
        if (idx !== -1 && !this.profiles[idx].isOfficial) {
            this.profiles.splice(idx, 1);
            if (this.activeProfileId === id && this.profiles.length > 0) {
                this.setActive(this.profiles[0].id);
            }
            this.save();
        }
    }

    public static saveProfile(profile: GameProfile) {
        const idx = this.profiles.findIndex(p => p.id === profile.id);
        if (idx !== -1) {
            // Allow saving settings even for official profiles (customization)
            if (this.profiles[idx].isOfficial) {
                this.profiles[idx].settings = profile.settings;
            } else {
                this.profiles[idx] = profile;
            }
            this.save();
        }
    }

    public static updateProfileSettings(id: string, settings: Record<string, any>) {
        const profile = this.profiles.find(p => p.id === id);
        if (profile) {
            profile.settings = { ...profile.settings, ...settings };
            this.save();

            // If active, sync to bridge
            if (this.activeProfileId === id) {
                InputController.syncSettings(profile.settings);
            }
        }
    }

    public static resolveKey(gestureId: string): string | null {
        const profile = this.getActive();
        if (!profile) return null;

        const mapping = profile.mappings.find(m => m.gestureId === gestureId);
        if (mapping) {
            if (mapping.key.length === 1 && /^[a-zA-Z]$/.test(mapping.key)) {
                return `Key${mapping.key.toUpperCase()}`;
            }
            return mapping.key;
        }
        return null;
    }

    public static getProfiles(): GameProfile[] {
        return [...this.profiles];
    }

    private static save() {
        const json = JSON.stringify(this.profiles);
        const encrypted = this.xor(json, this.secretKey);
        localStorage.setItem(STORAGE_KEY_PROFILES, encrypted);
    }


    private static xor(text: string, key: string): string {
        let result = '';
        for (let i = 0; i < text.length; i++) {
            result += String.fromCharCode(text.charCodeAt(i) ^ key.charCodeAt(i % key.length));
        }
        return result;
    }
}
