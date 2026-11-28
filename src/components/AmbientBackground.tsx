import { useEffect, useRef } from "react";

const AURORA_VERT = `#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const AURORA_FRAG = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform float uTime;
uniform vec3 uStops[4];
uniform vec3 uPointer;
uniform float uLightMode;
out vec4 outColor;

vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m; m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

float smootherstep(float edge0, float edge1, float x) {
  float t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

vec3 oklabToLinear(vec3 c) {
  float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  return vec3(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
  );
}

vec3 toSrgb(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

vec3 ramp(float t) {
  float x = clamp(t, 0.0, 1.0) * 3.0;
  int i = int(min(floor(x), 2.0));
  float f = smoothstep(0.0, 1.0, x - float(i));
  vec3 lch = mix(uStops[i], uStops[i + 1], f);
  /* In light mode keep chroma rich & slightly deeper so silk ribbons stand out cleanly */
  lch.x = mix(lch.x, lch.x * 0.86, uLightMode);
  lch.y = mix(lch.y, lch.y * 1.18, uLightMode);
  return toSrgb(oklabToLinear(vec3(lch.x, lch.y * cos(lch.z), lch.y * sin(lch.z))));
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  float y = frag.y / uResolution.y;
  float u = frag.x / uResolution.x;
  float X = (frag.x - uResolution.x * 0.5) / uResolution.y;
  float t = uTime;
  float reach = uPointer.z * exp(-pow((X - uPointer.x) / 0.45, 2.0));

  vec3 glow = vec3(0.0);
  float cover = 0.0;
  for (int k = 0; k < 3; k++) {
    float layer = float(k);
    float seed = layer * 13.7;
    float pace = t * (0.95 - layer * 0.22);
    float warp = snoise(vec2(X * 0.45 + pace * 0.025 + seed, pace * 0.055 + seed));
    float wave = snoise(vec2(X * 0.78 + warp * 0.38 - pace * 0.032 + seed, pace * 0.075 - seed)) * 0.7
      + snoise(vec2(X * 1.55 + warp * 0.5 + pace * 0.045 - seed, pace * 0.1 + seed * 0.5)) * 0.3;
    float hem = 0.46 + layer * 0.11 + wave * 0.19 + reach * 0.11 * (layer < 0.5 ? 1.0 : 0.45);
    float rise = hem - y;
    float body = pow(smootherstep(-0.24, 0.38, rise), 1.6);
    float lobes = 0.82 + 0.18 * snoise(vec2(X * 0.92 - pace * 0.028 + seed, y * 0.35 + pace * 0.04));
    float w = layer < 0.5 ? 0.85 : (layer < 1.5 ? 0.45 : 0.24);
    float alpha = clamp(body * lobes * w, 0.0, 1.0);
    vec3 tint = ramp(u + 0.08 * sin(pace * 0.09 + layer * 1.9) + layer * 0.16);
    glow = 1.0 - (1.0 - glow) * (1.0 - tint * alpha);
    cover = 1.0 - (1.0 - cover) * (1.0 - alpha);
  }

  float strength = mix(0.86, 0.62, uLightMode);
  glow *= strength;
  cover *= strength;
  outColor = vec4(glow, clamp(cover, 0.0, 1.0));
}`;

function hexToOklab(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  let r = ((n >> 16) & 255) / 255;
  let g = ((n >> 8) & 255) / 255;
  let b = (n & 255) / 255;
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  r = lin(r);
  g = lin(g);
  b = lin(b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export default function AmbientBackground() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let rafCss = 0;
    let pointerX = 0;
    let pointerStr = 0;
    let targetStr = 0;

    const onMove = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth) * 100;
      const ny = (e.clientY / window.innerHeight) * 100;
      pointerX = (e.clientX - window.innerWidth * 0.5) / window.innerHeight;
      targetStr = 0.75;
      if (!rafCss) {
        rafCss = requestAnimationFrame(() => {
          rafCss = 0;
          wrap.style.setProperty("--ax", `${nx.toFixed(2)}%`);
          wrap.style.setProperty("--ay", `${ny.toFixed(2)}%`);
        });
      }
    };
    window.addEventListener("mousemove", onMove, { passive: true });

    const gl = canvas.getContext("webgl2", { alpha: true, antialias: false });
    if (!gl) {
      return () => {
        window.removeEventListener("mousemove", onMove);
        if (rafCss) cancelAnimationFrame(rafCss);
      };
    }

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };

    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, AURORA_VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, AURORA_FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      return () => {
        window.removeEventListener("mousemove", onMove);
        if (rafCss) cancelAnimationFrame(rafCss);
      };
    }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "aPosition");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const U = (n: string) => gl.getUniformLocation(prog, n);
    const stops = ["#4338ca", "#7c3aed", "#d97706", "#ffb020"].map(hexToOklab);
    gl.uniform3fv(U("uStops"), new Float32Array(stops.flat()));

    const applyTheme = () => {
      const light = document.documentElement.dataset.theme === "light";
      gl.uniform1f(U("uLightMode"), light ? 1 : 0);
    };
    applyTheme();
    const themeObs = new MutationObserver(applyTheme);
    themeObs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(U("uResolution"), canvas.width, canvas.height);
    };
    window.addEventListener("resize", resize);
    resize();

    let alive = true;
    let rafGl = 0;
    const t0 = performance.now();

    const frame = (now: number) => {
      if (!alive) return;
      pointerStr += (targetStr - pointerStr) * 0.06;
      targetStr *= 0.96;
      gl.uniform1f(U("uTime"), (now - t0) / 1000);
      gl.uniform3f(U("uPointer"), pointerX, 0.5, pointerStr);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      rafGl = requestAnimationFrame(frame);
    };
    rafGl = requestAnimationFrame(frame);

    return () => {
      alive = false;
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("resize", resize);
      themeObs.disconnect();
      if (rafCss) cancelAnimationFrame(rafCss);
      if (rafGl) cancelAnimationFrame(rafGl);
    };
  }, []);

  return (
    <div ref={wrapRef} className="ambient-bg" aria-hidden="true">
      <canvas ref={canvasRef} className="ambient-aurora-canvas" />
      <div className="ambient-glow" />
      <div className="ambient-grid" />
    </div>
  );
}
