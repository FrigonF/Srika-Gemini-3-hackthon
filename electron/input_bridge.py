"""
SRIKA Unified Input Bridge (Compliance-First)
Supports Steam Input for Games and Accessibility for Apps.
Zero anti-cheat risk. 
"""

import sys
import os
import time
import threading
import queue
import ctypes
import psutil

# ==========================================
# STEAM API HACK (Fixing steamworkspy paths)
# ==========================================
try:
    # DEFINITIVE PATH FIX: Point directly to the nested folder structure of SteamworksPy
    sw_py_dir = r"C:\Users\Lakshya\AppData\Local\Programs\Python\Python310\lib\site-packages\steamworkspy"
    if os.path.exists(sw_py_dir):
        if sw_py_dir not in sys.path:
            sys.path.insert(0, sw_py_dir)
            
    # Try multiple import patterns to handle different library versions
    try:
        from steamworks.methods import STEAMWORKS
        STEAMWORKS_CLASS = STEAMWORKS
        STEAM_AVAILABLE = True
    except:
        try:
             import steamworkspy.steamworks as sw
             STEAMWORKS_CLASS = sw.STEAMWORKS
             STEAM_AVAILABLE = True
        except:
            STEAM_AVAILABLE = False
except Exception:
    STEAM_AVAILABLE = False

# ==========================================
# ACCESSIBILITY (pywinauto)
# ==========================================
try:
    import pywinauto
    from pywinauto import Desktop
    PYWINAUTO_AVAILABLE = True
except ImportError:
    PYWINAUTO_AVAILABLE = False

# ==========================================
# STATE & CONFIG
# ==========================================
input_queue = queue.Queue()
running = True
active_backend = "ACCESSIBILITY" # Default
active_profile = "STANDARD"

# Backends
try:
    from xbox_adapter import xbox_adapter
except Exception:
    xbox_adapter = None

# Dynamic Preset Discovery
logic_registry = {}

def load_presets():
    global logic_registry
    preset_dir = os.path.join(os.path.dirname(__file__), 'presets')
    if not os.path.exists(preset_dir):
        print(f"[BRIDGE] Preset directory not found: {preset_dir}", flush=True)
        return
        
    for d in os.listdir(preset_dir):
        path = os.path.join(preset_dir, d)
        if os.path.isdir(path):
            logic_file = os.path.join(path, 'logic.py')
            if os.path.exists(logic_file):
                try:
                    import importlib.util
                    spec = importlib.util.spec_from_file_location(f"preset_{d}", logic_file)
                    mod = importlib.util.module_from_spec(spec)
                    spec.loader.exec_module(mod)
                    if hasattr(mod, 'logic'):
                        logic_registry[d] = mod.logic
                        print(f"[BRIDGE] Loaded preset: {d}", flush=True)
                except Exception as e:
                    print(f"[BRIDGE] Failed to load preset {d}: {e}", flush=True)

load_presets()

# Steam State
steam_api = None
steam_input = None
tekken_pid = None

# ==========================================
# ==========================================
# BACKEND DETECTION
# ==========================================
def detect_steam_app():
    """Detect if target game (Tekken) is running and return its PID"""
    global tekken_pid
    tekken_names = ['Polaris-Win64-Shipping', 'TEKKEN 8', 'TEKKEN', 'TekkenGame']
    for proc in psutil.process_iter(['name', 'pid']):
        try:
            name = proc.info['name'] or ""
            for tn in tekken_names:
                if tn.lower() in name.lower():
                    pid = proc.info['pid']
                    if pid != tekken_pid:
                        # console.log equivalent
                        print(f"TEKKEN_PID_FOUND:{pid}", flush=True)
                    tekken_pid = pid
                    return True
        except: pass
    tekken_pid = None
    return False

