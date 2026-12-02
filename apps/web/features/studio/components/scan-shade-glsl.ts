/**
 * The height map's shade in the 3D scene, as the GPU works it (`T-M05-002`, part g, I4). The rule
 * is domain's (`site-shade-field.ts`, proven there by tests): `BAKE_FRAGMENT` is its `shadeTopAt`,
 * worked once a sun for every spot of the site into a texture (`STRETCH_READS` and
 * `STRETCHES_MOST` are set by the pass that runs it); `SCAN_LIGHT` is its `shadeLightOf`,
 * read by each thing the scene draws at its own height. Heights are stored less the field's lowest,
 * so a half float holds them to the centimetre.
 */

export const BAKE_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/**
 * The shade's top over each spot: the highest any cell toward the sun stands less the sun's rise
 * over the way to it, and how far off that cell is. A stretch whose highest cell (`hgHighest`,
 * domain's `shadeHighestOf`, read by its own blocks: `hgHighestScale` turns the field's place into
 * the grid's) could not top what is found is passed over unread.
 */
export const BAKE_FRAGMENT = /* glsl */ `
uniform sampler2D hgField;
uniform sampler2D hgHighest;
uniform vec2 hgHighestScale;
uniform vec4 hgFrame;
uniform vec3 hgWay;
uniform vec4 hgMarch;
varying vec2 vUv;
void main() {
  vec2 at = hgFrame.xy + vUv / hgFrame.zw;
  float top = -1.0e4;
  float away = 0.0;
  float stretch = hgMarch.y * float(STRETCH_READS);
  float d = hgMarch.x;
  for (int i = 0; i < STRETCHES_MOST; i++) {
    if (d > hgMarch.z || hgMarch.w - d * hgWay.z <= top) break;
    vec2 from = (at + hgWay.xy * d - hgFrame.xy) * hgFrame.zw;
    if (from.x < 0.0 || from.y < 0.0 || from.x > 1.0 || from.y > 1.0) break;
    vec2 middle = (at + hgWay.xy * (d + stretch * 0.5) - hgFrame.xy) * hgFrame.zw;
    if (texture2D(hgHighest, middle * hgHighestScale).r - d * hgWay.z > top) {
      for (int j = 0; j < STRETCH_READS; j++) {
        float dj = d + (float(j) + 0.5) * hgMarch.y;
        vec2 spot = (at + hgWay.xy * dj - hgFrame.xy) * hgFrame.zw;
        float reached = texture2D(hgField, spot).r - dj * hgWay.z;
        if (reached > top) {
          top = reached;
          away = dj;
        }
      }
    }
    d += stretch;
  }
  gl_FragColor = vec4(top, away, 0.0, 1.0);
}
`;

/**
 * The sun's light on a spot of the scene under the height map's shade, 0 dark to 1 lit: the share
 * of the sun's disc that stands clear of what casts, from the four spots of the baked shade round
 * it. Where the four are one caster's shade — their tops lie on one slope, the sun's own — the top
 * is read between them and lit once, so a shadow's end is a clean line on any ground; lit each on
 * its own and then mixed, the end breaks into a comb on a slope. Where they are not (a shadow's
 * side, two casters), each is lit on its own and the light is mixed. `hgSun` is the sun's rise, its
 * height as an angle, the field's lowest, and how deep the shade is drawn (0: none).
 */
export const SCAN_LIGHT = /* glsl */ `
uniform sampler2D hgShade;
uniform vec4 hgFrame;
uniform vec2 hgShadeSize;
uniform float hgShadeStep;
uniform vec4 hgSun;
uniform float hgPerSun;
float hgLightUnder(float height, vec2 top) {
  if (top.y <= 0.0) return 1.0;
  float over = top.x + top.y * hgSun.x - height;
  return clamp(0.5 + (hgSun.y - atan(over, top.y)) * hgPerSun, 0.0, 1.0);
}
vec2 hgTopAt(ivec2 cell) {
  return texelFetch(hgShade, clamp(cell, ivec2(0), ivec2(hgShadeSize) - 1), 0).rg;
}
float hgScanLight(vec3 world) {
  if (hgSun.w <= 0.0) return 1.0;
  vec2 uv = (vec2(world.x, -world.z) - hgFrame.xy) * hgFrame.zw;
  if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return 1.0;
  vec2 spot = uv * hgShadeSize - 0.5;
  vec2 part = fract(spot);
  ivec2 cell = ivec2(floor(spot));
  float height = world.y - hgSun.z;
  vec2 sw = hgTopAt(cell);
  vec2 se = hgTopAt(cell + ivec2(1, 0));
  vec2 nw = hgTopAt(cell + ivec2(0, 1));
  vec2 ne = hgTopAt(cell + ivec2(1, 1));
  float lowest = min(min(sw.x, se.x), min(nw.x, ne.x));
  float highest = max(max(sw.x, se.x), max(nw.x, ne.x));
  bool allCast = min(min(sw.y, se.y), min(nw.y, ne.y)) > 0.0;
  // One caster's shade falls by the sun's rise from spot to spot, and by its own top's slope.
  bool oneCaster = allCast && highest - lowest <= hgShadeStep * (1.5 * hgSun.x + 2.0) + 0.1;
  float light = oneCaster
    ? hgLightUnder(height, mix(mix(sw, se, part.x), mix(nw, ne, part.x), part.y))
    : mix(
        mix(hgLightUnder(height, sw), hgLightUnder(height, se), part.x),
        mix(hgLightUnder(height, nw), hgLightUnder(height, ne), part.x),
        part.y
      );
  return mix(1.0, light, hgSun.w);
}
`;

/**
 * Where the picture catches shade at a spot, each read between the field's cells as what casts is
 * read, so a slope never shades itself in stripes: the map's own height there for the map's shade,
 * and for the drawn roofs' own shade the same but the ground inside a drawn roof's own building
 * (domain's `feet`), so the model's shadow starts at its foot.
 */
export const CAUGHT_AT = /* glsl */ `
uniform sampler2D hgField;
uniform float hgOver;
vec4 hgCaught;
vec2 hgCatchAt(vec3 world) {
  vec2 uv = (vec2(world.x, -world.z) - hgFrame.xy) * hgFrame.zw;
  if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return vec2(0.0);
  return texture2D(hgField, uv).gb + hgSun.z;
}
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
#endif
`;
