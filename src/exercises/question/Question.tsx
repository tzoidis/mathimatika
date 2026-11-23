// One question, answered with digits, a manipulative or a choice of tiles. The flow is
// Glossa's (PRD §6): a wrong answer just clears, with a gentle clip; after the second
// the answer is shown and the child still makes the right move. Only attempts 1 and 2
// are recorded.

import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../../app/AppContext.tsx';
import { useUpdateSettings } from '../../screens/parent/useSettings.ts';
import { numberRequest } from '../../audio/numberClips.ts';
import { t } from '../../i18n.ts';
import { isTextAllowed, readingContext } from '../../engine/reading/allowedWords.ts';
import { balance } from '../../manipulatives/balance.tsx';
import type { Manipulative } from '../../manipulatives/types.ts';
import { numberLine } from '../../manipulatives/numberLine.tsx';
import { rods } from '../../manipulatives/rods.tsx';
import { ArrowGlyph, route } from '../../manipulatives/route.tsx';
import { mirror } from '../../manipulatives/mirror.tsx';
import type { Direction } from '../../math-core/generators/space.ts';
import type { UiKey } from '../../i18n.ts';
import { tenFrame } from '../../manipulatives/tenFrame.tsx';
import { formatNumber } from '../../math-core/format.ts';
import type { AnswerMode, Choice, Problem, Say, Scene as SceneData } from '../../math-core/generators/types.ts';
import { IconButton } from '../../ui/IconButton.tsx';
import { Mascot, type Mood } from '../../ui/Mascot.tsx';
import { RoundProgress } from '../../ui/RoundProgress.tsx';
import { mulberry32, newSeed } from '../../engine/rng.ts';
import { CheckIcon, NotYetIcon, SpeakerIcon } from '../../ui/Icons.tsx';
import { NumPad } from '../../ui/NumPad.tsx';
import type { ExerciseProps } from '../types.ts';
import { useRobotHook } from '../../dev/robot.ts';
import type { QuestionItem } from './generate.ts';
import { Dots, Scene } from './Scene.tsx';
import { ObjectPicture } from './objects.tsx';
import { PatternItem, ShapePicture, Tower } from './shapes.tsx';
import { SeasonPicture, StoryPicture } from './time.tsx';

const MAX_DIGITS = 3;

/** How long each step of a demo stays on screen. */
const DEMO_STEP_MS = 1300;
/** A demo plays the first time; «listen» plays it again until it has been seen this many times. */
const DEMO_TIMES = 3;

function ManipulativeAnswer<S, C>({
  manipulative,
  config,
  revealed,
  demo,
  onDemoDone,
  onSubmit,
}: {
  manipulative: Manipulative<S, C>;
  config: C;
  revealed: boolean;
  demo: boolean;
  onDemoDone(): void;
  onSubmit(input: string): void;
}) {
  const { audio } = useApp();
  const [state, setState] = useState(() => manipulative.init(config));
  const [demoState, setDemoState] = useState<S | null>(null);
  const { View } = manipulative;

  useEffect(() => {
    if (!demo) return;
    let cancelled = false;
    void (async () => {
      await audio.play({ kind: 'instruction', key: 'worked-example' });
      for (const step of manipulative.demo(config)) {
        if (cancelled) return;
        setDemoState(step);
        await new Promise((resolve) => setTimeout(resolve, DEMO_STEP_MS));
      }
      if (cancelled) return;
      setDemoState(null);
      await audio.play({ kind: 'instruction', key: 'twin-problem' });
      if (!cancelled) onDemoDone();
    })();
    return () => {
      cancelled = true;
    };
    // once per manipulative: the first time it appears
  }, []);

  if (demo) {
    return (
      <div className="manipulative-answer">
        <View state={demoState ?? manipulative.init(config)} onChange={() => undefined} readOnly />
      </div>
    );
  }

  return (
    <div className="manipulative-answer">
      <View state={state} onChange={setState} readOnly={false} highlight={revealed ? manipulative.highlightOf(manipulative.showSolution(config)) : undefined} />
      <IconButton
        label={t('numpad.ok')}
        variant="primary"
        onClick={() => {
          const input = manipulative.read(state);
          if (input !== null) onSubmit(input);
        }}
      >
        <CheckIcon />
      </IconButton>
    </div>
  );
}

