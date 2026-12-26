// The hero's moving layer: the ANUBIS eye in silver, with stars bending around it.
//
// Written straight on WebGL so it stays light on any laptop or phone: one draw call for the eye,
// one for the stars, no post-processing, no reflection maps. What the metal reflects (a few long
// light strips) is computed in the shader from the direction of the reflected ray.
// The page never depends on it: a still picture of the same eye is there first, and stays if the
// device has no graphics acceleration or can't keep up (see "Governor").

import type { Theme } from "@/lib/theme";
import { isSoftwareRenderer } from "@/lib/webgl";

const EYE_VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPosition;
uniform vec2 uTurn;    // yaw, pitch
uniform vec2 uCenter;  // clip space
uniform vec2 uScale;   // clip units per logo width, at the eye's centre
uniform float uDistance;
out vec3 vPos;
void main() {
  vec3 a = aPosition / 16384.0;
  float cy = cos(uTurn.x), sy = sin(uTurn.x), cx = cos(uTurn.y), sx = sin(uTurn.y);
  vec3 p = vec3(a.x * cy + a.z * sy, a.y, a.z * cy - a.x * sy);
  p = vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);
  vPos = p;
  float w = 1.0 - p.z / uDistance;
  gl_Position = vec4(p.xy * uScale + uCenter * w, -p.z * 0.5 * w, w);
}`;

const EYE_FRAGMENT = `#version 300 es
precision highp float;
in vec3 vPos;
uniform float uDistance;
uniform float uLight;  // 0 dark theme, 1 light theme
uniform float uSweep;
out vec4 color;

// A light strip in the room around the eye: brightness of the ray d hitting a w x h panel that
// stands at p and faces the centre. "soft" is the blur of slightly rough metal.
float strip(vec3 d, vec3 p, vec2 size, float soft) {
  float dist = length(p);
  vec3 n = p / dist;
  float c = dot(d, n);
  if (c <= 0.05) return 0.0;
  vec3 q = d * (dist / c);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.001), n));
  vec2 local = abs(vec2(dot(q, right), dot(q, cross(n, right))));
  float s = soft * dist;
  vec2 k = 1.0 - smoothstep(size * 0.5 - s, size * 0.5 + s, local);
  // A narrow strip blurred wider than itself keeps its total light.
  return k.x * k.y * min(1.0, size.x / (2.0 * s));
}

vec3 nightRoom(vec3 d) {
  float v = 0.15 + 0.05 * d.y + 0.24 * strip(d, vec3(0.0, 2.0, 7.0), vec2(12.0, 8.0), 0.16)
    + 4.0 * strip(d, vec3(3.0, 0.0, 3.0), vec2(0.2, 8.0), 0.07)
    + 2.0 * strip(d, vec3(-3.0, 1.0, 2.0), vec2(0.1, 6.0), 0.07)
    + 1.2 * strip(d, vec3(0.0, 5.0, -1.0), vec2(8.0, 0.4), 0.09)
    + 2.5 * strip(d, vec3(7.0, 0.0, 0.0), vec2(0.4, 10.0), 0.07)
    + 1.5 * strip(d, vec3(-7.0, 0.0, 0.0), vec2(0.4, 10.0), 0.07)
    + 6.0 * strip(d, vec3(uSweep, 0.0, 4.0), vec2(0.35, 10.0), 0.07);
  return vec3(0.93, 0.96, 1.0) * v;
}

vec3 dayRoom(vec3 d) {
  float v = 0.30 + 1.1 * strip(d, vec3(0.0, 4.0, 6.0), vec2(14.0, 5.0), 0.14);
  v *= 1.0 - 0.95 * min(1.0, 2.0 * strip(d, vec3(2.5, 0.0, 3.0), vec2(0.7, 9.0), 0.08));
  v *= 1.0 - 0.95 * min(1.0, 2.0 * strip(d, vec3(-3.5, 0.0, 2.5), vec2(1.1, 9.0), 0.08));
  v *= 1.0 - 0.9 * strip(d, vec3(0.0, -5.0, 2.0), vec2(14.0, 3.0), 0.12);
  v *= 1.0 - 0.9 * min(1.0, 2.0 * strip(d, vec3(uSweep, 0.0, 4.0), vec2(0.35, 10.0), 0.07));
  return vec3(v);
}

