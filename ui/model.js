// What the interface knows and does, apart from how it looks: the step on show, the chips,
// the view of the stage, the figure, undo, and what is kept in the browser. The steps and
// the frame read it and call it; a design changes through the store only.

import { ringDesign } from '../core/design.js';
import { onlyLine, redoLine, undoLine } from '../core/describe.js';
import { adviceOn, builtRing } from '../core/details.js';
import { PLACES, PROFILE_PARTS, findMetal, findProfile, hasDetail } from '../core/library.js';
import { ringVolume } from '../core/measure.js';
import { applyOperation } from '../core/ops.js';
import { priceRings } from '../core/price.js';
import { ringOf } from '../core/profile.js';
import { STEPS, noteKarat, noteRingB, ringBack, screenFor } from '../store/interface.js';
import { operationFor, ownOnStep, propertyOf } from './hand.js';

/** The steps on which the pair may sway after a while of rest (section 9). */
const IDLE_STEPS = ['start', 'done'];

/**
 * @param {{
 *   library: object, words: object, store: object, persist: object, stage: object,
 *   prices: object, ui: object, returning: boolean, cutReturn: number, system: string,
 *   device: () => string, zoomed: () => boolean,
 * }} options `prices` is store/prices.js; `ui` is the interface state of the last visit (store/interface.js); `returning`
 *   says whether there was a saved design, which opens every step; `cutReturn` is how long
 *   the band stays cut open after a control is let go, in milliseconds; `system` is the size
 *   system of a first visit; `device` names the screen as it is now (ui/size/device.js), and
 *   `zoomed` says whether the page is pinched in
 */
