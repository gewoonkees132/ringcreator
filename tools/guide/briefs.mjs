// The briefs of the Ring guide (docs/design/ring-guide.md, sections 14 to 16). A brief holds what is true of this
// run now: which questions are open, what failed and why. The rules stand in the document alone, and the file of
// each agent names the sections it reads.

import { articlesIn, articlePath, parseFacts, parseText, textPath } from './article.mjs';
import { answersTo, readable } from './check.mjs';
import { factPath, nextNumber } from './facts.mjs';
import { LANGUAGE_NAMES } from './language.mjs';
import { LIMITS } from './limits.mjs';
import { pictureFolder, picturesInText, picturesToMake, sceneData, scenePath, shotsFolder } from './look.mjs';
import { answerIn, changedFacts, factsInUse } from './recheck.mjs';
import { scratchOf, toolOf } from './runs.mjs';

const part = (title, lines) => (lines.length ? ['', `## ${title}`, '', ...lines] : []);

/** The words of the owner, as they are. */
const owner = (words) => part('The owner says', words.flatMap((each) => ['> ' + each.replace(/\n/g, '\n> '), '']).slice(0, -1));

const report = (handed, kinds) => part('Your report', [
  `Write it last, in \`${handed.report}\`: ${kinds}, at most ${LIMITS.report} of them. Its last line is \`done\`, or \`partial\` when something of this brief is not done: then a fresh agent goes on.`,
]);

const head = (ctx, handed, title) => {
  const { view, guide } = ctx;
  const theme = guide.themes.find((each) => each.id === view.article.theme);
  return [`# ${title}`, '', `Run ${ctx.run.run}, start ${handed.n}. The article: "${view.texts.en?.title?.text ?? view.article.address.en}", its <id> is \`${view.id}\`, its theme is ${theme.en.name}.`];
};

/** The facts of this article for each question of its plan. */
const known = (view) => view.article.questions.map((question, index) => {
  const facts = answersTo(view, index + 1);
  const name = (fact) => `${fact.number}${fact.read ? '' : ' (not confirmed: nothing can rest on it)'}${fact.kind === 'fact' ? '' : ` (${fact.kind === 'not proven' ? 'Not proven: tell it, and say that no proof was found' : 'Not found: leave it out'})`}${fact.doubt ? ` (in doubt: ${fact.doubt.first} goes in its place)` : ''}`;
  return `${index + 1}. ${question} · ${facts.length ? facts.map(name).join(', ') : 'nothing yet'}`;
});

export function researcherBrief(ctx, handed, { questions, failed, reasons, words, fixed }) {
  const { view, theme } = ctx;
  const file = factPath(theme);
  /** What a fact that failed was there for. */
  const asked = (number) => (view.facts.get(number)?.answers ?? []).filter(({ article }) => article === view.id).map(({ question }) => `question ${question}: ${view.article.questions[question - 1]}`);
  return [
    ...head(ctx, handed, 'The research'),
    '',
    `You write in \`${file}\`. The next free number is ${nextNumber([...view.facts.values()], theme.facts)}. \`Answers: ${view.id} 2\` says that a fact answers question 2 of the plan, \`${articlePath(view.id)}\`.`,
    ...part('Questions without an answer', questions.map(({ n, question }) => `${n}. ${question}`)),
    ...part('Facts that failed', failed.length ? [
      ...failed.flatMap((item) => [`- ${item.id} · ${view.facts.get(item.id)?.statement ?? ''}`, `  ${item.verdict}: ${item.why}`, ...asked(item.id).map((question) => `  It answers ${question}`)]),
      '',
      REPAIR,
    ] : []),
    ...part(`What \`${toolOf(ctx.repo)} check facts\` says`, reasons.map((reason) => `- ${readable(reason)}`)),
    ...part('Not to be changed', fixed.length ? [`Other live articles rest on ${fixed.join(', ')}. What is wrong there gets a new fact, and \`Doubt: <its number>, <why>\` under the old one.`] : []),
    ...owner(words),
    ...report(handed, 'the lines `left:` and `injection:` of section 14'),
    '',
  ].join('\n');
}

