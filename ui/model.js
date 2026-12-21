// What the interface knows and does, apart from how it looks: the step on show, the chips,
// the view of the stage, the figure, undo, and what is kept in the browser. The steps and
// the frame read it and call it; a design changes through the store only.

import { ringDesign } from '../core/design.js';
import { redoLine, undoLine } from '../core/describe.js';
import { PROFILE_PARTS, findMetal, findProfile } from '../core/library.js';
import { ringVolume } from '../core/measure.js';
import { priceRings } from '../core/price.js';
import { ringOf } from '../core/profile.js';
import { STEPS, noteKarat, noteRingB, ringBack } from '../store/interface.js';

/** The steps on which the pair may sway after a while of rest (section 9). */
const IDLE_STEPS = ['start', 'done'];

/**
 * @param {{
 *   library: object, words: object, store: object, persist: object, stage: object,
 *   prices: object, ui: object, returning: boolean, cutReturn: number,
 * }} options `ui` is the interface state of the last visit (store/interface.js); `returning`
 *   says whether there was a saved design, which opens every step; `cutReturn` is how long
 *   the band stays cut open after a control is let go, in milliseconds
 */
export function createModel({ library, words, store, persist, stage, prices, ui: saved, returning, cutReturn }) {
  const listeners = new Set();
  const noticeListeners = new Set();
  const emit = (kind) => { for (const listener of listeners) listener(kind); };
  const notice = (text) => { for (const listener of noticeListeners) listener(text); };

  let ui = saved;
  // On a first visit a step opens once Next has reached it (D6).
  const reached = new Set(returning ? STEPS : STEPS.slice(0, STEPS.indexOf(ui.step) + 1));
  let cutOpen = false; // the button
  let realSize = false; // the button
  let inUse = false; // a control that cuts the band open is in use, or was a moment ago
  let size = null; // the size that control changes, for the drawing
  let tuning = null; // fine-tuning stands open, with this slider in use
  let front = 0; // the chosen ring on Each ring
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
  })), prices, library);

  // ── The view of the stage (section 9) ─────────────────────────────────────

  /** What the step shows at rest. */
  const restingView = () => (ui.step === 'each' && store.design().rings.length > 1 ? 'each' : 'pair');

  function view() {
    // While Real size is on, a control does not cut the band open.
    if (realSize) return 'real';
    if (cutOpen || inUse || tuning) return 'cut';
    return restingView();
  }

  /** The ring that is cut open: on Each ring the chosen one, otherwise ring A. */
  const cutRing = () => (ui.step === 'each' ? Math.min(front, store.design().rings.length - 1) : 0);

  /** The sliders a shape has. */
  const slidersOf = (profileId) => PROFILE_PARTS.filter((part) => findProfile(library, profileId)[part] !== null);

  function look() {
    stage.setView(view(), { front: cutRing() });
    stage.setIdle(IDLE_STEPS.includes(ui.step));
  }

  // ── What is kept ──────────────────────────────────────────────────────────

  function setInterface(change) {
    ui = { ...ui, ...change };
    persist.saveInterface(ui);
    // A visitor who looked round without changing anything has a design to come back to as well.
    persist.saveDesign(store.state());
  }

  store.on(({ kind }) => {
    stage.show(store.design());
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

    // ── To read ─────────────────────────────────────────────────────────────

    design: () => store.design(),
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
    front: () => front,
    cutRing,
    slidersOf,
    /** The slider in use while fine-tuning stands open, or null. A shape without it gives its first one. */
    tuning() {
      if (!tuning) return null;
      const sliders = slidersOf(store.design().base.profile.type);
      return sliders.includes(tuning) ? tuning : sliders[0];
    },
    /** The size a control is changing: width, thickness, dome, inside or edge; null when none is. */
    sizeInUse: () => model.tuning() ?? (inUse ? size : null),
    /** The karat the switch of the Metal step shows. */
    karat: () => ui.karat,

    // ── To do ───────────────────────────────────────────────────────────────

    change: (operation, args) => store.change(operation, args),
    commit: (operation, args) => store.commit(operation, args),
    /** Takes back what a drag showed. */
    revert: () => store.revert(),

    /** Opens a step that has been reached. */
    goTo(step) {
      if (!reached.has(step) || step === ui.step) return;
      clearTimeout(timer);
      inUse = false;
      tuning = null;
      setInterface({ step });
      look();
      emit('step');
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
      const step = store.undo();
      if (step) notice(undoLine(step.change, step.design, library, words.all));
    },

    redo() {
      const step = store.redo();
      if (step) notice(redoLine(step.change, step.design, library, words.all));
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

    /**
     * A control that changes the band is taken in hand (true) or let go (false). The band is
     * cut open meanwhile and for a moment after (D41), and the picture is drawn lighter.
     * @param {string} [part] the size it changes, which the drawing marks
     */
    hold(on, part = null) {
      clearTimeout(timer);
      stage.setMoving(on);
      if (on) {
        inUse = true;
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

    /** 14 or 18: a gold changes with the switch; with platinum or silver only the rows do (section 3.4). */
    setKarat(karat) {
      const { family, karat: now } = findMetal(library, store.design().base.metal);
      if (now !== null) {
        store.commit('setMetal', { metal: library.metals.find((metal) => metal.family === family && metal.karat === karat).id });
        return;
      }
      setInterface({ karat });
      emit('karat');
    },

    /** The ring in front on Each ring. */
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

    /** Shows one line for a moment. */
    notice,
    /** Something on show changed that is not in the design: a refusal, the size on the ruler. */
    refresh: () => emit('view'),

    /** Listens to every change, with its kind: those of the store, `step`, `tags`, `view`, `karat`, `front`, `language`. */
    on: (listener) => { listeners.add(listener); },
    onNotice: (listener) => { noticeListeners.add(listener); },
  };

  stage.show(store.design());
  look();
  return model;
}
