// What a control changes (design document, sections 3.5, 15 "Base and own" and 29). On Shape,
// Width and Metal a control changes both rings through a base setter, or ring A alone where
// ring B had its own value when the step was opened. On Each ring it changes the chosen ring.
// Pure: this module only says which operation that is.

import { ringDesign } from '../core/design.js';
import { isOwn } from '../core/diff.js';
import { PLACES, standardProfile } from '../core/library.js';
import { suggestThickness } from '../core/suggest.js';

/** What the controls of a shared step change. Edges, middle and surface each stand by themselves. */
const ON_STEP = { shape: ['profile'], width: ['width', 'thickness'], metal: ['metal', ...PLACES] };

/** The properties a shared step opens on with a value of ring B's own: their controls change ring A only. */
export const ownOnStep = (step, design) => (ON_STEP[step] ?? []).filter((property) => isOwn(design, property));

/**
 * What a control can do: the property it changes; the base setter, for both rings; and the
 * whole value it gives one ring, from what that ring shows.
 */
const ACTIONS = {
  shape: {
    property: 'profile',
    both: (profile) => ['setProfile', { profile }],
    one: (id, shown, library) => standardProfile(library, id),
  },
  tuning: { property: 'profile', both: (parts) => ['tuneProfile', parts], one: (parts, shown) => ({ ...shown.profile, ...parts }) },
  standard: { property: 'profile', both: () => ['resetProfile', {}], one: (_, shown, library) => standardProfile(library, shown.profile.type) },
  width: { property: 'width', both: (width) => ['setWidth', { width }], one: (width) => width },
  thickness: { property: 'thickness', both: (thickness) => ['setThickness', { thickness }], one: (thickness) => thickness },
  suggestion: {
    property: 'thickness',
    both: () => ['followThickness', {}],
    one: (_, shown, library) => suggestThickness(shown.profile.type, shown.width, library),
  },
  metal: { property: 'metal', both: (metal) => ['setMetal', { metal }], one: (metal) => metal },
  edges: { property: 'edges', both: (edges) => ['setEdges', { edges }], one: (edges) => edges },
  middle: { property: 'middle', both: (middle) => ['setMiddle', { middle }], one: (middle) => middle },
  surface: { property: 'surface', both: (surface) => ['setSurface', { surface }], one: (surface) => surface },
};

/** The property an action changes. */
export const propertyOf = (action) => ACTIONS[action].property;

/**
 * The operation behind a control.
 * @param {'shape'|'tuning'|'standard'|'width'|'thickness'|'suggestion'|'metal'|'edges'|'middle'|'surface'} action
 * @param {*} value what the control was set to: an id, millimetres, `{ dome: 0.4 }`, or a whole
 *   choice for one of the three places, as the design holds it
 * @param {{design: object, ring: 0|1|null, library: object}} on `ring` is null for both rings
 * @returns {{operation: string, args: object} | null} null where the control does nothing: a
 *   card of the shape the ring already has leaves its fine-tuning alone
 */
export function operationFor(action, value, { design, ring, library }) {
  const { property, both, one } = ACTIONS[action];
  const shown = ringDesign(design, ring ?? 0);
  if (action === 'shape' && value === shown.profile.type) return null;
  if (ring === null) {
    const [operation, args] = both(value);
    return { operation, args };
  }
  return { operation: 'overrideRing', args: { ring, property, value: one(value, shown, library) } };
}

/**
 * The button of a choice that has no room, as one undo step (section 32): what makes room first,
 * then the choice, which the undo line names.
 * @param {{property: 'width'|'thickness', value: number, ring: 0|1|null}} change what `adviceOn`
 *   of core/details.js found
 * @param {{design: object, ring: 0|1|null, library: object}} on the ring the choice is for
 * @returns {{operation: string, args: object}[]}
 */
export const roomSteps = (change, place, value, on) => [
  operationFor(change.property, change.value, { ...on, ring: change.ring }),
  operationFor(place, value, on),
];

/**
 * One ring of a design as a design of its own, for a picture that shows only that ring:
 * what the other ring does makes no new picture.
 */
export function ringAlone(design, index) {
  const { size } = design.rings[index];
  return { ...design, base: { ...design.base, ...ringDesign(design, index), thicknessFollows: false }, rings: [{ size }] };
}