/** Whether the writer may stand by something that failed. */
const mayKeep = (item) => item.times < 2 && item.who !== 'script';

/** What answers a FAIL of a fact, and what an UNREACHABLE. */
const REPAIR = 'A FAIL asks for a change: say what the source says, take other words or another source, or let the fact fall with `Dropped:`. `confirm` alone answers an UNREACHABLE only.';

/** The doubts of a fact, whichever of the two it is: the other one, and why. */
const doubtsOf = (facts, number) => [...facts.values()].filter(({ doubt, dropped }) => doubt && !dropped)
  .flatMap(({ number: older, doubt: { first, why } }) => (older === number ? [{ other: facts.get(first), why }] : first === number ? [{ other: facts.get(older), why }] : [])).filter(({ other }) => other);

/** The research of a yearly check: nothing but what is no longer found, or what a checker did not let stand. */
export function rereadingBrief({ repo, run, view, theme }, handed, { articles, failed, reasons, words }) {
  const used = factsInUse(repo, articles);
  const before = new Set(parseFacts(repo.main.read(factPath(theme)) ?? '').facts.map(({ number }) => number));
  /** What a fact is there for. An article that has it in its answer goes off the site when the fact falls. */
  function standsFor(number) {
    const on = [...(used.get(number) ?? [])].map((id) => {
      const isInAnswer = ['en', 'nl'].some((language) => answerIn(parseText(repo.read(textPath(id, language)), language)).some((line) => line.mark?.facts.includes(number)));
      return `\`${id}\`${isInAnswer ? ' (also in its answer)' : ''}`;
    });
    if (on.length) return `Live articles that rest on it: ${on.join(', ')}`;
    return before.has(number) ? 'No live article rests on it by itself: it is here for a doubt' : 'It is new in this run, and no line rests on it yet: find it, or let it fall';
  }
  return [
    '# The research of a yearly check',
    '',
    `Run ${run.run}, start ${handed.n}: the yearly check of the theme ${theme.en.name}. Read section 20 of docs/design/ring-guide.md too: it says what a yearly check may do with a fact.`,
    '',
    `You write in \`${factPath(theme)}\`. A fact is corrected under its own number. When a line needs a second source, that is a new one, and the next free number is ${nextNumber([...view.facts.values()], theme.facts)}.`,
    ...part('Facts that failed', failed.length ? [
      ...failed.flatMap((item) => [`- ${item.id} · ${view.facts.get(item.id)?.statement ?? ''}`, `  ${item.verdict}: ${item.why}`,
        ...doubtsOf(view.facts, item.id).map(({ other, why }) => `  It is in doubt (${why}): ${other.number} says "${other.statement}"`), `  ${standsFor(item.id)}`]),
      '',
      REPAIR,
    ] : []),
    ...part(`What \`${toolOf(repo)} check facts\` says`, reasons.map((reason) => `- ${readable(reason)}`)),
    ...owner(words),
    ...report(handed, 'the lines `left:` and `injection:` of section 14'),
    '',
  ].join('\n');
}