function GroupAnswer({ scene, choices, correct, revealed, onSubmit }: { scene: Extract<SceneData, { kind: 'quantity' }>; choices: Choice[]; correct: string; revealed: boolean; onSubmit(input: string): void }) {
  const counts = [scene.left, scene.right];
  const sides = ['left', 'right'] as const;
  return (
    <div className="groups">
      {choices.map((c, i) => (
        <button key={c.value} type="button" data-value={c.value} className={`group-tile ${scene.bigSide === sides[i] ? 'group-tile--big' : ''} ${revealed && String(c.value) === correct ? 'choice-tile--shown' : ''}`} onClick={() => onSubmit(String(c.value))}>
          <Dots n={counts[i]!} />
        </button>
      ))}
    </div>
  );
}

function ChoiceAnswer({ choices, correct, revealed, onSubmit }: { choices: Choice[]; correct: string; revealed: boolean; onSubmit(input: string): void }) {
  return (
    <div className="choices">
      {choices.map((c) => (
        <button key={c.label} type="button" data-value={c.value} className={`choice-tile ${revealed && String(c.value) === correct ? 'choice-tile--shown' : ''}`} onClick={() => onSubmit(String(c.value))}>
          {c.label}
        </button>
      ))}
    </div>
  );
}

/** Tiles that are pictures: shapes, the two things being compared, pattern pieces, sums. */
function PicturesAnswer({ scene, choices, correct, revealed, onSubmit }: { scene: SceneData; choices: Choice[]; correct: string; revealed: boolean; onSubmit(input: string): void }) {
  const content = (c: Choice, i: number) => {
    switch (scene.kind) {
      case 'whichShape':
        return { label: t(`shape.${scene.tiles[i]!.kind}` as UiKey), body: <ShapePicture shape={scene.tiles[i]!} /> };
      case 'lengths': {
        const side = i === 0 ? 'left' : 'right';
        // the box lifts the shorter one so its top ends higher than the taller one's
        const lift = scene.raised === side ? Math.abs(scene.left - scene.right) + 2 : 0;
        return { label: t(i === 0 ? 'choice.left' : 'choice.right'), body: <Tower height={side === 'left' ? scene.left : scene.right} lift={lift} /> };
      }
      case 'pattern':
        return { label: t('choice.option', { n: formatNumber(i + 1) }), body: <PatternItem item={scene.options[i]!} /> };
      case 'arrow':
        return { label: t(`route.${c.label}` as UiKey), body: <ArrowGlyph direction={c.label as Direction} size={72} /> };
      case 'sentence': {
        const [x, y, s] = scene.options[i]!;
        return { label: t('choice.option', { n: formatNumber(i + 1) }), body: <span className="sentence">{[formatNumber(x), '+', formatNumber(y), '=', formatNumber(s)].join(' ')}</span> };
      }
      case 'order':
        return { label: t('choice.option', { n: formatNumber(i + 1) }), body: <StoryPicture story={scene.story} stage={c.value} /> };
      case 'season':
        return { label: t(`season.${c.value}` as UiKey), body: <SeasonPicture season={c.value} /> };
      default:
        return { label: c.label, body: c.label };
    }
  };
  return (
    <div className={`picture-choices picture-choices--${scene.kind}`}>
      {choices.map((c, i) => {
        const { label, body } = content(c, i);
        return (
          <button key={c.value} type="button" data-value={c.value} aria-label={label} className={`picture-tile ${revealed && String(c.value) === correct ? 'choice-tile--shown' : ''}`} onClick={() => onSubmit(String(c.value))}>
            {body}
          </button>
        );
      })}
    </div>
  );
}

/** The scale itself is the answer: tap the pan with the heavier thing. */
function HeavierAnswer({ scene, correct, revealed, onSubmit }: { scene: Extract<SceneData, { kind: 'heavier' }>; correct: string; revealed: boolean; onSubmit(input: string): void }) {
  const pan = (side: 'left' | 'right', id: string, value: number) => (
    <button
      type="button"
      aria-label={t('scale.pan')}
      data-value={value}
      className={`scale-pan scale-pan--${side} ${scene.heavy === side ? 'scale-pan--down' : 'scale-pan--up'} ${scene.bigSide === side ? 'scale-pan--big' : ''} ${revealed && String(value) === correct ? 'choice-tile--shown' : ''}`}
      onClick={() => onSubmit(String(value))}
    >
      <ObjectPicture id={id} />
    </button>
  );
  return (
    <div className={`scale scale--${scene.heavy}`}>
      <div className="scale-beam" />
      <div className="scale-post" />
      {pan('left', scene.left, -1)}
      {pan('right', scene.right, 1)}
    </div>
  );
}

