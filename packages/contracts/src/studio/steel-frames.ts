import { STEEL_SIGNER_NUMBER_MAX, type SteelFrame } from '@heliogrid/domain';
import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import { createHeadersSchema, paginated, paginationQuerySchema, uuidSchema } from '../common';
import { baseError, errorEnvelope, keyReusedEnvelope, unauthenticatedEnvelope } from '../error';
import { steelFrameSchema, steelLimitsSchema, steelName } from './steel-frame';

const c = initContract();

/*
 * A company's own frames (`T-M05-005`, §11): a frame of the steel kept once, for any of its designs
 * to take. A design copies the frame whole, with its own id, `own` set to this row's id and `name` to
 * this row's name, so a later change, a new signature or the archive here moves nothing in a design
 * that took it. Every member who draws designs reads and writes them; marking one as signed is the
 * approval grant's.
 */

/** The frame as the company keeps it: a design's frame without the design's id, its link back, or the name, which is the row's. */
export type OwnSteelFrame = Omit<SteelFrame, 'id' | 'own' | 'name'>;

/** Typed as domain's own shape, so every route that carries it names it, never spells it out. */
export const ownSteelFrameSchema: z.ZodType<OwnSteelFrame, z.ZodTypeDef, unknown> =
  steelFrameSchema.omit({ id: true, own: true, name: true });

/** Who signed the frame, their registration number and the day, typed from the engineer's paper (`E21`). */
export const steelFrameSignedSchema = z.object({
  by: steelName,
  number: z.string().min(1).max(STEEL_SIGNER_NUMBER_MAX),
  on: z.string().date(),
});
export type SteelFrameSigned = z.infer<typeof steelFrameSignedSchema>;

/** One frame of the company. `version` counts its changes: a change names the one it was made on. */
export const steelFrameRowSchema = z.object({
  id: uuidSchema,
  version: z.number().int().positive(),
  name: steelName,
  frame: ownSteelFrameSchema,
  /** `null`: no one has signed it yet, and the papers say "An approver adds who signed". */
  signed: steelFrameSignedSchema.nullable(),
});
export type SteelFrameRow = z.infer<typeof steelFrameRowSchema>;

/** A new frame; it is signed at once only by a member who may approve designs. */
export const addSteelFrameSchema = z.object({
  name: steelName,
  frame: ownSteelFrameSchema,
  signed: steelFrameSignedSchema.optional(),
});
export type AddSteelFrame = z.infer<typeof addSteelFrameSchema>;

/**
 * A change of a frame: its name, its steel, the limits its signer named (written into the frame's own
 * `limits`), or who signed it. A signed frame's steel never changes — a change makes a new frame —
 * and only a member who may approve designs signs a frame or changes a signed frame's limits.
 */
export const saveSteelFrameSchema = z
  .object({
    name: steelName.optional(),
    frame: ownSteelFrameSchema.optional(),
    limits: steelLimitsSchema.optional(),
    signed: steelFrameSignedSchema.optional(),
  })
  .refine((change) => Object.values(change).some((value) => value !== undefined), {
    message: 'A change names at least one of name, frame, limits and signed.',
  });
export type SaveSteelFrame = z.infer<typeof saveSteelFrameSchema>;

/** The frame's `version` the change was made on, as the row last read gave it. */
export const IF_MATCH_HEADER = 'if-match' as const;
export const steelFrameSaveHeadersSchema = z.object({
  [IF_MATCH_HEADER]: z.string().regex(/^[1-9]\d{0,8}$/, 'the frame’s version, a whole number'),
});

export const steelFrameParamsSchema = z.object({ id: uuidSchema });

/** A signed frame's steel is what was signed: it never changes. */
export const STEEL_FRAME_SIGNED = 'STEEL_FRAME_SIGNED' as const;

const notFound = errorEnvelope(baseError('NOT_FOUND'));

export const steelFramesContract = c.router({
  list: {
    method: 'GET',
    path: '/studio/steel-frames',
    query: paginationQuerySchema,
    summary: 'The company’s own frames that are not archived, by name',
    responses: { 200: paginated(steelFrameRowSchema), 401: unauthenticatedEnvelope },
  },
  add: {
    method: 'POST',
    path: '/studio/steel-frames',
    headers: createHeadersSchema,
    body: addSteelFrameSchema,
    summary: 'Keep a frame for the company’s designs to take, signed at once by an approver',
    responses: { 201: steelFrameRowSchema, 401: unauthenticatedEnvelope, 422: keyReusedEnvelope },
  },
  save: {
    method: 'PATCH',
    path: '/studio/steel-frames/:id',
    pathParams: steelFrameParamsSchema,
    headers: steelFrameSaveHeadersSchema,
    body: saveSteelFrameSchema,
    summary:
      'Change a frame made on the version `If-Match` names — its name, its steel, its limits or who signed it; refused when it changed since',
    responses: {
      200: steelFrameRowSchema,
      401: unauthenticatedEnvelope,
      404: notFound,
      409: errorEnvelope(baseError('CONFLICT')),
      422: errorEnvelope(z.literal(STEEL_FRAME_SIGNED)),
    },
  },
  archive: {
    method: 'DELETE',
    path: '/studio/steel-frames/:id',
    pathParams: steelFrameParamsSchema,
    body: c.noBody(),
    summary:
      'Archive a frame: designs that took it keep their own copy; a signed one is archived by an approver',
    responses: { 204: c.noBody(), 401: unauthenticatedEnvelope, 404: notFound },
  },
});