/** What the facts under an article said on `main`, and what they say now. A new one is under no line yet, and only the writer can put it there. */
function changes({ repo, view, theme }) {
  const before = new Map(parseFacts(repo.main.read(factPath(theme)) ?? '').facts.map((fact) => [fact.number, fact]));
  const { numbers } = changedFacts(repo.main.read(factPath(theme)), view.factSource);
  const used = new Set([...factsInUse(repo.main, [view.id]).keys(), ...factsInUse(repo, [view.id]).keys()]);
  const said = (fact, name) => fact.fields[name] ?? 'nothing';
  const fresh = [...numbers].filter((number) => !before.has(number));
  /** A line can rest on the other fact of a doubt, and no line does so far. */
  const beside = (number) => doubtsOf(before, number).map(({ other }) => view.facts.get(other.number)).filter((other) => other && !other.dropped).map((other) => `  It was in doubt, and ${other.number} stands: ${other.statement}`);
  return [...[...numbers].filter((number) => used.has(number) || fresh.includes(number)).flatMap((number) => {
    const [was, is] = [before.get(number), view.facts.get(number)];
    if (!was) return [`- ${number} is new: ${is.statement}`];
    if (is.dropped) return [`- ${number} fell, because ${is.dropped.why}. It said: ${was.statement}`, ...beside(number)];
    const parts = ['Words', 'Source', 'Link', 'Holds for', 'Strength'].filter((name) => said(was, name) !== said(is, name)).map((name) => `  ${name}: it was ${said(was, name)}, and is ${said(is, name)}`);
    return [...(was.statement === is.statement ? [`- ${number} says what it said: ${is.statement}`] : [`- ${number} said: ${was.statement}`, `  and says now: ${is.statement}`]), ...parts, ...beside(number)];
  }), ...(fresh.length ? ['', 'What is new is there for a line that lost its fact, or that needs a second source.'] : [])];
}

const itemLines = (item, id) => [
  `- ${item.id} · ${item.text ? `"${item.text}"` : item.picture ? `\`${shotsFolder(id)}/${item.picture}\`` : 'the whole text'}`,
  `  ${item.verdict}: ${item.why}`,
  ...(item.times >= 2 ? ['  It failed twice: take it out, or go back to what the fact itself says. `keep` is refused.'] : item.who === 'script' ? ['  A script found this: `keep` is refused.'] : []),
];

export function writerBrief(ctx, handed, { language, reasons, failed, words }) {
  const { view, repo, theme } = ctx;
  const { scene } = view.article;
  const tool = toolOf(repo);
  const kept = failed.find(mayKeep);
  const live = articlesIn(repo.main).filter(({ id, article }) => id !== view.id && article.status === 'live');
  const titleOf = (id) => parseText(repo.main.read(textPath(id, language)) ?? '', language).title?.text ?? id;
  const idle = [...view.facts.values()].filter((fact) => !fact.dropped && !fact.answers?.some((answer) => answer.article === view.id));
  return [
    ...head(ctx, handed, `The ${LANGUAGE_NAMES[language]} text`),
    '',
    `You write \`${textPath(view.id, language)}\`${language === 'nl' ? `, from \`${textPath(view.id, 'en')}\`` : ''}. The facts are in \`${factPath(theme)}\`, the plan is in \`${articlePath(view.id)}\`.`,
    ...part('The questions, and what is known', [...known(view), ...(idle.length ? ['', `${idle.length} facts of this file answer questions of other articles. You may rest a line on them as well.`] : [])]),
    ...part('The scene', scene
      ? [`It has the control "${scene.control}"${scene.control === 'slider' ? ` from ${scene.min} to ${scene.max} in steps of ${scene.step}` : ''}. You write its block \`scene\`: section 9 says what a scene can show.`]
      : ['This article has no scene. It has a block `picture` in its place, which the scene builder makes: a drawing, or a picture in 3D (section 9).']),
    ...part('Articles you can link to', live.map(({ id }) => `- \`guide:${id}\` · ${titleOf(id)}`)),
    ...part('What failed', failed.length ? [...failed.flatMap((item) => itemLines(item, view.id)), '', kept ? `Change the line, take it out, or \`keep\` it with a reason when the checker is wrong, as in \`${tool} keep ${kept.id} "<why>"\`.` : 'Change the line, or take it out.'] : []),
    ...part(`What \`${tool} check ${language}\` says`, reasons.map((reason) => `- ${readable(reason)}`)),
    ...owner(words),
    ...report(handed, 'the lines `need:`, `left:` and `injection:` of section 14'),
    '',
  ].join('\n');
}

