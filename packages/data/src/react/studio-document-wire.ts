import { objectToCentimetre, roofToCentimetre, type StudioDocument } from '@heliogrid/domain';

/**
 * The design document as the save sends it: the studio holds its lists read-only, the wire takes
 * plain arrays, and roofs and things are kept to the centimetre (E032).
 */
export function wireDocument({ roofs, objects, objectsSettled, ...document }: StudioDocument) {
  return {
    ...document,
    roofs: roofs.map(wireRoof),
    ...(objects === undefined ? {} : { objects: objects.map(wireObject) }),
    ...(objectsSettled === undefined ? {} : { objectsSettled: [...objectsSettled] }),
  };
}

/** A thing on the wire, kept to the centimetre, its outline a plain array. */
function wireObject(object: NonNullable<StudioDocument['objects']>[number]) {
  const { outline, ...rest } = objectToCentimetre(object);
  return outline === undefined ? rest : { ...rest, outline: [...outline] };
}

/** A roof on the wire, kept to the centimetre (E032). */
function wireRoof(drawn: StudioDocument['roofs'][number]) {
  const { sides, shape, curves, ...roof } = roofToCentimetre(drawn);
  const lists = { corners: [...roof.corners], edges: [...roof.edges] };
  return {
    ...roof,
    ...lists,
    ...(sides === undefined ? {} : { sides: [...sides] }),
    ...(curves === undefined ? {} : { curves: [...curves] }),
    ...(shape === undefined ? {} : { shape: wireShape(shape) }),
  };
}

function wireShape({ faces, ...shape }: NonNullable<StudioDocument['roofs'][number]['shape']>) {
  if (faces === undefined) return shape;
  return { ...shape, faces: faces.map((face) => ({ ...face, corners: [...face.corners] })) };
}