/** A part of what is read aloud: a clip, or which card of the week lights up while the next one plays. */
type Spoken = Say | { light: number | null };

/** The week read aloud from Monday, each card lighting up as its day is said. */
const WEEK_WALK: Spoken[] = [...Array.from({ length: 7 }, (_, i): Spoken[] => [{ light: i + 1 }, { instruction: `day-${i + 1}` }]).flat(), { light: null }];

/**
 * What a question says. The cards of the week carry no names a child of grade 1 can read,
 * so at the first stage the week is read card by card first, and «listen» always does so.
 */
function spokenFor(problem: Problem, listening: boolean): Spoken[] {
  const { scene } = problem;
  return (scene.kind === 'week' || scene.kind === 'month') && (scene.walk || listening) ? [...WEEK_WALK, ...problem.say] : problem.say;
}

/** The week as seven cards from Monday; a name is written only if the child can read it. Today always has the sun. */
function WeekAnswer({ scene, lit, correct, revealed, readable, onSubmit }: { scene: Extract<SceneData, { kind: 'week' | 'month' }>; lit: number | null; correct: string; revealed: boolean; readable(text: string): boolean; onSubmit(input: string): void }) {
  return (
    <div className={`week week--${scene.kind}`} role="group" aria-label={t('week.label')}>
      {Array.from({ length: 7 }, (_, i) => i + 1).map((day) => {
        const name = t(`day.${day}` as UiKey);
        const today = scene.kind === 'week' && day === scene.today;
        return (
          <button key={day} type="button" data-value={day} aria-label={name} className={`week-day week-day--${day} ${today ? 'week-day--today' : ''} ${lit === day ? 'week-day--lit' : ''} ${revealed && String(day) === correct ? 'choice-tile--shown' : ''}`} onClick={() => onSubmit(String(day))}>
            {today && <span className="week-sun" aria-label={t('week.today')} />}
            {readable(name) && <span className="week-name">{name}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** How an answer is written down: the sign for a choice, the number otherwise. */
const labelOf = (problem: Problem, input: string) => problem.choices?.find((c) => String(c.value) === input)?.label ?? input;
const rightInput = (problem: Problem) => (problem.choices ? String(problem.answer.n) : formatNumber(problem.answer));

/** A wrong answer this soon after the last move is a quick one (PRD §6: against guessing). Never shown. */
const QUICK_MS = 2500;
/** Three quick wrong answers in a row, or one while the question is still being read, bring the calm pause. */
const QUICK_IN_A_ROW = 3;
/** How long the calm pause lasts before the question is read again. Never shown. */
const CALM_MS = 3500;
/** The worked example's answer stays on screen this long before the twin problem. */
const EXAMPLE_MS = 1200;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const MANIPULATIVE_MODES: AnswerMode[] = ['tenFrame', 'numberLine', 'balance', 'rods', 'regroup', 'route', 'mirror'];
/** Answers given by tapping a picture: the first time, the tiles light up in turn while a clip says how. */
const TAP_MODES: AnswerMode[] = ['pictures', 'week', 'heavier'];
/** How long the tiles keep lighting up after the clip. */
const TAP_DEMO_MS = 1500;

export function Question({ round, onAnswer, onComplete, roundIndex = 0 }: ExerciseProps) {
  const { audio, settings } = useApp();
  const updateSettings = useUpdateSettings();
  const [seenDemos, setSeenDemos] = useState(settings.seenDemos);
  const [items, setItems] = useState(() => round.items as QuestionItem[]);
  const [index, setIndex] = useState(0);
  /** the worked example of «Δεν ξέρω ακόμα» is on screen */
  const [example, setExample] = useState(false);
  /** the calm pause after hasty answers */
  const [calm, setCalm] = useState(false);
  /** this question is the twin of a worked example: its answers are logged but do not count */
  const [twin, setTwin] = useState(false);
  /** the hedgehog by the question shows how the last answer went, so it is seen without sound too */
  const [mood, setMood] = useState<Mood>('encouraging');
  /** «listen» asked to see the demo again */
  const [replay, setReplay] = useState(false);
  /** the card of the week being read aloud */
  const [lit, setLit] = useState<number | null>(null);
  const [input, setInput] = useState('');
  const [attempt, setAttempt] = useState<1 | 2>(1);
  const [revealed, setRevealed] = useState(false);
  /** bumped after a wrong answer, so a manipulative starts over */
  const [tries, setTries] = useState(0);
  const item = items[index]!;
  const { problem } = item;
  const hasDemo = MANIPULATIVE_MODES.includes(problem.answerMode) || TAP_MODES.includes(problem.answerMode);
  const demoTimes = seenDemos.filter((m) => m === problem.answerMode).length;
  const demoing = hasDemo && (demoTimes === 0 || replay);
  const tapDemo = demoing && TAP_MODES.includes(problem.answerMode);

  const speech = useRef(0);
  const leaving = useRef(false);
  const shownAt = useRef(Date.now());
  const listened = useRef(false);
  /** the question is still being read aloud */
  const speaking = useRef(false);
  const quickWrongs = useRef(0);
  const lastMoveAt = useRef(Date.now());

  /** Plays the parts in order; any newer speech or answer cuts it short. */
  const say = useCallback(
    async (parts: Spoken[]) => {
      const mine = ++speech.current;
      speaking.current = true;
      for (const part of parts) {
        if (speech.current !== mine) return setLit(null);
        if ('light' in part) {
          setLit(part.light);
          continue;
        }
        await audio.play('number' in part ? numberRequest(part.number, part.gender) : 'clip' in part ? { kind: 'problem', key: part.clip } : { kind: 'instruction', key: part.instruction });
      }
      if (speech.current === mine) speaking.current = false;
      else setLit(null);
    },
    [audio],
  );

  // PRD §7: in grades 1-2 every problem is read aloud by itself
  useEffect(() => {
    if (demoing) return;
    shownAt.current = Date.now();
    lastMoveAt.current = Date.now();
    listened.current = false;
    void say(spokenFor(item.problem, false));
    return () => {
      speech.current++;
      audio.stop();
    };
  }, [audio, item, say, demoing]);

  // each showing is remembered, so «listen» can bring it back only the first few times
  const demoDone = () => {
    const seen = [...seenDemos, problem.answerMode];
    setSeenDemos(seen);
    setReplay(false);
    void updateSettings({ seenDemos: seen });
  };

  // the tap demo: nothing to show but the tiles themselves, so they light up while the clip plays
  useEffect(() => {
    if (!tapDemo) return;
    let cancelled = false;
    void (async () => {
      await audio.play({ kind: 'instruction', key: 'tap-demo' });
      await wait(TAP_DEMO_MS);
      if (!cancelled) demoDone();
    })();
    return () => {
      cancelled = true;
    };
    // once per answer mode
  }, [tapDemo]);

  const next = () => {
    leaving.current = false;
    if (index + 1 >= items.length) return onComplete();
    setIndex(index + 1);
    setInput('');
    setAttempt(1);
    setRevealed(false);
    setTries(0);
    setTwin(false);
    setMood('encouraging');
  };

  /** «Δεν ξέρω ακόμα» (PRD §6): the worked example, counted as help, then a twin problem. */
  const notYet = async () => {
    if (leaving.current) return;
    leaving.current = true;
    const mine = ++speech.current;
    audio.stop();
    if (!revealed) {
      onAnswer({
        id: [round.seed, index, tries, 'help'].join('-'),
        childId: '',
        ts: Date.now(),
        exerciseId: problem.generatorId,
        itemId: problem.key,
        target: labelOf(problem, rightInput(problem)),
        given: '',
        correct: false,
        askedHelp: true,
        attempt,
        level: item.level,
        ...(twin ? { twin: true as const } : {}),
        soundsRight: false,
        usedListen: listened.current,
        latencyMs: Date.now() - shownAt.current,
        position: index,
      });
    }
    setInput('');
    setExample(true);
    setRevealed(true);
    await audio.play({ kind: 'instruction', key: 'worked-example' });
    for (const part of problem.say) {
      if (speech.current !== mine) return;
      await audio.play('number' in part ? numberRequest(part.number, part.gender) : 'clip' in part ? { kind: 'problem', key: part.clip } : { kind: 'instruction', key: part.instruction });
    }
    // the answer said aloud where it is a number the child writes
    if (problem.answerMode === 'keypad' && speech.current === mine) {
      await audio.play({ kind: 'instruction', key: 'answer-is' });
      await audio.play(numberRequest(Number(problem.answer.n)));
    }
    await wait(EXAMPLE_MS);
    if (speech.current !== mine) return;
    await audio.play({ kind: 'instruction', key: 'twin-problem' });
    const similar = item.generator.produce({ rng: mulberry32(newSeed()), level: item.level }, new Set([problem.key]));
    setItems((all) => all.map((it, i) => (i === index ? { ...it, problem: similar } : it)));
    setExample(false);
    setRevealed(false);
    setAttempt(1);
    setTwin(true);
    setMood('encouraging');
    setTries((n) => n + 1);
    leaving.current = false;
  };

  /** PRD §6: a breath, then the question again; nothing about time is shown. */
  const calmDown = async () => {
    quickWrongs.current = 0;
    leaving.current = true;
    setCalm(true);
    await audio.play({ kind: 'instruction', key: 'calm' });
    await wait(CALM_MS);
    setCalm(false);
    leaving.current = false;
    lastMoveAt.current = Date.now();
    void say(spokenFor(problem, false));
  };

  const submit = async (answer: string) => {
    // while the tiles light up to show how to answer, a tap is not yet an answer
    if (answer === '' || leaving.current || tapDemo) return;
    const early = speaking.current;
    speech.current++;
    speaking.current = false;
    const verdict = item.generator.grade(problem, answer);
    const quick = !verdict.ok && Date.now() - lastMoveAt.current < QUICK_MS;
    const hasty = !verdict.ok && (early || (quick && quickWrongs.current + 1 >= QUICK_IN_A_ROW));

    if (!revealed) {
      onAnswer({
        // tries tells apart the twin's answers from those of the question it replaced
        id: [round.seed, index, tries, attempt].join('-'),
        childId: '',
        ts: Date.now(),
        exerciseId: problem.generatorId,
        itemId: problem.key,
        target: labelOf(problem, rightInput(problem)),
        given: labelOf(problem, answer),
        correct: verdict.ok,
        ...(!verdict.ok && verdict.code ? { code: verdict.code } : {}),
        attempt,
        level: item.level,
        ...(twin ? { twin: true as const } : {}),
        ...(hasty ? { hasty: true as const } : {}),
        soundsRight: false,
        usedListen: listened.current,
        latencyMs: Date.now() - shownAt.current,
        position: index,
      });
    }

    setMood(verdict.ok ? 'happy' : 'thinking');
    if (verdict.ok) {
      quickWrongs.current = 0;
      setInput(answer);
      leaving.current = true;
      await audio.play({ kind: 'praise', key: attempt === 2 || revealed ? 'kept-trying' : item.praiseKey });
      next();
      return;
    }
    setInput('');
    setTries((n) => n + 1);
    quickWrongs.current = quick ? quickWrongs.current + 1 : 0;
    lastMoveAt.current = Date.now();
    if (!revealed && attempt === 1) setAttempt(2);
    else if (!revealed) setRevealed(true);
    if (hasty) {
      void calmDown();
    } else if (revealed) {
      void audio.play({ kind: 'hint', key: 'hmm' });
    } else if (attempt === 1) {
      void audio.play({ kind: 'hint', key: verdict.hintId ?? 'hmm' });
    } else {
      void audio.play({ kind: 'hint', key: 'together' });
    }
  };

  useRobotHook({ answer: rightInput(problem), mode: problem.answerMode, submit: (a) => void submit(a) });

  const showingAnswer = revealed && input === '';
  const shown = showingAnswer ? labelOf(problem, rightInput(problem)) : labelOf(problem, input);
  const slot = <span className={`slot ${showingAnswer ? 'slot--shown' : ''}`}>{shown}</span>;
  const { scene, answerMode } = problem;
  const manipulativeKey = [index, tries, demoing].join('-');
  const manipulativeProps = { revealed, demo: demoing, onDemoDone: demoDone, onSubmit: (a: string) => void submit(a) };

  return (
    <div className="keypad-round">
      <div className="keypad-top">
        <IconButton
          label={t('exercise.listen')}
          onClick={() => {
            listened.current = true;
            if (demoing || leaving.current) return;
            // while the way to answer is still new, «listen» shows it again
            // the week has its own help: «listen» reads it card by card instead
            if (hasDemo && demoTimes < DEMO_TIMES && attempt === 1 && !revealed && scene.kind !== 'week' && scene.kind !== 'month') {
              speech.current++;
              audio.stop();
              setReplay(true);
            } else void say(spokenFor(problem, true));
          }}
        >
          <SpeakerIcon />
        </IconButton>
        <RoundProgress round={roundIndex} question={index} questions={items.length} />
        <span className={`question-mascot question-mascot--${mood}`} aria-hidden>
          <Mascot mood={mood} size={96} />
        </span>
        {!demoing && !example ? (
          <IconButton label={t('exercise.notYet')} variant="soft" onClick={() => void notYet()}>
            <NotYetIcon />
          </IconButton>
        ) : (
          <span className="icon-button-space" aria-hidden />
        )}
      </div>
      <div className={`keypad-body ${tapDemo ? 'tap-demo' : ''}`}>
        {answerMode !== 'group' && (
          <div className="keypad-question">
            <Scene key={problem.key} scene={scene} slot={slot} answerOnLine={answerMode === 'numberLine'} readable={scene.kind === 'story' && isTextAllowed(scene.text, readingContext(settings.upToPosition))} lit={lit} />
          </div>
        )}
        {answerMode === 'keypad' && (
          <NumPad
            onDigit={(d) => {
              if (!leaving.current) setInput((v) => (v.length < MAX_DIGITS ? v + d : v));
            }}
            onDelete={() => {
              if (!leaving.current) setInput((v) => v.slice(0, -1));
            }}
            onOk={() => void submit(input)}
          />
        )}
        {answerMode === 'choice' && problem.choices && <ChoiceAnswer choices={problem.choices} correct={rightInput(problem)} revealed={revealed} onSubmit={(a) => void submit(a)} />}
        {answerMode === 'group' && scene.kind === 'quantity' && problem.choices && <GroupAnswer scene={scene} choices={problem.choices} correct={rightInput(problem)} revealed={revealed} onSubmit={(a) => void submit(a)} />}
        {answerMode === 'tenFrame' && scene.kind === 'put' && (
          <ManipulativeAnswer key={manipulativeKey} manipulative={tenFrame} config={{ frames: scene.frames, target: scene.n }} {...manipulativeProps} />
        )}
        {answerMode === 'numberLine' && (scene.kind === 'line' || scene.kind === 'jar') && (
          <ManipulativeAnswer
            key={manipulativeKey}
            manipulative={numberLine}
            config={scene.kind === 'line' ? { max: scene.max, labels: scene.labels, mark: scene.mark, target: scene.target } : { max: scene.max, labels: 'all', mark: null, target: scene.n }}
            {...manipulativeProps}
          />
        )}
        {answerMode === 'pictures' && problem.choices && <PicturesAnswer scene={scene} choices={problem.choices} correct={rightInput(problem)} revealed={revealed} onSubmit={(a) => void submit(a)} />}
        {answerMode === 'route' && scene.kind === 'route' && (
          <ManipulativeAnswer key={manipulativeKey} manipulative={route} config={{ cols: scene.cols, rows: scene.rows, start: scene.start, target: scene.target, obstacles: scene.obstacles }} {...manipulativeProps} />
        )}
        {answerMode === 'mirror' && scene.kind === 'mirror' && (
          <ManipulativeAnswer key={manipulativeKey} manipulative={mirror} config={{ half: scene.half, rows: scene.rows, filled: scene.filled }} {...manipulativeProps} />
        )}
        {answerMode === 'heavier' && scene.kind === 'heavier' && <HeavierAnswer scene={scene} correct={rightInput(problem)} revealed={revealed} onSubmit={(a) => void submit(a)} />}
        {answerMode === 'week' && (scene.kind === 'week' || scene.kind === 'month') && (
          <WeekAnswer scene={scene} lit={lit} correct={rightInput(problem)} revealed={revealed} readable={(text) => isTextAllowed(text, readingContext(settings.upToPosition))} onSubmit={(a) => void submit(a)} />
        )}
        {answerMode === 'rods' && scene.kind === 'build' && (
          <ManipulativeAnswer key={manipulativeKey} manipulative={rods} config={{ mode: 'build', target: scene.n, tens: 0, units: 0 }} {...manipulativeProps} />
        )}
        {answerMode === 'regroup' && scene.kind === 'regroup' && (
          <ManipulativeAnswer key={manipulativeKey} manipulative={rods} config={{ mode: 'regroup', target: scene.tens * 10 + scene.units, tens: scene.tens, units: scene.units }} {...manipulativeProps} />
        )}
        {answerMode === 'balance' && scene.kind === 'balance' && <ManipulativeAnswer key={manipulativeKey} manipulative={balance} config={{ a: scene.a, total: scene.total }} {...manipulativeProps} />}
      </div>
      {calm && (
        <div className="calm" role="status" aria-label={t('exercise.calm')}>
          <span className="calm-breath" aria-hidden />
          <Mascot mood="encouraging" size={180} />
        </div>
      )}
    </div>
  );
}
