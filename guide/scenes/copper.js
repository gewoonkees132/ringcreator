// A ring for the trial of the loop: the switch turns the part that is not gold grey.

const OUT = 3;

export async function build(stage, figures) {
  const share = figures['share-14'] / 100;
  const ring = stage.ring({ metal: 'gold-yellow-14k' });
  const parts = [{ share, material: stage.metal('gold-yellow-14k') }, { share: 1 - share, material: stage.plain('#A2A19F') }];
  const rest = { name: 'rest', at: null, side: 'above', small: true };
  stage.look({ hold: Array.from({ length: 60 }, (_, k) => ring.at(k / 60, { out: OUT })), room: { top: 0.16, right: 0.05, bottom: 0.06, left: 0.05 } });
  return {
    show(position) {
      ring.parts(position === 'gold' ? parts : null);
      rest.at = position === 'gold' ? ring.at(0.97, { out: OUT }) : null;
    },
    labels: [rest],
  };
}
