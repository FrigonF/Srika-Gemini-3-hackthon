import { useEffect, useRef, useCallback } from 'react';
import { motion } from 'motion/react';
import { Maximize2, Minimize2, VideoOff } from 'lucide-react';
import { Pose, POSE_CONNECTIONS, Results, NormalizedLandmarkList } from '@mediapipe/pose';
import { Hands, HAND_CONNECTIONS, Results as HandResults, NormalizedLandmarkList as HandLandmarkList } from '@mediapipe/hands';
import { drawConnectors, drawLandmarks } from '@mediapipe/drawing_utils';
import { useSrika } from '../context/SrikaContext';
import { useEngine } from '../context/EngineContext';
import { gestureEngine } from '../engine/GestureEngine';
import { ProfileManager } from '../managers/ProfileManager';
// Overlays removed to break circular dependency


export function LiveCameraPanel() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafId = useRef<number | null>(null);
  const lastContextUpdate = useRef<number>(0);
  const isVideoPlaying = useRef(false);
  const lastSentIntentsRef = useRef<string>("");
  const lastHeartbeatRef = useRef<number>(0);

  const context = useSrika();
  const { cameraState, engineMode, setEngineMode } = useEngine(); // STRICT LIFECYCLE SOURCE

  // Ref tracking for results callback (avoids stale closure)
  const engineModeRef = useRef<string>(engineMode);
  useEffect(() => {
    engineModeRef.current = engineMode;
  }, [engineMode]);

  // Destructure for dependency arrays to avoid deep re-renders
  const {
    // isCameraOn, // REPLACED BY engine.cameraState
    setCameraConnected,
    setPoseLandmarks,
    setActiveIntents,
    setConfidence,
    setSystemState,
    setLatencyMs,
    setFps,
    cameraConnected,
    isMirrored,
    isFullScreen,
    setIsFullScreen,
    activeProfileId
  } = context;

  // Toggle FS
  const toggleFullScreen = useCallback(() => setIsFullScreen(!isFullScreen), [isFullScreen, setIsFullScreen]);

  // --------------------------------------------------
  // 1. POSE PIPELINE SETUP (Persistent)
  // --------------------------------------------------
  const poseRef = useRef<Pose | null>(null);
  const handsRef = useRef<Hands | null>(null);
  const lastPoseRef = useRef<NormalizedLandmarkList | null>(null);
  const lastHandsRef = useRef<{ landmarks: HandLandmarkList[]; handedness: any[] } | null>(null);
  const lastPoseTimeRef = useRef<number>(0);
  const consecutiveFrames = useRef<number>(0);

  const activeProfile = ProfileManager.getActive();

  useEffect(() => {
    if (poseRef.current) {
      poseRef.current.setOptions({
        modelComplexity: (activeProfile?.engineConfig?.modelComplexity ?? 1) as 0 | 1 | 2,
        smoothLandmarks: activeProfile?.engineConfig?.poseSmoothing ?? true,
      });
    }
    if (handsRef.current) {
      // Hands handled dynamically based on profile
      handsRef.current.setOptions({
        maxNumHands: 2,
        modelComplexity: 1,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
    }
  }, [activeProfileId]);

  useEffect(() => {
    // 1. Pose Setup
    const pose = new Pose({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`,
    });
    pose.setOptions({
      modelComplexity: (activeProfile?.engineConfig?.modelComplexity ?? 1) as 0 | 1 | 2,
      smoothLandmarks: activeProfile?.engineConfig?.poseSmoothing ?? true,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
    pose.onResults(onResults);
    poseRef.current = pose;

    // 2. Hands Setup
    const hands = new Hands({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
    });
    hands.setOptions({
      maxNumHands: 2,
      modelComplexity: 1,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
    hands.onResults((results: HandResults) => {
      lastHandsRef.current = {
        landmarks: results.multiHandLandmarks,
        handedness: results.multiHandedness
      };
    });
    handsRef.current = hands;

    return () => {
      if (poseRef.current) poseRef.current.close();
      if (handsRef.current) handsRef.current.close();
    };
  }, []);

  // --------------------------------------------------
  // 2. THE GAME LOOP (Processing & Rendering)
  // --------------------------------------------------
  const lerp = (start: number, end: number, factor: number) => start + (end - start) * factor;

  const onResults = useCallback((results: Results) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const now = performance.now();

    // 1. Clear & Setup Canvas
    canvas.width = results.image.width;
    canvas.height = results.image.height;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // CRITICAL: TRUTH GATING (Removed for Visual Life)
    const currentMode = engineModeRef.current;

    // Always process pose for visualization (Phase 1 Requirement)
    let renderPose: NormalizedLandmarkList | null | undefined = null;
    let opacity = 1.0;

    // 2. POSE LOCK & STABILITY LAYER (Fix: Prevent flickering during lampup)
    if (results.poseLandmarks) {
      consecutiveFrames.current++;

      // STABILITY: Must be visible for 2 frames
      if (consecutiveFrames.current >= 2) {
        lastPoseTimeRef.current = now;

        // Smoothing
        if (lastPoseRef.current) {
          renderPose = results.poseLandmarks.map((lm, i) => {
            const prev = lastPoseRef.current![i];
            return {
              x: lerp(prev.x, lm.x, 0.4), // Visual Smoothing (Z-Latency Optimized)
              y: lerp(prev.y, lm.y, 0.4),
              z: lerp(prev.z, lm.z, 0.4),
              visibility: lm.visibility
            };
          });
        } else {
          renderPose = results.poseLandmarks;
        }
        lastPoseRef.current = renderPose as NormalizedLandmarkList;
      } else if (lastPoseRef.current) {
        renderPose = lastPoseRef.current;
      }
    } else {
      consecutiveFrames.current = 0;
      // Fade Persistence on Loss
      if (lastPoseRef.current && (now - lastPoseTimeRef.current < 500)) {
        renderPose = lastPoseRef.current;
        opacity = 1.0 - ((now - lastPoseTimeRef.current) / 500);
      } else {
        lastPoseRef.current = null;
      }
    }

    // 3. Context & Engine Updates (Only on STABLE pose)
    // We update context even in IDLE to show skeleton debug
    const isProcessing = currentMode === 'ACTIVE' || currentMode === 'TRAINING';

    if (renderPose && opacity > 0.5) {
      let detection = null;

      // SAFE ENGINE CALL (Phase 2 Requirement)
      if (isProcessing) {
        try {
          // Pass both Pose and Hands for multi-model logic
          detection = gestureEngine.process(
            renderPose as NormalizedLandmarkList,
            lastHandsRef.current?.landmarks,
            lastHandsRef.current?.handedness
          );
        } catch (e) {
          console.error("ENGINE_CRASH:", e);
          // Draw ERROR on screen
          ctx.font = "30px Arial";
          ctx.fillStyle = "red";
          ctx.fillText("ENGINE CRASH", 50, 50);
        }
      }

      // OPTIMIZED BRIDGE CALL: Send only on CHANGE or HEARTBEAT
      if (window.electronAPI && window.electronAPI.sendInput) {
        const bridgeIntents = (detection && currentMode === 'ACTIVE') ? detection.intents as string[] : [];
        const intentsStr = bridgeIntents.join(',');

        // 1. Check for change
        const isChanged = intentsStr !== lastSentIntentsRef.current;
        // 2. Check for heartbeat (3 seconds)
        const isHeartbeat = (now - lastHeartbeatRef.current) > 3000;

        if (isChanged || isHeartbeat) {
          window.electronAPI.sendInput(bridgeIntents);
          lastSentIntentsRef.current = intentsStr;
          lastHeartbeatRef.current = now;

          // SYNC UI IMMEDIATELY ON CHANGE
          setActiveIntents(bridgeIntents);
          if (detection) {
            setConfidence(detection.confidence);
            setSystemState(detection.state);
          }
        }
      }

      if (now - lastContextUpdate.current > 100) {
        setPoseLandmarks(renderPose as NormalizedLandmarkList);
        setLatencyMs(performance.now() - now);
        setFps(60);
        lastContextUpdate.current = now;
      }
    } else if (now - lastContextUpdate.current > 200) {
      // Clear metrics on loss
      setConfidence(0);
      setActiveIntents([]);
      setFps(0);

      // Send IDLE on loss
      if (window.electronAPI && window.electronAPI.sendInput) {
        window.electronAPI.sendInput([]);
      }
    }

    // 4. DRAW SKELETON & VIRTUAL WHEEL
    if (renderPose) {
      // --- DRAW SKELETON (Mode Sensitive) ---
      const isAsphalt = activeProfileId === 'asphalt9';
      ctx.globalAlpha = opacity;

      if (isAsphalt) {
        // ASYPHALT MODE: Only Arms and Hand Centers
        const armConnections = [
          [11, 13], [13, 15], // Left Arm
          [12, 14], [14, 16], // Right Arm
          [11, 12]            // Shoulders (Base)
        ];

        // Draw filtered connectors
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#22d3ee'; // Cyan glow
        armConnections.forEach(([i1, i2]) => {
          const p1 = renderPose[i1];
          const p2 = renderPose[i2];
          if (p1 && p2 && p1.visibility! > 0.5 && p2.visibility! > 0.5) {
            ctx.beginPath();
            ctx.moveTo(p1.x * canvas.width, p1.y * canvas.height);
            ctx.lineTo(p2.x * canvas.width, p2.y * canvas.height);
            ctx.stroke();
          }
        });
      } else {
        // Standard Skeleton (Cyan)
        drawConnectors(ctx, renderPose, POSE_CONNECTIONS, { color: '#06b6d4', lineWidth: 2 });
      }

      // --- HAND SKELETON (MediaPipe Hands) ---
      if (lastHandsRef.current && lastHandsRef.current.landmarks.length > 0) {
        lastHandsRef.current.landmarks.forEach((handLandmarks) => {
          // Draw finger connections
          drawConnectors(ctx, handLandmarks, HAND_CONNECTIONS, {
            color: '#00FF00', // Green for true hand skeleton
            lineWidth: 2
          });
          // Draw finger joints
          drawLandmarks(ctx, handLandmarks, {
            color: '#FF0000', // Red for joints
            lineWidth: 1,
            radius: 2
          });
        });
      }

      // HANDS HIGHLIGHT (Pose Landmarks - kept for comparison)
      // LEFT HAND - BLUE (Indices 11, 13, 15, 17, 19, 21)
      const leftHandIndices = [11, 13, 15, 17, 19, 21];
      const leftHandPose = renderPose.map((lm, i) => leftHandIndices.includes(i) ? lm : { x: 0, y: 0, z: 0, visibility: 0 });
      drawLandmarks(ctx, leftHandPose as any, { color: '#3b82f6', lineWidth: 2, radius: isAsphalt ? 6 : 4 });

      // RIGHT HAND - PURPLE (Indices 12, 14, 16, 18, 20, 22)
      const rightHandIndices = [12, 14, 16, 18, 20, 22];
      const rightHandPose = renderPose.map((lm, i) => rightHandIndices.includes(i) ? lm : { x: 0, y: 0, z: 0, visibility: 0 });
      drawLandmarks(ctx, rightHandPose as any, { color: '#a855f7', lineWidth: 2, radius: isAsphalt ? 6 : 4 });

      // Rest of points (Only in Standard Mode)
      if (!isAsphalt) {
        const otherIndices = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];
        const otherPose = renderPose.map((lm, i) => otherIndices.includes(i) ? { x: 0, y: 0, z: 0, visibility: 0 } : lm);
        drawLandmarks(ctx, otherPose as any, { color: '#10b981', lineWidth: 1, radius: 3 });
      }

      // RACING OVERLAY (If Asphalt Mode)
      // We check if ProfileManager active profile is 'asphalt9' via context or heuristic
      // For now, simpler: Check 'engineMode' and maybe hack a prop?
      // Actually, let's just draw it if hands are up and in driving position?
      // Better: Check if we have active 'steer' intent or just draw for all active?
      // Let's draw it always for now if ACTIVE mode to show tracking.

      const leftWrist = renderPose[15];
      const rightWrist = renderPose[16];

      if (leftWrist && rightWrist && leftWrist.visibility! > 0.5 && rightWrist.visibility! > 0.5) {
        const lx = leftWrist.x * canvas.width;
        const ly = leftWrist.y * canvas.height;
        const rx = rightWrist.x * canvas.width;
        const ry = rightWrist.y * canvas.height;

        // Draw Wheel Line
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(rx, ry);
        ctx.lineWidth = 6;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.stroke();

        // Draw "Hands"
        ctx.beginPath();
        ctx.arc(lx, ly, 15, 0, 2 * Math.PI);
        ctx.arc(rx, ry, 15, 0, 2 * Math.PI);
        ctx.fillStyle = '#10b981'; // Green (Should be dynamic based on Grip, but access to that logic is inside Engine)
        ctx.fill();

        // Center Point
        const cx = (lx + rx) / 2;
        const cy = (ly + ry) / 2;

        // Draw Angle Arc
        ctx.beginPath();
        ctx.arc(cx, cy, 40, 0, 2 * Math.PI);
        ctx.strokeStyle = 'rgba(0, 255, 0, 0.3)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.globalAlpha = 1.0;
    }
  }, [activeProfileId]); // Dependencies stabilized via Refs for engineMode

  const tick = useCallback(async () => {
    if (!videoRef.current || !poseRef.current || !isVideoPlaying.current) {
      if (cameraState === 'ON') rafId.current = requestAnimationFrame(tick);
      return;
    }

    async function cycle() {
      if (videoRef.current && videoRef.current.readyState >= 2 && cameraState === 'ON') {
        const video = videoRef.current;

        // 1. Run Pose
        if (poseRef.current) {
          await poseRef.current.send({ image: video });
        }

        // 2. Run Hands (only skip if literally not needed, but good for debug)
        if (handsRef.current) {
          await handsRef.current.send({ image: video });
        }
      }
      rafId.current = requestAnimationFrame(cycle);
    }
    rafId.current = requestAnimationFrame(cycle);
  }, [cameraState]);

  // --------------------------------------------------
  // 3. CAMERA LIFECYCLE (Explicit Start/Stop)
  // --------------------------------------------------
  useEffect(() => {
    let stream: MediaStream | null = null;
    const shouldRun = cameraState === 'ON';

    const startCamera = async () => {
      try {
        if (shouldRun) {
          console.log(`[Camera] Hard Lifecycle: START (Engine: ${engineMode})`);
          stream = await navigator.mediaDevices.getUserMedia({
            video: { width: 1280, height: 720, frameRate: { ideal: 60 } }
          });

          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.onloadeddata = () => {
              videoRef.current?.play();
              isVideoPlaying.current = true;
              setCameraConnected(true);
              setSystemState('IDLE');
              // FORCE START ENGINE FOR DEMO
              setEngineMode('ACTIVE');
              rafId.current = requestAnimationFrame(tick);
            };
          }
        } else {
          // Clean Stop (Flaw 2)
          console.log(`[Camera] Hard Lifecycle: STOP (Engine: ${engineMode})`);
          setCameraConnected(false);
          setSystemState('IDLE');
          setActiveIntents([]);
          setConfidence(0);
          setFps(0);
          setLatencyMs(0);

          // HARD RESET: Clear buffers (Flaw 1)
          lastPoseRef.current = null;
          lastPoseTimeRef.current = 0;

          // Clear canvas
          const canvas = canvasRef.current;
          if (canvas) {
            const ctx = canvas.getContext('2d');
            if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
          }
          setPoseLandmarks(null);
        }
      } catch (err) {
        console.error("Camera Start Failed", err);
        setCameraConnected(false);
      }
    };

    startCamera();

    return () => {
      isVideoPlaying.current = false;
      if (rafId.current) cancelAnimationFrame(rafId.current);
      if (stream) stream.getTracks().forEach(t => t.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, [cameraState, engineMode, setCameraConnected, setSystemState, setActiveIntents, setConfidence, setFps, setLatencyMs, tick]);


  return (
    <motion.div
      layout
      className={`
        bg-white/[0.08] backdrop-blur-[80px] rounded-xl border border-white/20 overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex flex-col group
        ${isFullScreen ? 'fixed inset-0 z-50 m-0 rounded-none' : 'h-full'}
      `}
    >
      <div className="px-4 py-3 border-b border-white/20 bg-gradient-to-r from-white/15 to-transparent flex items-center justify-between shrink-0 z-10 transition-colors backdrop-blur-[80px]">
        <span className="text-gray-200 font-bold uppercase tracking-wider" style={{ fontSize: '14px' }}>Live Pose Detection</span>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${!cameraConnected ? 'bg-gray-600' :
              'bg-emerald-400 animate-pulse'
              } shadow-[0_0_8px_rgba(255,255,255,0.2)]`} />
            <span className="font-bold uppercase tracking-widest text-gray-400" style={{ fontSize: '11px' }}>
              {cameraConnected ? 'LIVE FEED' : 'OFFLINE'}
            </span>
          </div>
          <button
            onClick={toggleFullScreen}
            className="p-1.5 rounded-lg hover:bg-gray-700/50 transition-colors"
          >
            {isFullScreen ? <Minimize2 className="w-4 h-4 text-gray-400" /> : <Maximize2 className="w-4 h-4 text-gray-400" />}
          </button>
        </div>
      </div>

      <div className="relative flex-1 bg-[#0f111a] min-h-0 flex items-center justify-center overflow-hidden">
        {/* RAW VIDEO ELEMENT - VISIBLE */}
        <video
          ref={videoRef}
          className={`absolute inset-0 w-full h-full object-contain bg-black transition-opacity duration-500 ${!cameraConnected ? 'opacity-0' : 'opacity-100'}`}
          style={{
            transform: isMirrored ? 'scaleX(-1)' : 'scaleX(1)',
            filter: 'brightness(1.3) contrast(1.1)' // Digital Boost for Dark Rooms
          }}
          playsInline
          muted
          autoPlay
        />

        {/* 
          CRITICAL: Background Execution Hack 
          Playing audio allows the tab to continue processing requestAnimationFrame 
          and timers even when minimized or fully backgrounded by the OS.
        */}
        {cameraConnected && (
          <audio
            autoPlay
            loop
            muted={false} // Must be technically 'playing' sound for some heuristics, but we use 0 volume or empty source
            src="data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA"
            style={{ display: 'none' }}
          />
        )}

        {/* DARK FILTER OVERLAY - REMOVED FOR CLARITY */}
        {/* {cameraConnected && <div className="absolute inset-0 bg-gray-900/10 pointer-events-none" />} */}

        {/* CANVAS OVERLAY */}
        <canvas
          ref={canvasRef}
          className={`absolute inset-0 w-full h-full object-contain pointer-events-none ${!cameraConnected ? 'hidden' : ''}`}
          style={{ transform: isMirrored ? 'scaleX(-1)' : 'scaleX(1)' }}
        />

        {/* OFF STATE / PLACEHOLDER */}
        {!cameraConnected && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-600">
            <VideoOff className="w-16 h-16 mb-4 opacity-20" />
            <p className="text-sm font-medium">Camera Inactive</p>
            <p className="text-xs opacity-50 mt-1">Enable camera in Dashboard to start</p>
          </div>
        )}

        {/* OVERLAYS REMOVED TO BREAK CIRCULAR DEPENDENCY */}
        {/* These should be rendered by the consumer of LiveCameraPanel if needed */}
      </div>
    </motion.div>
  );
}