export function createModel({ library, words, store, persist, stage, prices, ui: saved, returning, cutReturn, system, device, zoomed }) {
  const listeners = new Set();
  const noticeListeners = new Set();
  const emit = (kind) => { for (const listener of listeners) listener(kind); };
  const notice = (text, options) => { for (const listener of noticeListeners) listener(text, options); };

  let ui = screenFor(saved, device());
  // On a first visit a step opens once Next has reached it (D6).
  const reached = new Set(returning ? STEPS : STEPS.slice(0, STEPS.indexOf(ui.step) + 1));
  let cutOpen = false; // the button
  let realSize = false; // the button
  let inUse = false; // a control that cuts the band open is in use, or was a moment ago
  let isHeld = false; // a control is in the hand at this moment
  let size = null; // the size that control changes, for the drawing
  let tuning = null; // fine-tuning stands open, with this slider in use
  let place = null; // the place of Details that is open: in the panel on Metal, or in the row on Each ring
  let [lastPlace] = PLACES; // the one that was open last during this visit: it opens again
  let front = 0; // the chosen ring on Each ring
  let only = new Set(); // on Shape, Width and Metal: the properties whose control changes ring A only
  let karatB = null; // the karat ring B's switch showed last, for this visit
  let timer = 0;
  const volumes = new Map(); // a ring, as text → its volume

  // ── The figure ────────────────────────────────────────────────────────────

  function volumeOf(ring) {
    const key = JSON.stringify(ring);
    if (!volumes.has(key)) {
      if (volumes.size > 200) volumes.clear();
      volumes.set(key, ringVolume(ring, library));
    }
    return volumes.get(key);
  }

  /** Weight and value of a design: per ring and together, rounded as they show. */
  const priceOf = (design) => priceRings(design.rings.map((_, index) => ({
    volume: volumeOf(ringOf(design, index)), metal: ringDesign(design, index).metal,
  })), prices.current(), library);

  // ── The view of the stage (sections 9 and 26) ─────────────────────────────

  /** What the step shows when it opens. On Done a pair with a detail stands as it does in the panel Details (D108). */
  function restingView() {
    const design = store.design();
    if (ui.step === 'each' && design.rings.length > 1) return 'each';
    return ui.step === 'done' && design.rings.some((_, index) => hasDetail(builtRing(design, index, library))) ? 'details' : 'pair';
  }

  function view() {
    // While Real size is on, a control does not cut the band open.
    if (realSize) return 'real';
    if (cutOpen || inUse || tuning) return 'cut';
    if (place === null) return restingView();
    return ui.step === 'each' ? 'eachDetails' : 'details';
  }

  /** The ring in hand, whose values the controls show and which is cut open: on Each ring the chosen one, otherwise ring A. */
  const ringInHand = () => (ui.step === 'each' ? Math.min(front, store.design().rings.length - 1) : 0);

  /** The sliders a shape has. */
  const slidersOf = (profileId) => PROFILE_PARTS.filter((part) => findProfile(library, profileId)[part] !== null);

  function look() {
    stage.setView(view(), { front: ringInHand(), pixelsPerMm: ui.screen?.pixelsPerMm });
    stage.setIdle(IDLE_STEPS.includes(ui.step));
  }

  // ── What is kept ──────────────────────────────────────────────────────────

  function setInterface(change) {
    ui = { ...ui, ...change };
    persist.saveInterface(ui);
    // A visitor who looked round without changing anything has a design to come back to as well.
    persist.saveDesign(store.state());
  }

  // ── Which ring a control changes (sections 3.5 and 15) ────────────────────

  /**
   * A shared step looks which controls open on a value of ring B's own: those change ring A
   * only. It looks when it is opened and after an undo or a redo, and at no other time, so
   * that bringing ring A to ring B's value never drags ring B along.
   */
  const lookAgain = () => { only = new Set(ownOnStep(ui.step, store.design())); };

  /** The one ring a control changes: on Each ring the chosen one. Null for both. */
  const ringFor = (property) => (ui.step === 'each' ? ringInHand() : only.has(property) ? 0 : null);

  const stepFor = (action, value) => operationFor(action, value, { design: store.design(), ring: ringFor(propertyOf(action)), library });

  const karatOf = (index) => findMetal(library, ringDesign(store.design(), index).metal).karat;

  store.on(({ kind }) => {
    stage.show(store.design());
    if (['undo', 'redo', 'open'].includes(kind)) lookAgain();
    if (kind !== 'change' && store.design().rings.length > 1) karatB = karatOf(1) ?? karatB;
    if (kind !== 'change') {
      setInterface(noteKarat(noteRingB(ui, store.design(), { opened: kind === 'open' }), store.design(), library));
      look();
    }
    emit(kind);
  });

  const model = {
    library,
    words,
    stage,
    prices,

    // ── To read ─────────────────────────────────────────────────────────────

    design: () => store.design(),
    /** Whether the visitor has a design of their own: at least one step of history (section 8). */
    hasOwnDesign: () => store.hasOwnDesign(),
    /** 1 or 2. */
    ringCount: () => store.design().rings.length,
    step: () => ui.step,
    tags: () => ui.tags,
    language: () => words.language,
    isReached: (step) => reached.has(step),
    /** The step before or after the one on show, or null. */
    neighbour: (by) => STEPS[STEPS.indexOf(ui.step) + by] ?? null,
    stepName: (step) => words.tn(`step.${step}`, store.design().rings.length),
    canUndo: () => store.canUndo(),
    canRedo: () => store.canRedo(),
    price: () => priceOf(store.design()),
    priceOf,
    cutOpen: () => cutOpen,
    realSize: () => realSize,
    view,
    restingView,
    /** The ring in hand: 0 for ring A, 1 for ring B. */
    ringInHand,
    /** What the ring in hand shows: its shape, width, thickness, metal, edges, middle and surface. */
    ring: () => ringDesign(store.design(), ringInHand()),
    /** The ring in hand as it is built, with what is left off (section 28). */
    built: () => builtRing(store.design(), ringInHand(), library),
    ringFor,
    /** What there is to say about a choice of a place that has no room, or null (core/details.js). */
    advice: (at, value) => adviceOn(store.design(), ringFor(at), at, value, library),
    /**
     * The line above a shared control that changes ring A only, or null (section 3.5).
     * @param {'slider'|'cards'|'sliders'|'rows'|'choice'} control what the line calls it
     */
    onlyLine: (property, control) => (only.has(property) ? onlyLine(store.design(), property, control, library, words.all) : null),
    /** The design a tap on a control would give. */
    designWith(action, value) {
      const step = stepFor(action, value);
      return step ? applyOperation(store.design(), step.operation, step.args, library).design : store.design();
    },
    slidersOf,
    /** The slider in use while fine-tuning stands open, or null. A shape without it gives its first one. */
    tuning() {
      if (!tuning) return null;
      const sliders = slidersOf(model.ring().profile.type);
      return sliders.includes(tuning) ? tuning : sliders[0];
    },
    /** The place of Details that is open: 'edges', 'middle' or 'surface'; null while the metals show, and while the row on Each ring is shut. */
    place: () => place,
    /** The size a control is changing: width, thickness, dome, inside, edge, or `middle.width`; null when none is. */
    sizeInUse: () => model.tuning() ?? (inUse ? size : null),
    isHeld: () => isHeld,
    /** The karat the switch shows: that of the ring in hand while it is a gold, otherwise the one it showed last. */
    karat: () => karatOf(ringInHand()) ?? (ringInHand() === 1 ? karatB : null) ?? ui.karat,
    /** The size system on show: the one chosen, or that of the browser's language. */
    system: () => ui.system ?? system,

    /** How many pixels a millimetre takes on this screen, or null until it has been set up. */
    pixelsPerMm: () => ui.screen?.pixelsPerMm ?? null,
    /** The page is pinched in, so nothing on it has its true size. */
    zoomed,

    // ── To do ───────────────────────────────────────────────────────────────

    change: (operation, args) => store.change(operation, args),
    /** One undo step: an operation with its arguments, or a list of `{ operation, args }`. */
    commit: (operation, args) => store.commit(operation, args),
    /**
     * Shows what a control is dragged to: on Shape, Width and Metal for both rings, or for ring A
     * alone; on Each ring for the chosen ring. The actions are those of ui/hand.js.
     * @returns {object[]} the notes of the operation
     */
    drag(action, value) {
      const step = stepFor(action, value);
      return step ? store.change(step.operation, step.args) : [];
    },
    /** Sets what a control was set to, as one undo step. False where it does nothing. */
    set(action, value) {
      const step = stepFor(action, value);
      if (step) store.commit(step.operation, step.args);
      return step !== null;
    },
    /** The button in the line of a control that changes ring A only: it changes both from now on. */
    release(property) {
      const differs = store.design().rings[1]?.own?.[property] !== undefined;
      only.delete(property);
      // "Make them the same" gives ring B ring A's value first.
      if (differs) store.commit('linkRing', { ring: 1, property });
      else emit('view');
    },
    /** Takes back what a drag showed. */
    revert: () => store.revert(),

    /** Opens a step that has been reached. Metal always opens with the metals, also from its own panel Details. */
    goTo(step) {
      if (!reached.has(step) || (step === ui.step && (place === null || step === 'each'))) return;
      clearTimeout(timer);
      inUse = false;
      tuning = null;
      place = null;
      setInterface({ step });
      lookAgain();
      look();
      emit('step');
    },

    /** Opens the design of a link: on Done, with every step open. One undo step over an own design. */
    openDesign(design) {
      for (const step of STEPS) reached.add(step);
      store.open(design);
      model.goTo('done');
    },

    /** Next: the step after this one, reached from now on. */
    next() {
      const step = model.neighbour(1);
      if (!step) return;
      reached.add(step);
      model.goTo(step);
    },

    toggleTag(tag) {
      const tags = library.tags.flatMap((group) => group.tags)
        .filter((id) => (id === tag ? !ui.tags.includes(id) : ui.tags.includes(id)));
      setInterface({ tags });
      emit('tags');
    },

    /** A pair or one ring. Going back to a pair gives ring B its size and name again (section 3.1). */
    setRingCount(count) {
      if (count === store.design().rings.length) return;
      store.commit('setRingCount', count === 2 ? ringBack(ui) : { count });
    },

    /** Start again: the Classic design on Start, with the chips cleared. One undo step. */
    startAgain() {
      setInterface({ tags: [] });
      store.commit('startFrom', { design: library.designs.default });
      model.goTo('start');
      emit('tags');
    },

    undo() {
      const from = store.design();
      const step = store.undo();
      if (step) notice(undoLine(step.change, step.design, library, words.all, from));
    },

    redo() {
      const from = store.design();
      const step = store.redo();
      if (step) notice(redoLine(step.change, step.design, library, words.all, from));
    },

    /** The Cut open button: stays from step to step, and switches Real size off. */
    toggleCut() {
      cutOpen = !cutOpen;
      if (cutOpen) realSize = false;
      look();
      emit('view');
    },

    /** The Real size button: stays from step to step, and switches Cut open off. */
    toggleReal() {
      realSize = !realSize;
      if (realSize) cutOpen = false;
      look();
      emit('view');
    },

    /** Keeps what the set-up of the screen found (section 5). */
    setScreen(pixelsPerMm) {
      setInterface({ screen: { pixelsPerMm, device: device() } });
      look();
      emit('view');
    },

    /** Drops the set-up when this is another screen now: a zoom, a resolution, a turned phone. */
    checkScreen() {
      const next = screenFor(ui, device());
      if (next === ui) return;
      setInterface({ screen: next.screen });
      realSize = false;
      look();
      emit('view');
    },

    /**
     * A control that changes the band is taken in hand (true) or let go (false). The band is
     * cut open meanwhile and for a moment after (D41), and the picture is drawn lighter.
     * @param {string} [part] the size it changes, which the drawing marks; without one the band stays whole
     */
    hold(on, part = null) {
      clearTimeout(timer);
      isHeld = on;
      stage.setMoving(on);
      if (on) {
        inUse = part !== null;
        size = part;
      } else {
        timer = setTimeout(() => {
          inUse = false;
          look();
          emit('view');
        }, cutReturn);
      }
      look();
      emit('view');
    },

    /** Cuts the band open for a moment, as choosing a shape does (section 3.2). */
    flashCut(part = null) {
      model.hold(false);
      inUse = true;
      size = part;
      look();
      emit('view');
    },

    /**
     * Opens fine-tuning with this slider in use, or closes it with null. The band stays cut
     * open for as long as it stands open.
     */
    tune(part) {
      if (tuning === part) return;
      tuning = part;
      look();
      emit('view');
    },

    /**
     * Opens the panel Details on Metal at one of the three places, or goes back to the metals
     * with null; on Each ring it does the same for the row Details. For as long as it is open the
     * pair stands turned further, or on Each ring the chosen ring.
     */
    openPlace(next = lastPlace) {
      if (place === next) return;
      place = next;
      lastPlace = next ?? lastPlace;
      look();
      emit('view');
    },

    /** 14 or 18: a gold changes with the switch; with platinum or silver only the rows do (section 3.4). */
    setKarat(karat) {
      const { family, karat: now } = findMetal(library, model.ring().metal);
      if (now !== null) {
        model.set('metal', library.metals.find((metal) => metal.family === family && metal.karat === karat).id);
        return;
      }
      if (ringInHand() === 1) karatB = karat;
      else setInterface({ karat });
      emit('karat');
    },

    setSystem(next) {
      setInterface({ system: next });
      emit('system');
    },

    /** Chooses the ring on Each ring: it comes to the front. */
    setFront(index) {
      if (front === index) return;
      front = index;
      look();
      emit('front');
    },

    async setLanguage(language) {
      await words.use(language);
      setInterface({ language });
      emit('language');
    },

    /**
     * Shows one line for a moment. With `stays` it stands until the visitor closes it, also
     * after another line has been shown over it; null takes such a line away.
     * @type {(text: string | null, options?: {stays?: boolean}) => void}
     */
    notice,
    /** Something on show changed that is not in the design: a refusal, the size on the ruler. */
    refresh: () => emit('view'),

    /** Listens to every change, with its kind: those of the store, `step`, `tags`, `view`, `karat`, `front`, `system`, `language`, and `prices`. */
    on: (listener) => { listeners.add(listener); },
    onNotice: (listener) => { noticeListeners.add(listener); },
  };

  prices.on(() => emit('prices'));
  // Tapping the other ring chooses it (section 3.5).
  stage.on('tap', ({ ring }) => { if (ui.step === 'each' && ring < store.design().rings.length) model.setFront(ring); });

  lookAgain();
  if (store.design().rings.length > 1) karatB = karatOf(1);
  stage.show(store.design());
  look();
  return model;
}