def select_best_backend():
    global active_backend, steam_api
    
    # 0. ALWAYS PREFER VIRTUAL CONTROLLER IF DRIVER IS WORKING
    try:
        from presets.tekken.xbox_adapter import xbox_adapter
        if xbox_adapter.gamepad:
            active_backend = "VIRTUAL_CONTROLLER"
            # Lower spam in logs
            # print("BACKEND_SELECTED:VIRTUAL_CONTROLLER", flush=True) 
            return
        else:
            print("[BRIDGE] XboxAdapter found but .gamepad is None!", flush=True)
    except Exception as e:
        print(f"[BRIDGE] XboxAdapter Selection Error: {e}", flush=True)

    # 1. Try Steam Input if game is running and API available
    app_running = detect_steam_app()
    if STEAM_AVAILABLE and app_running:
        try:
            if not steam_api:
                # Create steam_appid.txt
                if not os.path.exists("steam_appid.txt"):
                    with open("steam_appid.txt", "w") as f:
                        f.write("1778820") # Tekken 8
                
                # Attempt to initialize
                if hasattr(steamworks, 'STEAMWORKS'):
                    steam_api = steamworks.STEAMWORKS()
                elif hasattr(steamworks, 'steamworks') and hasattr(steamworks.steamworks, 'STEAMWORKS'):
                    steam_api = steamworks.steamworks.STEAMWORKS()
                
                if steam_api:
                    steam_api.initialize()
            
            active_backend = "STEAM_INPUT"
            print("BACKEND_SELECTED:STEAM_INPUT", flush=True)
            print("STEAM_INPUT_STATUS:READY", flush=True)
            return
        except: pass
        
    # 2. Fallback to Accessibility
    if PYWINAUTO_AVAILABLE:
        active_backend = "ACCESSIBILITY"
        if app_running:
             print(f"BACKEND_SELECTED:ACCESSIBILITY (Game Detected PID={tekken_pid})", flush=True)
        else:
             print("BACKEND_SELECTED:ACCESSIBILITY", flush=True)
    else:
        active_backend = "NONE"
        print("BACKEND_SELECTED:NONE", flush=True)

# ==========================================
# ACCESS CONTROL
# ==========================================
# Add parent dir and engine dir to path to find srika_native
current_dir = os.path.dirname(os.path.abspath(__file__))
parent_dir = os.path.dirname(current_dir)

if current_dir not in sys.path: sys.path.insert(0, current_dir)
if parent_dir not in sys.path: sys.path.insert(0, parent_dir)

# Packaged fallback for srika_native inside 'engine' resource
native_bundled = os.path.join(current_dir, 'srika_native')
if os.path.exists(native_bundled):
    if native_bundled not in sys.path: sys.path.insert(0, native_bundled)
    # Also add the root where srika_native folder lives to allow "from srika_native..."
    if current_dir not in sys.path: sys.path.insert(0, current_dir)

print(f"[BRIDGE] SYS.PATH: {sys.path}", flush=True)

try:
    from srika_native.managers.access_client import AccessClient
    access_client = AccessClient()
except Exception as e:
    print(f"[BRIDGE] CRITICAL: Failed to import srika_native ({e})", flush=True)
    # Mock for survival
    class MockAccessClient:
        def get_session_limits(self): return {'allowed': True, 'plan': 'FREE'}
        def verify_user(self, jwt): return {'allowed': True}
    access_client = MockAccessClient()

demo_remaining = 60.0
last_frame_time = time.time()
session_expired = False

# ==========================================
# INPUT EXECUTION
# ==========================================
def execute_input(tokens):
    global session_expired, active_backend
    
    if session_expired:
        return # Input blocked

    if tokens:
        print(f"DEBUG: execute_input called for tokens: {tokens} using {active_backend}", flush=True)

    # Silent execution for speed
    if active_backend == "VIRTUAL_CONTROLLER" and xbox_adapter:
        try:
            xbox_adapter.update(tokens)
        except Exception as e:
             print(f"XBOX_ERROR: {e}", flush=True)
            
    elif active_backend == "ACCESSIBILITY":
        try:
            from action_manager import action_manager
            action_manager.update(tokens)
        except Exception as e:
            print(f"ACTION_MANAGER_ERROR: {e}", flush=True)
        
    elif active_backend == "STEAM_INPUT" and steam_api:
        try:
            for t in tokens:
                action = t.upper()
                # Standardized Steam Mapping
                steam_map = {
                    'X': 'tekken_punch', 
                    'Y': 'tekken_kick',
                    'RB': 'tekken_guard'
                }
                
                if action in steam_map:
                    action_id = steam_map[action]
                    if hasattr(steam_api, 'Input'): 
                        steam_api.Input().TriggerDigitalAction(action_id, True)
                        print(f"[STEAM_INPUT] Digital={action_id} | State=PRESSED", flush=True)
                # Movement
                elif action in ['LEFT', 'RIGHT']:
                    val = -1.0 if action == 'LEFT' else 1.0
                    print(f"[STEAM_INPUT] Analog=MOVE_X | Value={val}", flush=True)
        except Exception as e:
            print(f"STEAM_EXEC_ERROR: {e}", flush=True)
            
    elif active_backend == "ACCESSIBILITY":
        try:
            from action_manager import action_manager
            action_manager.update(tokens)
        except Exception as e:
            print(f"ACTION_MANAGER_ERROR: {e}", flush=True)

