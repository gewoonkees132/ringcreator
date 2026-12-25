// What the interface knows and does, apart from how it looks. A design changes through the store.

import { ringDesign } from '../core/design.js';
import { onlyLine, redoLine, undoLine } from '../core/describe.js';
import { adviceOn, builtRing } from '../core/details.js';
import { FILE_KINDS, fileKinds } from '../core/files.js';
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
 * }} options `ui` is the interface state of the last visit (store/interface.js); `returning` whether
 *   there was a saved design, which opens every step; `cutReturn` how many milliseconds the band
 *   stays cut open after a control is let go; `system` the size system of a first visit; `device`
 *   names the screen as it is now (ui/size/device.js)
 */
export function createModel({ library, words, store, persist, stage, prices, ui: saved, returning, cutReturn, system, device, zoomed }) {
  const listeners = new Set();
  const noticeListeners = new Set();
  let untold = null; // the kinds of change of a press that is not done yet
  const emit = (kind) => {
    if (untold) untold.push(kind);
    else for (const listener of listeners) listener(kind);
  };
  const notice = (text, options) => { for (const listener of noticeListeners) listener(text, options); };

  let ui = screenFor(saved, device());
  // On a first visit a step opens once Next has reached it (D6).
  const reached = new Set(returning ? STEPS : STEPS.slice(0, STEPS.indexOf(ui.step) + 1));
  let [cutOpen, realSize] = [false, false]; // the two buttons
  let inUse = false; // a control cuts the band open, or did a moment ago
  let isHeld = false; // a control is in the hand
  let size = null; // the size that control changes, for the drawing
  let tuning = null; // fine-tuning stands open, with this slider in use
  let place = null; // the place of Details that is open, on Metal or on Each ring
  let [lastPlace] = PLACES; // the one that was open last: it opens again
  let front = 0; // the chosen ring on Each ring
  let only = new Set(); // the properties whose shared control changes ring A only
  let karatB = null; // the karat ring B's switch showed last
  let [fileKind] = FILE_KINDS; // the 3D file that was chosen on Done, for this visit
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

  const priceOf = (design) => priceRings(design.rings.map((_, index) => ({
    volume: volumeOf(ringOf(design, index)), metal: ringDesign(design, index).metal,
  })), prices.current(), library);

  // ── The view of the stage (sections 9 and 26) ─────────────────────────────

  /** What a step shows when it opens. On Done a pair with a detail stands as in the panel Details (D108). */
  function restingView() {
    const design = store.design();
    if (ui.step === 'each' && design.rings.length > 1) return 'each';
    return ui.step === 'done' && design.rings.some((_, index) => hasDetail(builtRing(design, index, library))) ? 'details' : 'pair';
  }

  function view() {
    // Also while a control is in use.
    if (realSize) return 'real';
    if (cutOpen || inUse || tuning) return 'cut';
    if (place === null) return restingView();
    return ui.step === 'each' ? 'eachDetails' : 'details';
  }

  /** The ring whose values the controls show and which is cut open: on Each ring the chosen one, otherwise ring A. */
  const ringInHand = () => (ui.step === 'each' ? Math.min(front, store.design().rings.length - 1) : 0);

  const slidersOf = (profileId) => PROFILE_PARTS.filter((part) => findProfile(library, profileId)[part] !== null);

  function look() {
    stage.setView(view(), { front: ringInHand(), pixelsPerMm: ui.screen?.pixelsPerMm });
    stage.setIdle(IDLE_STEPS.includes(ui.step));
  }

  // ── What is kept ──────────────────────────────────────────────────────────

  function setInterface(change) {
    ui = { ...ui, ...change };
    persist.saveInterface(ui);
    // Who looked round without changing anything has a design to come back to as well.
    persist.saveDesign(store.state());
  }

  // ── Which ring a control changes (sections 3.5 and 15) ────────────────────

  /**
   * Which controls of a shared step open on a value of ring B's own: those change ring A only. It
   * looks when the step opens and after an undo or a redo, not while ring A comes to ring B's value.
   */
  const lookAgain = () => { only = new Set(ownOnStep(ui.step, store.design())); };

  /** The one ring a control changes, or null for both. */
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
    hasOwnDesign: () => store.hasOwnDesign(),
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
    ringInHand,
    /** What the ring in hand shows, with every detail that was asked for. */
    ring: () => ringDesign(store.design(), ringInHand()),
    /** The same as it is built, with what is left off (section 28). */
    built: () => builtRing(store.design(), ringInHand(), library),
    ringFor,
    advice: (at, value) => adviceOn(store.design(), ringFor(at), at, value, library),
    /** The line above a shared control that changes ring A only, or null (section 3.5). */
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
    place: () => place,
    /** The size a control is changing: 'width', 'dome', 'middle.width', or null. */
    sizeInUse: () => model.tuning() ?? (inUse ? size : null),
    isHeld: () => isHeld,
    /** What the switch shows: the karat of the ring in hand while it is a gold, otherwise the one it showed last. */
    karat: () => karatOf(ringInHand()) ?? (ringInHand() === 1 ? karatB : null) ?? ui.karat,
    system: () => ui.system ?? system,

    /** The kinds of 3D file the design has, and the one the switch on Done stands on: Plain where there is none as designed. */
    fileKinds: () => fileKinds(store.design(), library),
    fileKind: () => (model.fileKinds().includes(fileKind) ? fileKind : 'plain'),

    pixelsPerMm: () => ui.screen?.pixelsPerMm ?? null,
    /** The page is pinched in, so nothing on it has its true size. */
    zoomed,

    // ── To do ───────────────────────────────────────────────────────────────

    change: (operation, args) => store.change(operation, args),
    /** One undo step: an operation with its arguments, or a list of `{ operation, args }`. */
    commit: (operation, args) => store.commit(operation, args),
    /** Shows what a control is dragged to. The actions are those of ui/hand.js. @returns {object[]} the notes of the operation */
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
    revert: () => store.revert(),
    /** A press that does several things at once is told once, when it is done: a tap on a name takes hold, moves and lets go. */
    atOnce(work) {
      const kinds = untold = [];
      try { work(); } finally { untold = null; }
      if (kinds.length > 0) emit(kinds.includes('commit') ? 'commit' : kinds.at(-1));
    },

    /** Opens a step that has been reached. Metal always opens with the metals: from Details its place on the rail leads back to them. */
    goTo(step) {
      const isHere = step === ui.step;
      if (!reached.has(step) || (isHere && (place === null || step === 'each'))) return;
      clearTimeout(timer);
      inUse = false;
      tuning = null;
      place = null;
      setInterface({ step });
      // Details is a panel within Metal: closing it does not leave the step (sections 3.5 and 26).
      if (!isHere) lookAgain();
      look();
      emit('step');
    },

    /** Opens the design of a link: on Done, with every step open. One undo step over an own design. */
    openDesign(design) {
      for (const step of STEPS) reached.add(step);
      store.open(design);
      model.goTo('done');
    },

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

    /** Cut open stays from step to step, and switches Real size off. */
    toggleCut() {
      cutOpen = !cutOpen;
      if (cutOpen) realSize = false;
      look();
      emit('view');
    },

    /** Real size stays from step to step, and switches Cut open off. */
    toggleReal() {
      realSize = !realSize;
      if (realSize) cutOpen = false;
      look();
      emit('view');
    },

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
     * A control that changes the band is taken in hand (true) or let go (false). Meanwhile the
     * picture is drawn lighter, and the band is cut open until a moment after (D41).
     * @param {string} [part] the size it changes, for the drawing; without one the band stays whole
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

    /** Cuts the band open for a moment (section 3.2). */
    flashCut(part = null) {
      model.hold(false);
      inUse = true;
      size = part;
      look();
      emit('view');
    },

    /** Opens fine-tuning with this slider in use, or closes it with null. */
    tune(part) {
      if (tuning === part) return;
      tuning = part;
      look();
      emit('view');
    },

    /** Opens Details at one of its three places, or closes it with null. */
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

    /** Chooses the 3D file. That belongs to this visit and not to the design: no undo, no link, nothing kept. */
    setFileKind(kind) {
      if (kind === model.fileKind()) return;
      fileKind = kind;
      emit('view');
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
     * Shows one line for a moment. With `stays: true` it stands until the visitor closes it, also
     * after another line has been shown over it; null takes such a line away.
     */
    notice,
    /** Something on show changed that is not in the design. */
    refresh: () => emit('view'),

    /** Listens to every change, with its kind: those of the store and those of `emit`. */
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
