import { MeshDepthMaterial } from 'three';

/**
 * The depth a mesh that only RECEIVES shade writes into the sun's shadow map: none. The scene's
 * soft shadows are variance shadows, and three.js draws every receiving mesh into a variance map
 * as a caster too; this stands in for its own depth material, so glass, a see-through look, the
 * undersides and the site's shade catcher cast nothing, as they did before.
 */
export const RECEIVE_ONLY_DEPTH = new MeshDepthMaterial({ colorWrite: false, depthWrite: false });
