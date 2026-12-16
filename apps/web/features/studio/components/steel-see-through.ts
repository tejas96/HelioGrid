import { Color, type Material, type WebGLProgramParametersWithUniforms } from 'three';

/**
 * The Structure step looks through the house at its steel (`T-M05-005`, §12), with one shader line on
 * the roofs' own materials and no mesh of its own: a wall over the floor on the camera's side is glass
 * at 16 % with its top edge whole, so a low frame is seen from outside; the house under the roof melts
 * into the picture from 0.2 m to 3.4 m under the lowest floor; and the floor is plain, the roof's own
 * colour over four fifths of the photo, so no dark patch of it hides a leg.
 */

/** How much of a near wall shows, and where the house under the floor starts and ends its fade, m. */
const NEAR_WALL = 0.16;
const MELT_FROM_M = 0.2;
const MELT_TO_M = 3.4;
/** A face this near to upright is a wall; its top, which looks up, stays whole. */
const UPRIGHT = 0.5;
/** How much of the photo the roof's own colour covers on the floor. */
const PLAIN_SHARE = 0.8;

const WALL_VERTEX = `varying float hgUp;
`;
const WALL_FRAGMENT = `uniform float hgFloorM;
varying float hgUp;
`;
/** The wall's own height and its facing, read where its colour is final. */
const WALL_FADE = `#include <dithering_fragment>
	{
		vec3 hgN = normalize( vNormal );
		vec3 hgUpWay = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
		bool hgWall = abs( dot( hgN, hgUpWay ) ) < ${UPRIGHT};
		bool hgNear = dot( hgN, normalize( vViewPosition ) ) > 0.0;
		float hgUnder = hgFloorM - hgUp;
		float hgShown = 1.0 - smoothstep( ${MELT_FROM_M}, ${MELT_TO_M}, hgUnder );
		if ( hgWall && hgNear && hgUnder < 0.0 ) hgShown *= ${NEAR_WALL};
		gl_FragColor.a *= hgShown;
	}`;

/**
 * The walls' see-through, from the lowest floor's height over the ground, metres; `null` gives the
 * walls back as they are in every other step. The material is drawn as glass meanwhile (its holder sets
 * `transparent`), so its share shows.
 */
export function wallsSeeThrough(material: Material | null, floorM: number | null): void {
  // A holder's ref runs on each of its renders: the shader is made again only when the floor changes.
  if (material === null || material.userData.hgFloorM === floorM) return;
  material.userData.hgFloorM = floorM;
  const on = floorM !== null;
  material.onBeforeCompile = on
    ? (shader: WebGLProgramParametersWithUniforms) => {
        shader.uniforms.hgFloorM = { value: floorM };
        shader.vertexShader = WALL_VERTEX.concat(
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n\thgUp = position.y;',
          ),
        );
        shader.fragmentShader = WALL_FRAGMENT.concat(
          shader.fragmentShader.replace('#include <dithering_fragment>', WALL_FADE),
        );
      }
    : () => undefined;
  material.customProgramCacheKey = () => (on ? `walls-see-through:${floorM}` : 'walls');
  material.needsUpdate = true;
}

/** The floor's photo, mostly the roof's own colour; `null` gives the photo back whole. */
export function floorPlain(material: Material | null, colour: string | null): void {
  if (material === null || material.userData.hgPlain === colour) return;
  material.userData.hgPlain = colour;
  const on = colour !== null;
  material.onBeforeCompile = on
    ? (shader: WebGLProgramParametersWithUniforms) => {
        shader.uniforms.hgPlain = { value: new Color(colour) };
        shader.fragmentShader = 'uniform vec3 hgPlain;\n'.concat(
          shader.fragmentShader.replace(
            '#include <map_fragment>',
            `#include <map_fragment>\n\tdiffuseColor.rgb = mix( diffuseColor.rgb, hgPlain, ${PLAIN_SHARE} );`,
          ),
        );
      }
    : () => undefined;
  material.customProgramCacheKey = () => (on ? `floor-plain:${colour}` : 'floor');
  material.needsUpdate = true;
}