void main() {
  // Every facet of the cast metal is flat, so its normal comes from the surface itself.
  vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
  vec3 view = normalize(vec3(0.0, 0.0, uDistance) - vPos);
  float facing = clamp(dot(n, view), 0.0, 1.0);
  vec3 d = reflect(-view, n);
  vec3 room = uLight < 0.001 ? nightRoom(d) : uLight > 0.999 ? dayRoom(d) : mix(nightRoom(d), dayRoom(d), uLight);
  float edge = pow(1.0 - facing, 5.0);
  vec3 metal = mix(vec3(0.60, 0.62, 0.65), vec3(1.0), edge);
  // A breath of colour where light grazes the metal, like a thin oxide film.
  vec3 film = 1.0 + 0.12 * (1.0 - facing) * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + facing * 1.6));
  vec3 c = room * metal * film;
  // Cool light from behind draws the rim.
  c += vec3(0.80, 0.87, 0.95) * pow(max(dot(d, normalize(vec3(-4.0, 3.0, -3.0))), 0.0), 24.0) * mix(0.9, 0.3, uLight);
  // Filmic curve (ACES fit), then display gamma.
  c *= 0.9;
  c = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
  color = vec4(pow(c, vec3(1.0 / 2.2)), 1.0);
}`;

const STAR_VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec4 aStar;  // x, y, depth 0..1 (1 = near), brightness
uniform vec2 uCenter;
uniform vec2 uShift;
uniform float uAspect;
uniform float uRing;
uniform float uPixels;
uniform float uTime;
out float vGain;
void main() {
  float near = aStar.z;
  vec2 p = aStar.xy + uShift * mix(0.03, 0.16, near) + vec2(uTime * mix(0.0016, 0.006, near), 0.0);
  p = fract(p * 0.5 + 0.5) * 2.2 - 1.1;
  // Stars behind the eye are pushed outward like light passing a heavy body.
  vec2 d = p - uCenter;
  d.x *= uAspect;
  float r = max(length(d), 1e-3);
  float behind = 1.0 - near;
  vec2 off = d / r * min(uRing * uRing / r, 0.35) * behind;
  off.x /= uAspect;
  gl_Position = vec4(p + off, 0.9, 1.0);
  vGain = aStar.w * (1.0 + behind * 0.6 * min(uRing * uRing / (r * r), 2.5));
  gl_PointSize = uPixels * mix(1.7, 3.4, near) * mix(0.7, 1.2, aStar.w);
}`;

const STAR_FRAGMENT = `#version 300 es
precision mediump float;
in float vGain;
uniform vec3 uInk;
uniform float uOpacity;
out vec4 color;
void main() {
  float a = min(smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5)) * vGain * uOpacity, 1.0);
  color = vec4(uInk * a, a);
}`;

const STREAK_VERTEX = `#version 300 es
precision highp float;
uniform vec4 uStreak;  // head x, y and direction, in units of half the height
uniform float uAspect;
out vec2 vUv;
void main() {
  vUv = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  vec2 dir = uStreak.zw;
  vec2 p = uStreak.xy - dir * (1.0 - vUv.x) * 0.6 + vec2(-dir.y, dir.x) * (vUv.y - 0.5) * 0.006;
  gl_Position = vec4(p.x / uAspect, p.y, 0.9, 1.0);
}`;

