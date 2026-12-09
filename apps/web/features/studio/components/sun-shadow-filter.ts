import { ShaderChunk } from 'three';

/**
 * The sun's soft shadow edge, read by hand (`T-M05-002`, S2.3). three.js's own soft shadows (PCF)
 * test depth in the GPU's comparison sampler, which reads every point as shaded in the iOS web
 * view; its variance shadows blur depth, so a tree's leaves cast specks and a wider blur loses
 * the crown. The plain depth map reads right everywhere: this reads it at points spread over a
 * disc `shadowRadius` map pixels wide, turned per screen pixel, each blended over its four map
 * pixels, and counts the share that is lit —
 * a real model's real shadow with a soft edge, on every device. A radius of 0 is one blended read.
 */
const SAMPLES = 8;

/** three.js's one hard read of the plain depth map, in its basic `getShadow`. */
const HARD_READ =
  /float depth = texture2D\( shadowMap, shadowCoord\.xy \)\.r;\s*#ifdef USE_REVERSED_DEPTH_BUFFER\s*shadow = step\( depth, shadowCoord\.z \);\s*#else\s*shadow = step\( shadowCoord\.z, depth \);\s*#endif/g;

/**
 * The share of a point lit at one place on the map, blended over the four map pixels round it as
 * the GPU's own soft read does, so an edge is smooth, never a stair of map pixels. It goes at the
 * chunk's top: the built three.js keeps no comment to place it by.
 */
const BLENDED_READ = `#if defined( USE_SHADOWMAP ) && defined( SHADOWMAP_TYPE_BASIC )

		float hgLitAt( sampler2D shadowMap, vec2 shadowMapSize, vec2 uv, float z ) {

			vec2 at = uv * shadowMapSize - 0.5;
			vec2 part = fract( at );
			vec2 corner = ( floor( at ) + 0.5 ) / shadowMapSize;
			vec2 step1 = vec2( 1.0 ) / shadowMapSize;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				vec4 lit = step( vec4(
					texture2D( shadowMap, corner ).r,
					texture2D( shadowMap, corner + vec2( step1.x, 0.0 ) ).r,
					texture2D( shadowMap, corner + vec2( 0.0, step1.y ) ).r,
					texture2D( shadowMap, corner + step1 ).r ), vec4( z ) );
			#else
				vec4 lit = step( vec4( z ), vec4(
					texture2D( shadowMap, corner ).r,
					texture2D( shadowMap, corner + vec2( step1.x, 0.0 ) ).r,
					texture2D( shadowMap, corner + vec2( 0.0, step1.y ) ).r,
					texture2D( shadowMap, corner + step1 ).r ) );
			#endif
			return mix( mix( lit.x, lit.y, part.x ), mix( lit.z, lit.w, part.x ), part.y );

		}

#endif
`;

const DISC_READ = `if ( shadowRadius <= 0.0 ) {

					shadow = hgLitAt( shadowMap, shadowMapSize, shadowCoord.xy, shadowCoord.z );

				} else {

					vec2 reach = shadowRadius / shadowMapSize;
					float turn = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.28318530718;
					float lit = 0.0;
					for ( int i = 0; i < ${SAMPLES}; i ++ ) {
						float r = sqrt( ( float( i ) + 0.5 ) / ${SAMPLES}.0 );
						float a = float( i ) * 2.399963229728653 + turn;
						lit += hgLitAt( shadowMap, shadowMapSize, shadowCoord.xy + vec2( cos( a ), sin( a ) ) * r * reach, shadowCoord.z );
					}
					shadow = lit / ${SAMPLES}.0;

				}`;

/**
 * Reads every sun shadow this way from now on: called once the scene's renderer is made, before
 * its first shader is built. A three.js whose basic read no longer looks like this stops here
 * rather than draw hard shadows unseen.
 */
export function softenSunShadows(): void {
  const chunk = ShaderChunk.shadowmap_pars_fragment;
  if (chunk.includes('hgLitAt')) return;
  if ((chunk.match(HARD_READ) ?? []).length !== 1) {
    throw new Error("sun-shadow-filter: three.js's basic shadow read has changed");
  }
  ShaderChunk.shadowmap_pars_fragment = BLENDED_READ + chunk.replace(HARD_READ, DISC_READ);
}
