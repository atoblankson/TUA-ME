"use client";

import React, { useCallback, useEffect, useRef, type FC } from "react";
import { Renderer, Program, Mesh, Triangle, Vec3, type OGLRenderingContext } from "ogl";
import { cn } from "@/lib/utils";

interface VoicePoweredOrbProps {
  className?: string;
  hue?: number;
  enableVoiceControl?: boolean;
  /** Drives a gentle simulated swirl/pulse when Web Speech API owns the mic. */
  simulatedListening?: boolean;
  voiceSensitivity?: number;
  maxRotationSpeed?: number;
  maxHoverIntensity?: number;
  onVoiceDetected?: (detected: boolean) => void;
}

const DEFAULT_PALETTE = {
  orbTop: "#E17DB7",
  orbUpper: "#E78FC4",
  orbMid: "#DDCBE6",
  orbLow: "#D5E1EF",
  orbAqua: "#A6CEE6",
  rimTop: "#D57EB5",
  rimSide: "#C7ABD3",
  rimBottom: "#90A2D6",
  glowTop: "#ECDBE7",
  glowBottom: "#BCDEE5",
} as const;

function parseCssColor(value: string, fallbackHex: string): [number, number, number] {
  const raw = (value || fallbackHex).trim();
  const hexMatch = /^#([0-9a-f]{6})$/i.exec(raw);
  if (hexMatch) {
    const n = parseInt(hexMatch[1], 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  const rgbMatch = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(raw);
  if (rgbMatch) {
    return [Number(rgbMatch[1]) / 255, Number(rgbMatch[2]) / 255, Number(rgbMatch[3]) / 255];
  }
  const fb = parseInt(fallbackHex.slice(1), 16);
  return [((fb >> 16) & 255) / 255, ((fb >> 8) & 255) / 255, (fb & 255) / 255];
}

function readPaletteUniforms(el: HTMLElement) {
  const styles = getComputedStyle(el);
  const read = (cssVar: string, fallback: string) =>
    new Vec3(...parseCssColor(styles.getPropertyValue(cssVar), fallback));
  return {
    uOrbTop: read("--orb-top", DEFAULT_PALETTE.orbTop),
    uOrbUpper: read("--orb-upper", DEFAULT_PALETTE.orbUpper),
    uOrbMid: read("--orb-mid", DEFAULT_PALETTE.orbMid),
    uOrbLow: read("--orb-low", DEFAULT_PALETTE.orbLow),
    uOrbAqua: read("--orb-aqua", DEFAULT_PALETTE.orbAqua),
    uRimTop: read("--rim-top", DEFAULT_PALETTE.rimTop),
    uRimSide: read("--rim-side", DEFAULT_PALETTE.rimSide),
    uRimBottom: read("--rim-bottom", DEFAULT_PALETTE.rimBottom),
    uGlowTop: read("--glow-top", DEFAULT_PALETTE.glowTop),
    uGlowBottom: read("--glow-bottom", DEFAULT_PALETTE.glowBottom),
  };
}

const VERT_SHADER = /* glsl */ `
  precision highp float;
  attribute vec2 position;
  attribute vec2 uv;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

const FRAG_SHADER = /* glsl */ `
  precision highp float;

  uniform float iTime;
  uniform vec3 iResolution;
  uniform float hue;
  uniform float hover;
  uniform float rot;
  uniform float hoverIntensity;

  uniform vec3 uOrbTop;
  uniform vec3 uOrbUpper;
  uniform vec3 uOrbMid;
  uniform vec3 uOrbLow;
  uniform vec3 uOrbAqua;
  uniform vec3 uRimTop;
  uniform vec3 uRimSide;
  uniform vec3 uRimBottom;
  uniform vec3 uGlowTop;
  uniform vec3 uGlowBottom;

  varying vec2 vUv;

  vec3 rgb2yiq(vec3 c) {
    float y = dot(c, vec3(0.299, 0.587, 0.114));
    float i = dot(c, vec3(0.596, -0.274, -0.322));
    float q = dot(c, vec3(0.211, -0.523, 0.312));
    return vec3(y, i, q);
  }

  vec3 yiq2rgb(vec3 c) {
    float r = c.x + 0.956 * c.y + 0.621 * c.z;
    float g = c.x - 0.272 * c.y - 0.647 * c.z;
    float b = c.x - 1.106 * c.y + 1.703 * c.z;
    return vec3(r, g, b);
  }

  vec3 adjustHue(vec3 color, float hueDeg) {
    float hueRad = hueDeg * 3.14159265 / 180.0;
    vec3 yiq = rgb2yiq(color);
    float cosA = cos(hueRad);
    float sinA = sin(hueRad);
    float i = yiq.y * cosA - yiq.z * sinA;
    float q = yiq.y * sinA + yiq.z * cosA;
    yiq.y = i;
    yiq.z = q;
    return yiq2rgb(yiq);
  }

  vec3 hash33(vec3 p3) {
    p3 = fract(p3 * vec3(0.1031, 0.11369, 0.13787));
    p3 += dot(p3, p3.yxz + 19.19);
    return -1.0 + 2.0 * fract(vec3(
      p3.x + p3.y,
      p3.x + p3.z,
      p3.y + p3.z
    ) * p3.zyx);
  }

  float snoise3(vec3 p) {
    const float K1 = 0.333333333;
    const float K2 = 0.166666667;
    vec3 i = floor(p + (p.x + p.y + p.z) * K1);
    vec3 d0 = p - (i - (i.x + i.y + i.z) * K2);
    vec3 e = step(vec3(0.0), d0 - d0.yzx);
    vec3 i1 = e * (1.0 - e.zxy);
    vec3 i2 = 1.0 - e.zxy * (1.0 - e);
    vec3 d1 = d0 - (i1 - K2);
    vec3 d2 = d0 - (i2 - K1);
    vec3 d3 = d0 - 0.5;
    vec4 h = max(0.6 - vec4(
      dot(d0, d0),
      dot(d1, d1),
      dot(d2, d2),
      dot(d3, d3)
    ), 0.0);
    vec4 n = h * h * h * h * vec4(
      dot(d0, hash33(i)),
      dot(d1, hash33(i + i1)),
      dot(d2, hash33(i + i2)),
      dot(d3, hash33(i + 1.0))
    );
    return dot(vec4(31.316), n);
  }

  vec4 extractAlpha(vec3 colorIn) {
    float a = max(max(colorIn.r, colorIn.g), colorIn.b);
    return vec4(colorIn.rgb / (a + 1e-5), a);
  }

  const float innerRadius = 0.38;
  const float noiseScale = 0.65;

  float light1(float intensity, float attenuation, float dist) {
    return intensity / (1.0 + dist * attenuation);
  }

  float light2(float intensity, float attenuation, float dist) {
    return intensity / (1.0 + dist * dist * attenuation);
  }

  vec4 draw(vec2 uv) {
    vec3 color1 = adjustHue(mix(uOrbTop, uOrbUpper, 0.35), hue);
    vec3 color2 = adjustHue(mix(uOrbAqua, uOrbLow, 0.35), hue);
    vec3 color3 = adjustHue(mix(uRimBottom, uRimSide, 0.5), hue);
    vec3 midTint = adjustHue(uOrbMid, hue);
    vec3 rimTopTint = adjustHue(uRimTop, hue);
    vec3 glowTint = adjustHue(mix(uGlowBottom, uGlowTop, 0.5), hue);

    float ang = atan(uv.y, uv.x);
    float len = length(uv);
    float invLen = len > 0.0 ? 1.0 / len : 0.0;

    float n0 = snoise3(vec3(uv * noiseScale, iTime * 0.5)) * 0.5 + 0.5;
    float r0 = mix(mix(innerRadius, 1.0, 0.45), mix(innerRadius, 1.0, 0.62), n0);
    float d0 = distance(uv, (r0 * invLen) * uv);
    float v0 = light1(1.0, 5.5, d0);
    v0 *= smoothstep(r0 * 1.12, r0 * 0.94, len);
    float cl = cos(ang + iTime * 2.0) * 0.5 + 0.5;

    float a = iTime * -1.0;
    vec2 pos = vec2(cos(a), sin(a)) * r0;
    float d = distance(uv, pos);
    float v1 = light2(1.5, 4.0, d);
    v1 *= light1(1.0, 32.0, d0);

    float v2 = smoothstep(1.0, mix(innerRadius, 1.0, 0.68 + n0 * 0.14), len);
    float v3 = smoothstep(innerRadius, mix(innerRadius, 1.0, 0.35), len);

    vec3 ringBand = mix(mix(color1, midTint, 0.28), color2, cl);
    vec3 col = mix(mix(color3, rimTopTint, 0.35), ringBand, v0);
    vec3 orbGlow = mix(col, glowTint, 0.25) * v1;
    col = (col + orbGlow) * v2 * v3;
    col = clamp(col, 0.0, 1.0);

    return extractAlpha(col);
  }

  vec4 mainImage(vec2 fragCoord) {
    vec2 center = iResolution.xy * 0.5;
    float size = min(iResolution.x, iResolution.y);
    vec2 uv = (fragCoord - center) / size * 2.0;

    float angle = rot;
    float s = sin(angle);
    float c = cos(angle);
    uv = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y);

    uv.x += hover * hoverIntensity * 0.1 * sin(uv.y * 10.0 + iTime);
    uv.y += hover * hoverIntensity * 0.1 * sin(uv.x * 10.0 + iTime);

    return draw(uv);
  }

  void main() {
    vec2 fragCoord = vUv * iResolution.xy;
    gl_FragColor = mainImage(fragCoord);
  }
`;

export const VoicePoweredOrb: FC<VoicePoweredOrbProps> = ({
  className,
  hue = 0,
  enableVoiceControl = false,
  simulatedListening = false,
  voiceSensitivity = 1.5,
  maxRotationSpeed = 1.2,
  maxHoverIntensity = 0.8,
  onVoiceDetected,
}) => {
  const ctnDom = useRef<HTMLDivElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const microphoneRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const dataArrayRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const isMicrophoneInitializedRef = useRef(false);

  const hueRef = useRef(hue);
  const enableVoiceControlRef = useRef(enableVoiceControl);
  const simulatedListeningRef = useRef(simulatedListening);
  const voiceSensitivityRef = useRef(voiceSensitivity);
  const maxRotationSpeedRef = useRef(maxRotationSpeed);
  const maxHoverIntensityRef = useRef(maxHoverIntensity);
  const onVoiceDetectedRef = useRef(onVoiceDetected);

  useEffect(() => { hueRef.current = hue; }, [hue]);
  useEffect(() => { enableVoiceControlRef.current = enableVoiceControl; }, [enableVoiceControl]);
  useEffect(() => { simulatedListeningRef.current = simulatedListening; }, [simulatedListening]);
  useEffect(() => { voiceSensitivityRef.current = voiceSensitivity; }, [voiceSensitivity]);
  useEffect(() => { maxRotationSpeedRef.current = maxRotationSpeed; }, [maxRotationSpeed]);
  useEffect(() => { maxHoverIntensityRef.current = maxHoverIntensity; }, [maxHoverIntensity]);
  useEffect(() => { onVoiceDetectedRef.current = onVoiceDetected; }, [onVoiceDetected]);

  const stopMicrophone = useCallback(() => {
    try {
      isMicrophoneInitializedRef.current = false;
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
      }
      if (microphoneRef.current) {
        microphoneRef.current.disconnect();
        microphoneRef.current = null;
      }
      if (analyserRef.current) {
        analyserRef.current.disconnect();
        analyserRef.current = null;
      }
      if (audioContextRef.current && audioContextRef.current.state !== "closed") {
        void audioContextRef.current.close();
        audioContextRef.current = null;
      }
      dataArrayRef.current = null;
    } catch (error) {
      console.warn("Error stopping microphone:", error);
    }
  }, []);

  const initMicrophone = useCallback(async () => {
    try {
      stopMicrophone();

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          sampleRate: 44100,
        },
      });

      mediaStreamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioContextRef.current = new AudioCtx();

      if (audioContextRef.current.state === "suspended") {
        await audioContextRef.current.resume();
      }

      analyserRef.current = audioContextRef.current.createAnalyser();
      microphoneRef.current = audioContextRef.current.createMediaStreamSource(stream);

      analyserRef.current.fftSize = 512;
      analyserRef.current.smoothingTimeConstant = 0.3;
      analyserRef.current.minDecibels = -90;
      analyserRef.current.maxDecibels = -10;

      microphoneRef.current.connect(analyserRef.current);
      dataArrayRef.current = new Uint8Array(analyserRef.current.frequencyBinCount);
      isMicrophoneInitializedRef.current = true;
      return true;
    } catch (error) {
      console.warn("Microphone access denied or not available:", error);
      isMicrophoneInitializedRef.current = false;
      return false;
    }
  }, [stopMicrophone]);

  useEffect(() => {
    const container = ctnDom.current;
    if (!container) return;

    let rendererInstance: Renderer | null = null;
    let glContext: OGLRenderingContext | null = null;
    let rafId = 0;
    let program: Program | null = null;

    const analyzeAudio = () => {
      if (!analyserRef.current || !dataArrayRef.current) return 0;
      analyserRef.current.getByteFrequencyData(dataArrayRef.current);

      let sum = 0;
      for (let i = 0; i < dataArrayRef.current.length; i++) {
        const value = dataArrayRef.current[i] / 255;
        sum += value * value;
      }
      const rms = Math.sqrt(sum / dataArrayRef.current.length);
      return Math.min(rms * voiceSensitivityRef.current * 3.0, 1);
    };

    try {
      rendererInstance = new Renderer({
        alpha: true,
        premultipliedAlpha: false,
        antialias: true,
        dpr: window.devicePixelRatio || 1,
      });
      glContext = rendererInstance.gl;
      glContext.clearColor(0, 0, 0, 0);
      glContext.enable(glContext.BLEND);
      glContext.blendFunc(glContext.SRC_ALPHA, glContext.ONE_MINUS_SRC_ALPHA);

      while (container.firstChild) {
        container.removeChild(container.firstChild);
      }
      container.appendChild(glContext.canvas);

      const palette = readPaletteUniforms(container);
      const geometry = new Triangle(glContext);
      program = new Program(glContext, {
        vertex: VERT_SHADER,
        fragment: FRAG_SHADER,
        uniforms: {
          iTime: { value: 0 },
          iResolution: {
            value: new Vec3(
              glContext.canvas.width,
              glContext.canvas.height,
              glContext.canvas.width / Math.max(1, glContext.canvas.height)
            ),
          },
          hue: { value: hueRef.current },
          hover: { value: 0 },
          rot: { value: 0 },
          hoverIntensity: { value: 0 },
          uOrbTop: { value: palette.uOrbTop },
          uOrbUpper: { value: palette.uOrbUpper },
          uOrbMid: { value: palette.uOrbMid },
          uOrbLow: { value: palette.uOrbLow },
          uOrbAqua: { value: palette.uOrbAqua },
          uRimTop: { value: palette.uRimTop },
          uRimSide: { value: palette.uRimSide },
          uRimBottom: { value: palette.uRimBottom },
          uGlowTop: { value: palette.uGlowTop },
          uGlowBottom: { value: palette.uGlowBottom },
        },
      });

      const mesh = new Mesh(glContext, { geometry, program });

      const resize = () => {
        if (!container || !rendererInstance || !glContext) return;
        const dpr = window.devicePixelRatio || 1;
        const width = container.clientWidth;
        const height = container.clientHeight;
        if (width === 0 || height === 0) return;

        rendererInstance.setSize(width * dpr, height * dpr);
        glContext.canvas.style.width = `${width}px`;
        glContext.canvas.style.height = `${height}px`;

        if (program) {
          program.uniforms.iResolution.value.set(
            glContext.canvas.width,
            glContext.canvas.height,
            glContext.canvas.width / Math.max(1, glContext.canvas.height)
          );
        }
      };

      window.addEventListener("resize", resize);
      const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
      ro?.observe(container);
      resize();

      let lastTime = 0;
      let currentRot = 0;
      let currentHue = hueRef.current;
      let lastDetected = false;
      const baseRotationSpeed = 0.25;

      const update = (t: number) => {
        rafId = requestAnimationFrame(update);
        if (!program) return;

        const dt = lastTime ? Math.min((t - lastTime) * 0.001, 0.1) : 0.016;
        lastTime = t;
        program.uniforms.iTime.value = t * 0.001;

        currentHue += (hueRef.current - currentHue) * 0.1;
        program.uniforms.hue.value = currentHue;

        let targetHover = 0;
        let targetIntensity = 0;
        let detected = false;

        if (enableVoiceControlRef.current && isMicrophoneInitializedRef.current) {
          const voiceLevel = analyzeAudio();
          detected = voiceLevel > 0.1;

          const voiceRotationSpeed =
            baseRotationSpeed + voiceLevel * maxRotationSpeedRef.current * 2.0;
          if (voiceLevel > 0.05) {
            currentRot += dt * voiceRotationSpeed;
          } else {
            currentRot += dt * 0.12;
          }

          targetHover = Math.min(voiceLevel * 2.0, 1.0);
          targetIntensity = Math.min(
            voiceLevel * maxHoverIntensityRef.current * 0.8,
            maxHoverIntensityRef.current
          );
        } else if (simulatedListeningRef.current) {
          const pulseWave = 0.55 + 0.45 * Math.sin(t * 0.0055);
          currentRot += dt * (baseRotationSpeed + pulseWave * 0.9);
          targetHover = 0.45 + pulseWave * 0.4;
          targetIntensity = maxHoverIntensityRef.current * 0.65;
          detected = true;
        } else {
          currentRot += dt * 0.12;
        }

        if (detected !== lastDetected) {
          lastDetected = detected;
          onVoiceDetectedRef.current?.(detected);
        }

        program.uniforms.hover.value += (targetHover - program.uniforms.hover.value) * 0.15;
        program.uniforms.hoverIntensity.value +=
          (targetIntensity - program.uniforms.hoverIntensity.value) * 0.15;
        program.uniforms.rot.value = currentRot;

        if (rendererInstance && glContext) {
          glContext.clear(glContext.COLOR_BUFFER_BIT | glContext.DEPTH_BUFFER_BIT);
          rendererInstance.render({ scene: mesh });
        }
      };

      rafId = requestAnimationFrame(update);

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener("resize", resize);
        ro?.disconnect();

        if (container && glContext && glContext.canvas) {
          try {
            if (container.contains(glContext.canvas)) {
              container.removeChild(glContext.canvas);
            }
          } catch (error) {
            console.warn("Canvas cleanup error:", error);
          }
        }

        stopMicrophone();
        if (glContext) {
          glContext.getExtension("WEBGL_lose_context")?.loseContext();
        }
      };
    } catch (error) {
      console.error("Error initializing Voice Powered Orb:", error);
      if (container && container.firstChild) {
        container.removeChild(container.firstChild);
      }
      return undefined;
    }
  }, [stopMicrophone]);

  useEffect(() => {
    let cancelled = false;

    const syncMic = async () => {
      if (enableVoiceControl) {
        const ok = await initMicrophone();
        if (cancelled && ok) {
          stopMicrophone();
        }
      } else {
        stopMicrophone();
      }
    };

    void syncMic();

    return () => {
      cancelled = true;
      stopMicrophone();
    };
  }, [enableVoiceControl, initMicrophone, stopMicrophone]);

  return <div ref={ctnDom} className={cn("relative h-full w-full", className)} />;
};