const STREAK_FRAGMENT = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform float uOpacity;
out vec4 color;
void main() {
  float a = pow(vUv.x, 2.2) * (1.0 - abs(vUv.y * 2.0 - 1.0)) * uOpacity;
  color = vec4(vec3(0.04) * a, a);
}`;

/** Logo widths between the camera and the eye. */
const DISTANCE = 3.1;
const STARS = 420;
/** The moment (s) shown in the still picture; motion starts from it, so the hand-over is invisible. */
export const START = 1;
/** After this long without the mouse (and always on touch screens) the eye drifts on its own. */
const IDLE_MS = 2500;
/** Drawing buffer never gets larger than this, whatever the screen. */
const MAX_PIXELS = 1_800_000;

type Program = { program: WebGLProgram; at: (name: string) => WebGLUniformLocation | null };

export type HeroEye = { setTheme(theme: Theme): void; setActive(active: boolean): void; destroy(): void };

/**
 * Starts drawing on `canvas`. `spot` is the still picture's box: the 3D eye takes exactly its
 * place. `calm`: the visitor asked for less motion, so the eye only sways a little. `still`: draw only the eye at that moment (tools/hero-eye makes the pictures with it).
 * Resolves to null when the device should keep the still picture.
 */
export async function startHeroEye(
  canvas: HTMLCanvasElement,
  spot: HTMLElement,
  options: { theme: Theme; onFirstFrame: () => void; onStop: (reason: "slow" | "lost") => void; signal: AbortSignal; calm?: boolean; still?: number },
): Promise<HeroEye | null> {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    depth: true,
    // Software rendering would eat the processor: keep the picture instead.
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl || isSoftwareRenderer(gl)) return null;

  const mesh = await fetch("/hero/eye.bin", { signal: options.signal }).then((r) => (r.ok ? r.arrayBuffer() : null));
  if (!mesh) return null;

  // Compile everything at once and let the driver work in the background while the page stays responsive.
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const make = (vertex: string, fragment: string): Program => {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    const known = new Map<string, WebGLUniformLocation | null>();
    return {
      program,
      at: (name) => {
        if (!known.has(name)) known.set(name, gl.getUniformLocation(program, name));
        return known.get(name)!;
      },
    };
  };
  const eye = make(EYE_VERTEX, EYE_FRAGMENT);
  const stars = make(STAR_VERTEX, STAR_FRAGMENT);
  const streak = make(STREAK_VERTEX, STREAK_FRAGMENT);
  const programs = [eye, stars, streak];
  if (parallel) {
    while (!programs.every((p) => gl.getProgramParameter(p.program, parallel.COMPLETION_STATUS_KHR))) {
      await new Promise((r) => setTimeout(r, 30));
      if (options.signal.aborted || gl.isContextLost()) return null;
    }
  }
  if (options.signal.aborted || !programs.every((p) => gl.getProgramParameter(p.program, gl.LINK_STATUS))) return null;

  const [vertices, indices] = new Uint32Array(mesh, 0, 2);
  const eyeArray = gl.createVertexArray();
  gl.bindVertexArray(eyeArray);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Int16Array(mesh, 8, vertices * 3), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.SHORT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(mesh, 8 + vertices * 6, indices), gl.STATIC_DRAW);

  // The same sky on every visit.
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sky = new Float32Array(STARS * 4);
  for (let i = 0; i < STARS; i++) sky.set([random() * 2 - 1, random() * 2 - 1, i % 5 ? random() * 0.35 : 0.6 + random() * 0.4, 0.25 + random() * 0.6], i * 4);
  const starArray = gl.createVertexArray();
  gl.bindVertexArray(starArray);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, sky, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  const noArray = gl.createVertexArray();

  gl.clearColor(0, 0, 0, 0);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  // ---------------------------------------------------------------- layout

  let detail = 1;
  const view = { width: 1, height: 1, ratio: 1, x: 0, y: 0, size: 1 };
  const measure = () => {
    const box = canvas.getBoundingClientRect();
    const place = spot.getBoundingClientRect();
    view.width = Math.max(box.width, 1);
    view.height = Math.max(box.height, 1);
    view.x = ((place.left + place.width / 2 - box.left) / view.width) * 2 - 1;
    view.y = 1 - ((place.top + place.height / 2 - box.top) / view.height) * 2;
    view.size = place.width / STILL_MARGIN;
    const wanted = Math.min(devicePixelRatio || 1, 1.5) * detail;
    view.ratio = Math.min(wanted, Math.sqrt(MAX_PIXELS / (view.width * view.height)));
    const w = Math.round(view.width * view.ratio);
    const h = Math.round(view.height * view.ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  };
  measure();

  // ---------------------------------------------------------------- motion

  const pointer = { x: 0, y: 0, at: -Infinity };
  const eased = { x: 0, y: 0 };
  let light = options.theme === "light" ? 1 : 0;
  let lightGoal = light;
  let time = options.still ?? START;
  const meteor = { wait: 3, t: 0, life: 0, x: 0, y: 0, dx: 0, dy: 0 };
  const reach = options.calm ? 0.8 : 1;
  const pose = () => ({
    x: Math.sin(time * 0.22) * (options.calm ? 0.25 : 0.45) + eased.x * 0.5 * reach,
    y: -Math.sin(time * 0.17) * 0.1 - eased.y * 0.25 * reach,
  });
  const turn = pose();
  const damp = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);

  const draw = (dt: number) => {
    time += dt;
    const idle = performance.now() - pointer.at > IDLE_MS;
    const tx = idle ? Math.sin(time * 0.21) * 0.45 : pointer.x;
    const ty = idle ? Math.sin(time * 0.13) * Math.cos(time * 0.21) * 0.35 : pointer.y;
    eased.x = damp(eased.x, tx, idle ? 0.8 : 5, dt);
    eased.y = damp(eased.y, ty, idle ? 0.8 : 5, dt);
    const goal = pose();
    turn.x = damp(turn.x, goal.x, 4, dt);
    turn.y = damp(turn.y, goal.y, 4, dt);
    light = Math.abs(light - lightGoal) < 0.002 ? lightGoal : damp(light, lightGoal, 4, dt);

    const aspect = view.width / view.height;
    const y = view.y + Math.sin((time - START) * 0.4) * 0.016;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.useProgram(stars.program);
    gl.bindVertexArray(starArray);
    gl.uniform2f(stars.at("uCenter"), view.x, y);
    gl.uniform2f(stars.at("uShift"), -eased.x * reach, -eased.y * 0.6 * reach);
    gl.uniform1f(stars.at("uAspect"), aspect);
    gl.uniform1f(stars.at("uRing"), aspect < 1 ? 0.112 : 0.16);
    gl.uniform1f(stars.at("uPixels"), view.ratio * Math.max(1, view.height / 900));
    gl.uniform1f(stars.at("uTime"), time);
    const ink = 0.95 - light * 0.85;
    gl.uniform3f(stars.at("uInk"), ink, ink, ink);
    gl.uniform1f(stars.at("uOpacity"), 1 - light * 0.45);
    gl.drawArrays(gl.POINTS, 0, options.still !== undefined ? 0 : aspect < 1 ? STARS / 2 : STARS);

    // Light theme: now and then a dark shooting star crosses behind the eye.
    meteor.wait -= dt;
    if (lightGoal === 1 && !options.calm && meteor.wait <= 0) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const angle = 0.45 + Math.random() * 0.3;
      Object.assign(meteor, { wait: 4 + Math.random() * 7, t: 0, life: 1.1 + Math.random() * 0.7, x: -side * (0.2 + Math.random()) * aspect, y: 1.1, dx: side * Math.cos(angle), dy: -Math.sin(angle) });
    }
    if (meteor.t < meteor.life) {
      meteor.t += dt;
      const p = Math.min(meteor.t / meteor.life, 1);
      gl.useProgram(streak.program);
      gl.bindVertexArray(noArray);
      gl.uniform4f(streak.at("uStreak"), meteor.x + meteor.dx * p * 2.8, meteor.y + meteor.dy * p * 2.8, meteor.dx, meteor.dy);
      gl.uniform1f(streak.at("uAspect"), aspect);
      gl.uniform1f(streak.at("uOpacity"), Math.sin(Math.PI * p) * 0.7 * light);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(eye.program);
    gl.bindVertexArray(eyeArray);
    gl.uniform2f(eye.at("uTurn"), turn.x, turn.y);
    gl.uniform2f(eye.at("uCenter"), view.x, y);
    gl.uniform2f(eye.at("uScale"), (view.size / view.width) * 2, (view.size / view.height) * 2);
    gl.uniform1f(eye.at("uDistance"), DISTANCE);
    gl.uniform1f(eye.at("uLight"), light);
    gl.uniform1f(eye.at("uSweep"), Math.sin(time * 0.15) * 3 + eased.x * 3);
    gl.drawElements(gl.TRIANGLES, indices, gl.UNSIGNED_SHORT, 0);
  };

  // ---------------------------------------------------------------- loop

  let active = true;
  let frame = 0;
  let last = 0;
  let stopped = false;
  // Governor: watches the typical time between frames, so single hiccups don't count. 30 frames a
  // second is fine: browsers hold pages to that to save battery. Below 25 the picture gets fewer
  // pixels; the still picture returns only if the device can't manage 15 again and again.
  const pace = { gaps: [] as number[], time: 0, skip: 10, failed: 0 };
  const tooSlow = () => {
    const typical = pace.gaps.sort((a, b) => a - b)[pace.gaps.length >> 1];
    pace.gaps = [];
    pace.time = 0;
    if (typical < 40) {
      pace.failed = 0;
      return false;
    }
    if (detail > 0.6) {
      detail = typical > 80 ? 0.5 : detail - 0.25;
      pace.skip = 5;
      measure();
      return false;
    }
    return typical > 66 && ++pace.failed >= 2;
  };

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const gap = last ? now - last : 16;
    last = now;
    if (pace.skip > 0) pace.skip--;
    else if (gap < 1000) {
      pace.gaps.push(gap);
      pace.time += gap;
      if (pace.time > 1000 && pace.gaps.length >= 6 && tooSlow()) {
        stop();
        options.onStop("slow");
        return;
      }
    }
    draw(Math.min(gap / 1000, 1 / 20));
  };
  const sync = () => {
    cancelAnimationFrame(frame);
    last = 0;
    pace.gaps = [];
    pace.time = 0;
    pace.skip = Math.max(pace.skip, 5);
    if (active && !stopped) frame = requestAnimationFrame(loop);
  };

  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    pointer.at = performance.now();
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = 1 - (e.clientY / innerHeight) * 2;
  };
  const onLost = (e: Event) => {
    e.preventDefault();
    stop();
    options.onStop("lost");
  };
  const resize = new ResizeObserver(() => {
    measure();
    // Resizing clears the canvas; repaint at once so it never blinks.
    if (!stopped) draw(0);
  });

  function stop() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frame);
    resize.disconnect();
    window.removeEventListener("pointermove", onMove);
    canvas.removeEventListener("webglcontextlost", onLost);
  }

  window.addEventListener("pointermove", onMove, { passive: true });
  canvas.addEventListener("webglcontextlost", onLost);
  resize.observe(canvas);
  draw(0);
  options.onFirstFrame();
  if (options.still === undefined) sync();

  return {
    setTheme(theme) {
      lightGoal = theme === "light" ? 1 : 0;
    },
    setActive(next) {
      if (next === active) return;
      active = next;
      sync();
    },
    destroy() {
      stop();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

/** The still picture is this much larger than the logo itself, so perspective never crops it. */
export const STILL_MARGIN = 1.2;