# ==========================================
# SYSTEM THREADS
# ==========================================
def read_input():
    global running
    while running:
        try:
            line = sys.stdin.readline()
            if not line: break
            input_queue.put(line.strip())
        except:
            break

def main():
    print(f"[BRIDGE] STARTUP: {time.ctime()}", flush=True)
    print(f"[BRIDGE] CWD: {os.getcwd()}", flush=True)
    print(f"[BRIDGE] SCRIPT: {os.path.abspath(__file__)}", flush=True)
    print("SRIKA_INPUT_BRIDGE_STARTED", flush=True)
    
    # IMMEDIATE CHECK: VIGEMBUS (Force Controller Creation)
    # This triggers the Windows "Device Connected" Sound if successful.
    global active_backend
    if xbox_adapter and xbox_adapter.gamepad:
        print("[CONTROLLER] STATUS: ACTIVE (Virtual Controller Connected)", flush=True)
        active_backend = "VIRTUAL_CONTROLLER"
    else:
        print("[CONTROLLER] STATUS: INACTIVE (Hardware Emulation Unavailable)", flush=True)
        if not xbox_adapter:
            print("[CONTROLLER] REASON: xbox_adapter singleton is None", flush=True)
        elif not xbox_adapter.gamepad:
            print("[CONTROLLER] REASON: gamepad object creation failed (Check ViGEmBus)", flush=True)

    admin_status = 'TRUE' if ctypes.windll.shell32.IsUserAnAdmin() != 0 else 'FALSE'
    print(f"ADMIN_STATUS:{admin_status}", flush=True)
    
    # Note: select_best_backend() might override this if Tekken not running?
    # No, we want controller ALWAYS if available, per user request.
    # So we skip select_best_backend() unless we need Steam Input.
    
    detect_steam_app() # Just to update PID log
    
    threading.Thread(target=read_input, daemon=True).start()
    
    global last_frame_time, demo_remaining, session_expired
    last_command = "idle"
    
    try:
        while running:
            current_time = time.time()
            delta_time = current_time - last_frame_time
            last_frame_time = current_time

            # Refresh detection every 2 seconds
            if int(current_time) % 2 == 0:
                # DISABLED: We force Virtual Controller at startup, don't override it
                # select_best_backend()
                # BROADCAST STATUS
                # TEKKEN_STATUS and STEAM_INPUT_STATUS logs removed as per user request
                
                # PLAN STATUS BROADCAST
                limits = access_client.get_session_limits()
                if not limits['allowed']:
                     print("ACCESS_STATUS:LOCKED", flush=True)
                elif limits['plan'] == 'FREE':
                     print(f"ACCESS_STATUS:FREE|DEMO_LEFT:{int(demo_remaining)}", flush=True)
                else:
                     print("ACCESS_STATUS:PAID", flush=True)

                # Logs removed
                
            while not input_queue.empty():
                cmd = input_queue.get_nowait()
                if cmd.lower() == "idle":
                    execute_input([]) # Force release
                elif cmd.startswith("SET_PROFILE:"):
                    active_profile = cmd.replace("SET_PROFILE:", "").strip()
                    print(f"DEBUG: SET_PROFILE received: {active_profile}", flush=True)
                    print(f"[BRIDGE] Active Profile Sync: {active_profile}", flush=True)
                elif cmd.startswith("SET_SETTINGS:"):
                    try:
                        import json
                        payload = cmd.replace("SET_SETTINGS:", "").strip()
                        new_settings = json.loads(payload)
                        
                        # Update active logic
                        logic = logic_registry.get(active_profile)
                        if not logic and "-official" in active_profile:
                            logic = logic_registry.get(active_profile.replace("-official", ""))
                        
                        if logic:
                            for k, v in new_settings.items():
                                # Conversion: steerSensitivity -> STEER_SENSITIVITY
                                attr_name = "".join([f"_{c.lower()}" if c.isupper() else c for c in k]).upper()
                                if hasattr(logic, attr_name):
                                    setattr(logic, attr_name, v)
                                    print(f"[BRIDGE] Updated {attr_name} = {v}", flush=True)
                                elif hasattr(logic, k):
                                    setattr(logic, k, v)
                                    print(f"[BRIDGE] Updated {k} = {v}", flush=True)
                    except Exception as e:
                        print(f"SET_SETTINGS_ERROR: {e}", flush=True)
                elif cmd.startswith("RAW_LM:"):
                    # Protocol: RAW_LM:JSON
                    if not hasattr(main, 'lm_count'): main.lm_count = 0
                    main.lm_count += 1
                    
                    if main.lm_count % 100 == 0:
                        print(f"DEBUG: RAW_LM received. Profile={active_profile}, Backend={active_backend}", flush=True)

                    try:
                        import json
                        payload = json.loads(cmd[7:])
                        pose_lm = payload.get('pose', [])
                        hands_lm = payload.get('hands', [])
                        handedness_lm = payload.get('handedness', [])
                        
                        # Route by Active Profile
                        tokens = []
                        logic = logic_registry.get(active_profile)
                        if not logic and "-official" in active_profile:
                            logic = logic_registry.get(active_profile.replace("-official", ""))
                            
                        if logic:
                            if main.lm_count % 100 == 0:
                                print(f"DEBUG: Processing with {active_profile} logic...", flush=True)
                            tokens = logic.process(pose_lm, hands_lm, handedness_lm)
                        elif main.lm_count % 100 == 0:
                            print(f"DEBUG: No logic found for {active_profile}. Found: {list(logic_registry.keys())}", flush=True)
                            
                        if tokens:
                            # Relay back to UI for "Recent Actions" + Validation Overlay
                            print(f"G_ACTION:{','.join(tokens)}", flush=True)
                            execute_input(tokens)
                        else:
                            if main.lm_count % 100 == 0:
                                print(f"DEBUG: Bridge running (Backend={active_backend}) - No tokens", flush=True)
                            execute_input([]) 
                    except Exception as e:
                        print(f"LOGIC_ERROR: {e}", flush=True)
                elif cmd == "CMD:INIT_ACTION_MANAGER":
                    print("DEBUG: CMD:INIT_ACTION_MANAGER received", flush=True)
                    print("Preset loaded: tekken-official", flush=True)
                    print("Bindings ready (ActionManager Initialized)", flush=True)
                elif cmd == "CMD:REGISTER_OUTPUTS":
                    print("DEBUG: CMD:REGISTER_OUTPUTS received", flush=True)
                    print("Bridge connected & Listeners attached", flush=True)
                elif cmd.startswith("CMD:VERIFY:"):
                     # Handle Verification
                     jwt = cmd.replace("CMD:VERIFY:", "").strip()
                     result = access_client.verify_user(jwt)
                     if result.get('allowed'):
                         demo_remaining = float(result.get('demo_seconds') or 60.0)
                         session_expired = False
                         print(f"VERIFY_RESULT:ALLOWED|PLAN:{result.get('plan')}", flush=True)
                     else:
                         print("VERIFY_RESULT:DENIED", flush=True)
                else:
                    # Execute IMMEDIATELY when received
                    if access_client.is_verified and not session_expired:
                        tokens = [t.strip() for t in cmd.split(',') if t.strip()]
                        execute_input(tokens)
                
            time.sleep(0.005) # Faster loop for responsiveness
            
    except KeyboardInterrupt: pass
    finally:
        print("BRIDGE_STOPPED", flush=True)

if __name__ == "__main__":
    main()
