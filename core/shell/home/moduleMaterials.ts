/** Fragment shader for the Lathe workspace header. */
export type ModuleMaterialId = 'lathe';

export function isModuleMaterial(name: string): name is ModuleMaterialId {
  return name === 'lathe';
}

const PREAMBLE = `#version 300 es
precision highp float;
precision mediump int;

uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_ptr;
uniform float u_amp;
uniform float u_px;
uniform float u_band;
uniform float u_quality;
uniform float u_scrub;
uniform vec3 u_scrubTint;
uniform vec2 u_scrubPulse;
out vec4 fragColor;

const vec3 NIGHT = vec3(0.02353, 0.03137, 0.05098);

// Fast float-ALU hash (4-6x faster than 32-bit uint multiply/XOR on mobile PowerVR/Mali/Adreno GPUs).
float hash21f(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash22f(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

// Lightweight 2D Simplex noise for kinetic rapid-switch Voronoi domain warping.
float scrubSimplex(vec2 p) {
  const float F = 0.3660254038, G = 0.2113248654;
  vec2 i = floor(p + (p.x + p.y) * F);
  vec2 a = p - i + (i.x + i.y) * G;
  vec2 j = a.x > a.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec2 b = a - j + G, c = a - 1.0 + 2.0 * G;
  vec3 t = max(vec3(0.5) - vec3(dot(a, a), dot(b, b), dot(c, c)), 0.0);
  t *= t; t *= t;
  vec2 ga = normalize(hash22f(i) - 0.5 + 1e-4);
  vec2 gb = normalize(hash22f(i + j) - 0.5 + 1e-4);
  vec2 gc = normalize(hash22f(i + vec2(1.0)) - 0.5 + 1e-4);
  return clamp(0.5 + 32.0 * dot(t, vec3(dot(ga, a), dot(gb, b), dot(gc, c))), 0.0, 1.0);
}

// Sculpted obsidian Voronoi + Simplex mineral fracture field shown ONLY while
// the user scrubs rapidly across module tabs (zero GPU cost when u_scrub == 0).
vec3 scrubLattice(vec2 frag) {
  float minDim = max(min(u_res.x, u_res.y), 1.0);
  vec2 uv = (frag - 0.5 * u_res) / minDim;
  float t = u_time;
  float phase = u_scrubPulse.x;
  float pulse = clamp(u_scrubPulse.y, 0.0, 1.0);

  // Subtle dual-octave Simplex tectonic tension (~0.2 cell units): keeps Voronoi
  // shards crisp and architectural like fractured obsidian while flowing on clicks.
  vec2 sBase = uv * 2.1 + vec2(t * 0.22 + phase * 0.36, -t * 0.16 - phase * 0.22);
  float s1 = scrubSimplex(sBase);
  float s2 = scrubSimplex(sBase * 2.0 + vec2(4.7, -3.1));
  vec2 warp = (vec2(s1, s2) - 0.5) * (0.044 + 0.024 * pulse);
  vec2 g = (uv + warp) * 4.6;
  vec2 ig = floor(g), fg = fract(g);

  float f1 = 8.0, f2 = 8.0;
  vec2 bestOff = vec2(0.0);
  vec2 bestId = vec2(0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 n = vec2(float(x), float(y));
      vec2 id = ig + n;
      vec2 rnd = hash22f(id);
      vec2 pt = n + 0.5 + 0.37 * sin(t * 0.65 + phase * 1.45 + 6.28318 * rnd) - fg;
      float d = dot(pt, pt);
      if (d < f1) {
        f2 = f1;
        f1 = d;
        bestOff = pt;
        bestId = id;
      } else if (d < f2) {
        f2 = d;
      }
    }
  }
  f1 = sqrt(f1);
  f2 = sqrt(f2);
  float edge = max(0.0, f2 - f1);

  // Architectural beveled slate facets with crisp planar tilt and studio key light.
  vec2 facetTilt = (hash22f(bestId + 19.3) - 0.5) * 0.82 + (vec2(s1, s2) - 0.5) * 0.14;
  vec3 N = normalize(vec3(facetTilt - bestOff * 0.14, 1.0));
  vec3 L = normalize(vec3(
    -0.54 + 0.18 * sin(t * 0.52 + phase * 0.85) + u_ptr.x * 0.36,
    0.58 + 0.14 * cos(t * 0.40 - phase * 0.65) - u_ptr.y * 0.28,
    0.62
  ));
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float diff = smoothstep(-0.12, 1.0, dot(N, L));
  float spec = pow(max(dot(N, H), 0.0), 36.0);
  float cellTone = 0.60 + 0.40 * hash21f(bestId + 7.1);

  vec3 stone = mix(NIGHT, vec3(0.095, 0.112, 0.148), diff * cellTone);
  stone += vec3(0.18, 0.21, 0.26) * spec * cellTone;
  // Crisp dark chamfer groove framing every polygonal obsidian shard.
  stone *= 1.0 - 0.64 * exp(-edge * 22.0);

  // Smooth pinhole-free mineral fracture inlay (no fwidth cusp breaks on Voronoi ridges).
  float seam = 1.0 - smoothstep(0.005, 0.032, edge);
  float bevelGlow = exp(-edge * 16.0);
  float rippleDist = length(uv) - (1.0 - pulse) * 0.95;
  float wave = exp(-rippleDist * rippleDist * 14.0) * pulse;
  float lumGate = smoothstep(0.32, 0.86, s1 * 0.60 + s2 * 0.40 + wave * 0.55);

  vec3 tint = mix(vec3(0.76, 0.83, 0.94), u_scrubTint, 0.88);
  vec3 col = stone;
  col += tint * bevelGlow * (0.08 + 0.15 * lumGate + 0.18 * wave);
  col += mix(tint, vec3(1.0), 0.38) * seam * (0.16 + 0.56 * lumGate + 0.42 * wave);

  // Vignette cleanly into NIGHT so the target readout stays high-contrast.
  float rad = length(uv * vec2(0.84, 1.02));
  col = mix(col, NIGHT, smoothstep(0.32, 1.22, rad) * 0.68);
  col += (hash21f(frag + fract(t) * 13.0) - 0.5) * 0.008;
  return clamp(col, 0.0, 1.0);
}

// Aspect-preserving cover mapping centered on focus; wide NightBand strips
// broaden scale gently so diagonal edges stay in frame without stretching.
vec2 materialUV(vec2 frag, vec2 res, vec2 focus, float band) {
  float aspect = res.x / max(res.y, 1.0);
  float s = mix(max(res.x, res.y), res.x * 0.68, band * clamp((aspect - 1.6) / 2.4, 0.0, 1.0));
  return (vec2(frag.x, res.y - frag.y) - 0.5 * res) / s + focus;
}

vec3 finishColor(vec3 col, float amp, float band) {
  float k = clamp(amp, 0.0, 1.0);
  // Calm exposure slightly inside a wide page header band behind module titles.
  col *= mix(1.0, 0.78, band);
  // Highlights recede first as the surface dips down into night.
  vec3 dimmed = mix(col * (0.28 + 0.72 * k), pow(max(col, 0.0), vec3(1.18)) * k, 1.0 - k);
  vec3 base = clamp(mix(NIGHT, dimmed, k), 0.0, 1.0);
  if (u_scrub > 0.001) {
    float s = clamp(u_scrub, 0.0, 1.0);
    s = s * s * (3.0 - 2.0 * s);
    base = mix(base, scrubLattice(gl_FragCoord.xy), s);
  }
  return base;
}
`;

