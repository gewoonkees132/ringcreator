// What a control changes (design document, sections 3.5 and 15 "Base and own"). On Shape,
// Width and Metal a control changes both rings through a base setter, or ring A alone where
// ring B had its own value when the step was opened. On Each ring it changes the chosen ring.
// Pure: this module only says which operation that is.

import { ringDesign } from '../core/design.js';
import { ownProperties } from '../core/diff.js';
import { standardProfile } from '../core/library.js';
import { suggestThickness } from '../core/suggest.js';

/** What the controls of a shared step change. */
const ON_STEP = { shape: ['profile'], width: ['width', 'thickness'], metal: ['metal', 'finish'] };

/** The properties a shared step opens on with a value of ring B's own: their controls change ring A only. */
export const ownOnStep = (step, design) => ownProperties(design).filter((property) => ON_STEP[step]?.includes(property));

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
  finish: { property: 'finish', both: (finish) => ['setFinish', { finish }], one: (finish) => finish },
};

/** The property an action changes. */
export const propertyOf = (action) => ACTIONS[action].property;

/**
 * The operation behind a control.
 * @param {'shape'|'tuning'|'standard'|'width'|'thickness'|'suggestion'|'metal'|'finish'} action
 * @param {*} value what the control was set to: an id, millimetres, or `{ dome: 0.4 }`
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
 * One ring of a design as a design of its own, for a picture that shows only that ring:
 * what the other ring does makes no new picture.
 */
export function ringAlone(design, index) {
  const { size } = design.rings[index];
  return { ...design, base: { ...design.base, ...ringDesign(design, index), thicknessFollows: false }, rings: [{ size }] };
}
