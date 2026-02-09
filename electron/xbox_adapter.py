import time
import threading

# DRIVER CHECK
print("[CONTROLLER] Attempting ViGEm connection (vgamepad)...", flush=True)
try:
    import vgamepad as vg
    HAS_VGJ = True
    print("[CONTROLLER] vgamepad library LOADED", flush=True)
except ImportError as e:
    HAS_VGJ = False
    print(f"[CONTROLLER] vgamepad LOAD FAILURE: {e}", flush=True)
    print("[CONTROLLER] TIP: pip install vgamepad", flush=True)

class XboxAdapter:
    def __init__(self):
        self.gamepad = None
        self.active_buttons = set()
        self.state = {} # key -> { 'pressed': bool, 'time': float }
        self.cooldowns = {}
        
        # CONFIGURATION
        self.MIN_HOLD = 0.02    # 20ms Minimum Hold
        self.COOLDOWN = 0.01    # 10ms Cooldown between same-button presses

        if HAS_VGJ:
            print("[CONTROLLER] Initializing VX360Gamepad...", flush=True)
            try:
                self.gamepad = vg.VX360Gamepad()
                print("[CONTROLLER] Virtual Xbox 360 Controller CREATE SUCCESS", flush=True)
                # Windows Sound should play now
            except Exception as e:
                self.gamepad = None
                print(f"[CONTROLLER] VX360Gamepad CREATE FAILURE: {e}", flush=True)
                print("[CONTROLLER] CAUSE: Ensure ViGEmBus driver is installed and active!", flush=True)
        else:
            print("[CONTROLLER] Skipping initialization (Driver missing)", flush=True)

    def update(self, active_tokens):
        if not self.gamepad: return

        now = time.time()
        active_set = set(t.lower() for t in active_tokens)

        # 1. PROCESS ANALOG AXES (Racing / Smooth Movement)
        # Reset axes to neutral initially unless held
        steer_val = 0.0
        accel_val = 0.0
        brake_val = 0.0

        for token in active_set:
            if token.startswith('steer:'):
                try:
                    steer_val = float(token.split(':')[1])
                except: pass
            elif token == 'accel':
                accel_val = 1.0
            elif token == 'brake':
                brake_val = 1.0

        # Apply Analog State
        self.gamepad.left_joystick_float(x_value_float=steer_val, y_value_float=0.0)
        self.gamepad.right_trigger_float(value_float=accel_val)
        self.gamepad.left_trigger_float(value_float=brake_val)

        # 2. PROCESS BUTTON PRESSES (Digital)
        for token in active_set:
            if token.startswith('steer:') or token in ['accel', 'brake']:
                continue
            
            btn = self._resolve_button(token)
            if not btn: continue

            # Init State
            if token not in self.state:
                self.state[token] = { 'pressed': False, 'time': 0 }
            
            st = self.state[token]
            last_release = self.cooldowns.get(token, 0)
            
            # REMOVED PULSING: Only press if not currently pressed and not in cooldown
            if not st['pressed'] and now > last_release:
                self.gamepad.press_button(button=btn)
                st['pressed'] = True
                st['time'] = now
                print(f"[CONTROLLER] PRESS {token.upper()}", flush=True)
        
        # 3. PROCESS BUTTON RELEASES
        for token, st in list(self.state.items()):
            if not st['pressed']: continue
            if token.startswith('steer:') or token in ['accel', 'brake']:
                continue

            is_active = token in active_set
            duration = now - st['time']
            
            if not is_active and duration > self.MIN_HOLD:
                btn = self._resolve_button(token)
                if btn:
                    self.gamepad.release_button(button=btn)
                    st['pressed'] = False
                    self.cooldowns[token] = now + self.COOLDOWN
                    print(f"[CONTROLLER] RELEASE {token.upper()}", flush=True)
            elif duration > 0.5: # SAFETY: Max hold 500ms for discrete actions
                 btn = self._resolve_button(token)
                 if btn:
                    self.gamepad.release_button(button=btn)
                    st['pressed'] = False
                    print(f"[CONTROLLER] SAFETY_RELEASE {token.upper()}", flush=True)
        
        self.gamepad.update() # Single update call at the end for performance

    def _resolve_button(self, name):
        name = name.upper()
        
        # Generic Mapping (Presets should return these tokens)
        mapping = {
            'A': vg.XUSB_BUTTON.XUSB_GAMEPAD_A,
            'B': vg.XUSB_BUTTON.XUSB_GAMEPAD_B,
            'X': vg.XUSB_BUTTON.XUSB_GAMEPAD_X,
            'Y': vg.XUSB_BUTTON.XUSB_GAMEPAD_Y,
            'U': vg.XUSB_BUTTON.XUSB_GAMEPAD_X, # LP -> X
            'I': vg.XUSB_BUTTON.XUSB_GAMEPAD_Y, # RP -> Y
            'J': vg.XUSB_BUTTON.XUSB_GAMEPAD_A, # LK -> A
            'K': vg.XUSB_BUTTON.XUSB_GAMEPAD_B, # RK -> B
            'LB': vg.XUSB_BUTTON.XUSB_GAMEPAD_LEFT_SHOULDER,
            'RB': vg.XUSB_BUTTON.XUSB_GAMEPAD_RIGHT_SHOULDER,
            'START': vg.XUSB_BUTTON.XUSB_GAMEPAD_START,
            'BACK': vg.XUSB_BUTTON.XUSB_GAMEPAD_BACK,
            'UP': vg.XUSB_BUTTON.XUSB_GAMEPAD_DPAD_UP,
            'DOWN': vg.XUSB_BUTTON.XUSB_GAMEPAD_DPAD_DOWN,
            'LEFT': vg.XUSB_BUTTON.XUSB_GAMEPAD_DPAD_LEFT,
            'RIGHT': vg.XUSB_BUTTON.XUSB_GAMEPAD_DPAD_RIGHT,
            'GUIDE': vg.XUSB_BUTTON.XUSB_GAMEPAD_GUIDE,
        }
        
        res = mapping.get(name)
        if not res and name != "REJECT": # Avoid logging rejected tokens as errors
            # Only log if it's a real token but not in mapping
            if len(name) <= 2: 
                print(f"DEBUG: XboxAdapter could not resolve token: {name}", flush=True)
                
        return res

# Singleton
xbox_adapter = XboxAdapter()