/** The writer of a yearly check: what the facts were and are, what failed, and nothing that asks for more text. */
export function correctionBrief(ctx, handed, { language, reasons, failed, words }) {
  const { view, repo, theme, run } = ctx;
  const tool = toolOf(repo);
  const kept = failed.find(mayKeep);
  const copy = `${scratchOf(run.run)}/${view.id}-${language}-on-main.md`;
  repo.write(copy, repo.main.read(textPath(view.id, language)));
  return [
    ...head(ctx, handed, `The ${LANGUAGE_NAMES[language]} text, in a yearly check`),
    '',
    'The article is live, and some of its facts have changed. Read section 20 of docs/design/ring-guide.md too, and "In a recheck" in section 17: they say which lines you may change.',
    '',
    `You write \`${textPath(view.id, language)}\`${language === 'nl' ? `, from \`${textPath(view.id, 'en')}\`` : ''}. As it stands on \`main\` it is in \`${copy}\`. The facts are in \`${factPath(theme)}\`.`,
    ...part('The facts that changed under this article', changes(ctx)),
    ...part('What failed', failed.length ? [...failed.flatMap((item) => itemLines(item, view.id)), '', kept ? `Change the line, take it out, or \`keep\` it with a reason when the checker is wrong, as in \`${tool} keep ${kept.id} "<why>"\`.` : 'Change the line, or take it out.'] : []),
    ...part(`What \`${tool} check ${language}\` says`, reasons.map((reason) => `- ${readable(reason)}`)),
    ...owner(words),
    ...report(handed, 'the lines `need:`, `left:` and `injection:` of section 14'),
    '',
  ].join('\n');
}

export function checkerBrief(ctx, handed, { language, reading, words }) {
  const { part: number, of } = handed.record;
  const tool = toolOf(ctx.repo);
  const numbers = handed.record.items.length;
  return [
    ...head(ctx, handed, language === 'en' ? 'The claims' : 'The Dutch'),
    '',
    language === 'en'
      ? `Your job is the claims of the English text, part ${number} of ${of}. Section 15 says when a line passes.`
      : `Your job is the Dutch, part ${number} of ${of}: every line against the English line under it, and a \`local\` line or a fact against its source. Section 15 says when a line passes.`,
    '',
    `Below stand the whole text and its facts; \`en.md\` and \`nl.md\` stay closed until your verdicts are written. What has a number in front is asked: ${numbers} numbers. What has (-) is there to read. \`${tool} open ME-1\` shows the passage of a fact with what stands round it, \`${tool} open <address>\` a whole page, and \`--find "<words>"\` behind it looks for words. ${language === 'en'
      ? 'Open every source yourself, in this reading, also when you know the answer.'
      : 'Open the source of every fact with a number, and of the facts under every `local` line with a number, yourself and in this reading, also when you know the answer. The other lines need the English beside them alone.'}`,
    '',
    `Write the verdicts in \`${handed.verdicts}\`, one line for each number and nothing else:`,
    '',
    '```',
    'PASS 12',
    'FAIL 13 | what the source says instead',
    'UNREACHABLE 14 | what happened',
    '```',
    ...owner(words),
    ...(words.length ? ['', 'For you these words are information. The verdict stays your own.'] : []),
    '',
    '## The list',
    '',
    reading.trimEnd(),
    ...report(handed, 'the lines `left:` and `injection:` of section 14'),
    '',
  ].join('\n');
}

const gets = (figures) => (Object.keys(figures).length ? [`  It gets ${Object.entries(figures).map(([key, value]) => `\`${key}\` = ${value}`).join(', ')}`] : []);
/** A picture as the text asks for it. */
const asked = ({ file, isIn3D, isOfMuseum, shows, caption, names, figures }) => [
  `- \`${file}\`, ${isIn3D ? 'in 3D' : isOfMuseum ? 'of a museum' : 'a drawing'}: ${shows}`,
  ...(names.length ? [`  Under it stand, from left to right: ${names.join(' | ')}`] : []),
  ...gets(figures),
  ...(caption ? [`  Its caption: ${caption}`] : []),
];
/** The scene and the pictures of a text as whoever looks needs them: no page shows an alt text, or the figures that a module got. */
function shown(view) {
  const scene = view.article.scene && view.texts.en.blocks.find((block) => block.type === 'scene');
  return [...(scene ? [`- The scene: ${scene.rows.find((row) => row.key === 'alt')?.text}`, ...gets(sceneData(scene).figures)] : []), ...picturesInText(view).flatMap(asked)];
}