const LATHE_FS = `${PREAMBLE}
float hash2(vec2 p) { return hash21f(p + vec2(37.1, 73.9)); }
float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
    mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
vec2 grad2(vec2 p) {
  float a = hash2(p) * 6.2831853;
  return vec2(cos(a), sin(a));
}
float simplex(vec2 p) {
  const float F = 0.3660254038, G = 0.2113248654;
  vec2 i = floor(p + (p.x + p.y) * F);
  vec2 a = p - i + (i.x + i.y) * G;
  vec2 j = a.x > a.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec2 b = a - j + G, c = a - 1.0 + 2.0 * G;
  vec3 t = max(vec3(0.5) - vec3(dot(a, a), dot(b, b), dot(c, c)), 0.0);
  t *= t; t *= t;
  float h = dot(t, vec3(dot(grad2(i), a), dot(grad2(i + j), b), dot(grad2(i + vec2(1.0)), c)));
  return clamp(0.5 + 35.0 * h, 0.0, 1.0);
}
float fbm(vec2 p) {
  float a = 0.54, r = 0.0;
  r += a * noise2(p); p = mat2(0.8, 0.6, -0.6, 0.8) * p * 2.03 + vec2(5.7, 1.3); a *= 0.5;
  r += a * noise2(p); p = mat2(0.8, 0.6, -0.6, 0.8) * p * 2.03 + vec2(5.7, 1.3); a *= 0.5;
  r += a * noise2(p);
  return r / 0.945;
}
float gauss(float x, float s) { return exp(-x * x / (s * s)); }

vec3 steelLight(vec2 p) {
  vec2 q = clamp(p, vec2(-0.1), vec2(1.1));
  float x = q.x - 0.65, y = q.y - 0.4;
  float x2 = x * x, y2 = y * y, x3 = x2 * x, y3 = y2 * y;
  vec3 c = vec3(0.16119, 0.11757, 0.20367);
  c += y * vec3(0.05568, 0.08835, 0.05987) + x * vec3(1.09222, 0.81047, 1.38315);
  c += y2 * vec3(-0.44412, -0.62003, -0.58621) + x * y * vec3(-2.42512, -2.26829, -2.894) + x2 * vec3(0.28902, 0.27361, 0.23943);
  c += y3 * vec3(-2.344, -2.73868, -2.66501) + x * y2 * vec3(-6.74761, -9.77029, -7.37114) + x2 * y * vec3(-14.11157, -18.45697, -14.71635) + x3 * vec3(-8.16509, -8.31825, -9.8454);
  c += y2 * y2 * vec3(1.02847, 0.34125, 1.69535) + x * y3 * vec3(-4.03534, -9.18166, -2.48218) + x2 * y2 * vec3(-11.56609, -25.94672, -8.54214) + x3 * y * vec3(-15.21589, -32.46354, -10.80581) + x2 * x2 * vec3(-9.01537, -13.60691, -9.00732);
  float l = max(0.005, dot(c, vec3(0.2126, 0.7152, 0.0722)));
  return max(vec3(0.004), mix(vec3(l) * vec3(0.98, 0.94, 1.04), c, smoothstep(0.01, 0.04, l)));
}

vec3 steel(vec2 p, vec2 lightShift, float fineFade) {
  vec2 N = normalize(vec2(1.0, 0.785));
  vec2 T = vec2(N.y, -N.x);
  float n = dot(p, N), t = dot(p, T);
  float bend = 0.003 * noise2(vec2(t * 2.0, 1.2));
  float line1 = noise2(vec2((n + bend) * 2200.0, t * 30.0));
  float line2 = noise2(vec2((n + bend) * 850.0, t * 10.0));
  float line3 = fineFade > 0.35 ? noise2(vec2((n + bend) * 4500.0, t * 65.0)) : 0.5;
  float brush = (line1 - 0.5) * 0.285 + (line2 - 0.5) * 0.105 + (line3 - 0.5) * 0.144 * fineFade;
  float darkCut = pow(noise2(vec2(n * 1200.0, t * 38.0 + 33.0)), 9.0);
  float cloud = fbm(vec2(n * 22.0, t * 5.0));
  vec3 c = steelLight(p + lightShift);
  float light = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c *= 0.97 + 0.06 * cloud;
  c += brush * sqrt(max(light, 0.004)) * mix(0.45, 1.0, fineFade) * vec3(1.0, 0.88, 1.1);
  c -= darkCut * 0.080 * light * fineFade;
  return c;
}

float slateBoundary(float y) {
  float drift = 0.012 * (noise2(vec2(y * 6.2, 23.0)) - 0.5);
  float splinter = 0.017 * (noise2(vec2(y * 35.0, 19.0)) - 0.5) + 0.005 * (noise2(vec2(y * 110.0, 27.0)) - 0.5);
  float chipped = -0.018 * gauss(y - 0.29, 0.025) + 0.012 * gauss(y - 0.35, 0.024) - 0.011 * gauss(y - 0.48, 0.021) + 0.014 * gauss(y - 0.62, 0.031) - 0.022 * gauss(y - 0.73, 0.033);
  return 0.595 - 0.675 * y - 0.035 * sin(y * 3.14159) + drift + splinter + chipped;
}

vec3 slate(vec2 p, float signedEdge, float shimmer, float fineFade, float t) {
  vec2 q = p * vec2(1.0, 1.15);
  float broad = fbm(q * 9.0);
  float medium = noise2(q * 75.0 + broad * 3.0);
  vec2 rockCoord = q * 310.0 + vec2(broad * 13.0, medium * 4.0);
  vec2 secondary = mat2(0.8, 0.6, -0.6, 0.8) * q * 680.0;
  float pebble = 0.82 * noise2(rockCoord) + 0.18 * noise2(secondary);
  float dust = fineFade > 0.35 ? noise2(q * 1390.0) : 0.5;
  float directional = 0.82 * noise2(q * 310.0 + vec2(0.8, -0.7)) + 0.18 * noise2(secondary + vec2(0.4, -0.5)) - pebble;
  float topo = clamp(0.32 + 1.45 * directional + 0.55 * (pebble - 0.45), 0.0, 1.0);
  float spec = pow(topo, 4.2);
  float illumination = (0.012 + 0.68 * exp(-pow((p.x - 0.54) / 0.32, 2.0) - p.y * 0.92)) * (0.86 + 0.22 * shimmer);
  illumination *= 0.6 + 0.65 * broad;
  float granular = 0.17 + 0.45 * topo + 0.65 * spec;
  granular *= 0.65 + 0.45 * medium;
  float base = illumination * mix(0.52, granular, mix(0.45, 1.0, fineFade));
  float crevice = 1.0 - 0.45 * pow(1.0 - noise2(vec2(q.x * 75.0 + broad * 8.0, q.y * 140.0)), 5.0);
  vec3 c = base * vec3(0.97, 0.58, 1.27) * crevice;
  c += vec3((dust - 0.5) * 0.010 * fineFade);

  float lip = 1.0 - smoothstep(0.002, 0.056, -signedEdge);
  if (lip > 0.001) {
    float facet = fbm(vec2(p.x * 78.0, p.y * 90.0));
    float crystal = pow(dust, 8.0) * 6.0 + pow(simplex(q * 460.0), 10.0) * 2.0;
    float crack = pow(clamp(1.0 - abs(simplex(p * vec2(90.0, 70.0)) - 0.48) * 4.0, 0.0, 1.0), 8.0);
    float edgeLight = (0.045 + 0.86 * gauss(p.y - 0.68, 0.14) + 0.20 * gauss(p.y - 0.37, 0.08)) * (0.82 + 0.32 * shimmer);
    float crystalGlint = 0.55 + 0.70 * pow(0.5 + 0.5 * sin(t * 1.10 + facet * 14.0 + dust * 6.2831 - p.y * 5.0), 2.0);
    float cutShade = 0.12 + 0.55 * pow(facet, 3.0);
    vec3 edgeColor = c * cutShade + vec3(0.86, 0.71, 1.02) * edgeLight * crystal * crystalGlint * (0.3 + 1.7 * medium) * (0.35 + 1.4 * crack);
    c = mix(c, edgeColor, lip);
    c += vec3(0.12, 0.09, 0.17) * pow(pebble, 14.0) * crystalGlint * lip * fineFade;
  }
  return c;
}

void main() {
  if (u_scrub > 0.995) { fragColor = vec4(scrubLattice(gl_FragCoord.xy), 1.0); return; }
  vec2 p = materialUV(gl_FragCoord.xy, u_res, vec2(0.55, 0.44), u_band);
  float aa = 1.0 / max(min(u_res.x, u_res.y), 1.0);
  float fineFade = smoothstep(0.25, 0.95, u_px) * mix(0.50, 1.0, clamp(u_quality, 0.0, 1.0));
  float t = u_time;

  // Anisotropic brushed steel & cleaved amethyst slate under a gliding studio key light (zero stepped parallax artifacts).
  vec2 lightShift = vec2(sin(t * 0.44), cos(t * 0.34)) * 0.064 + vec2(u_ptr.x * 0.085, -u_ptr.y * 0.068);
  float shimmer = exp(-pow(sin(p.y * 2.6 - t * 0.60 + p.x * 1.2), 2.0) * 3.0) * 2.0 - 0.5;
  float anisoWave = 0.82 + 0.34 * exp(-pow(sin((p.x * 1.15 + p.y * 0.65) * 2.8 - t * 0.54 + u_ptr.x * 0.85), 2.0) * 2.8);

  vec3 c = vec3(0.0024);
  float d = (p.x + 0.7772345 * p.y + 0.0086779 * p.y * p.y - 1.1234846) / 1.2715;
  float metalMask = 1.0 - smoothstep(-aa, aa, d);
  float e = (p.x - slateBoundary(p.y)) / 1.20;
  float rockMask = 1.0 - smoothstep(-aa, aa, e);

  if (metalMask > 0.001 && rockMask < 0.999) {
    vec3 metal = steel(p, lightShift, fineFade) * anisoWave;
    // Crisp machined chamfer edge highlight along the cut slope.
    float rim = exp(-pow((d + 0.0008) / max(0.0008, aa * 0.7), 2.0));
    float bevelSheen = exp(-pow((d + 0.0022) / 0.0028, 2.0)) * 0.32;
    float rimLight = (0.008 + 0.62 * exp(-2.60 * p.y)) * (0.80 + 0.20 * noise2(p * vec2(32.0, 25.0))) * (0.78 + 0.38 * max(0.0, shimmer));
    metal += (rim + bevelSheen) * rimLight * vec3(0.98, 0.76, 1.16);
    c = mix(c, metal, metalMask);
  }
  if (rockMask > 0.001) {
    vec3 slateCol = slate(p, e, shimmer, fineFade, t);
    // Soft cast shadow from the raised brushed-steel plate over the adjacent crystal cleavage.
    float edgeDist = clamp(-e, 0.0, 0.045);
    float castDrop = 1.0 - 0.42 * exp(-edgeDist * 125.0);
    c = mix(c, slateCol * castDrop, rockMask);
  }
  fragColor = vec4(finishColor(c, u_amp, u_band), 1.0);
}
`;

export function moduleFragmentShader(_id: ModuleMaterialId): string {
  return LATHE_FS;
}