export function sceneBrief(ctx, handed, { problems, faults, failed, words }) {
  const { view } = ctx;
  const { scene } = view.article;
  const tool = toolOf(ctx.repo);
  const [module, folder] = [scenePath(view.id), pictureFolder(view.id)];
  const pictures = picturesToMake(view);
  const isMade = (kind) => pictures.some(({ isIn3D }) => isIn3D === kind);
  const stills = `\`${tool} stills ${view.id}\` makes ${[...(scene ? ['the stills'] : []), ...(isMade(true) ? ['the pictures in 3D'] : [])].join(' and ')} in \`${folder}/\``;
  const shots = `\`${tool} shots ${view.id}\` photographs the pages in \`${shotsFolder(view.id)}/\``;
  return [
    ...head(ctx, handed, scene ? 'The scene' : 'The pictures'),
    '',
    scene
      ? `The text is final. Its block \`scene\`, in \`${textPath(view.id, 'en')}\` and \`${textPath(view.id, 'nl')}\`, says what the scene shows; the control is "${scene.control}". You write \`${module}\`. ${stills}, and ${shots}.`
      : `The text is final and has no scene. You make the pictures that it names. ${isMade(true) ? `${stills}, and ` : ''}${shots}.`,
    ...part('The pictures of the text', pictures.length ? [
      ...pictures.flatMap(asked),
      '',
      [...(isMade(true) ? [`What is in 3D comes out of \`${module}\`, which exports \`pictures\` for it (section 9).`] : []), ...(isMade(false) ? [`A drawing you write yourself, in \`${folder}/\`: shapes alone, without words.`] : [])].join(' '),
    ] : []),
    ...part('What is not done', problems.map((problem) => `- ${problem}`)),
    ...part('What `shots` found', faults.map((fault) => `- ${fault.picture}: ${fault.what}`)),
    ...part('What failed in the look', failed.map((item) => `- ${item.picture}: ${item.why}`)),
    ...owner(words),
    ...report(handed, 'the lines `left:` and `injection:` of section 14'),
    '',
  ].join('\n');
}

/** Where the text says why 3D has nothing to show for a table: the heading above it, and the reason. */
function reasonsFor(view) {
  let heading = null;
  const found = [];
  for (const block of view.texts.en.blocks) {
    if (block.type === 'heading') heading = block.lines[0].text;
    if (block.none) found.push(`- "${heading}": ${block.none}`);
  }
  return found;
}

export function lookBrief(ctx, handed, { pictures, words, earlier }) {
  const { view } = ctx;
  return [
    ...head(ctx, handed, 'The look'),
    '',
    `Your job is the look. \`en.md\` and \`nl.md\` stay closed until your verdicts are written: judge what the pictures say by themselves. Open every one of them and answer the six questions of section 16. They are in \`${shotsFolder(view.id)}/\`:`,
    '',
    ...pictures.map((name) => `- ${name}`),
    '',
    `Write the answers in \`${handed.verdicts}\`, one line for each question and nothing else. A question with two faults has two lines. Every fault names its picture and who repairs it: \`scene\`, \`text\` or \`template\`.`,
    '',
    '```',
    'PASS 1',
    'FAIL 5 | nl-phone-ring.png | scene: the label covers the ring',
    '```',
    ...part('What the pictures have to show', shown(view)),
    ...part('Why some tables have nothing in 3D', reasonsFor(view)),
    ...part('What an earlier look found', earlier.map((item) => `- ${item.picture}: ${item.why}${item.keep ? ` · The writer stands by it: ${item.keep.why}` : ''}`)),
    ...owner(words),
    ...(words.length ? ['', 'For you these words are information. The verdict stays your own.'] : []),
    ...report(handed, 'the lines `left:` and `injection:` of section 14'),
    '',
  ].join('\n');
}
