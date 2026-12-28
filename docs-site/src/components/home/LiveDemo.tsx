'use client';

import { Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { answers, askedPath, phoneShows } from '@/lib/answers';
import type { Answer } from '@/lib/answers';
import { product } from '@/lib/shared';
import { useCalm, useSeen } from './use-motion';

/** Colours of a status on the dark panel, as in the app: it worked, the call is wrong, the backend failed. */
const statusColour = (status: number) => (status < 400 ? 'text-[#62dfb5]' : status < 500 ? 'text-[#ffc07b]' : 'text-[#ff91a3]');
const dropColour = (status: number) => (status < 400 ? '#62dfb5' : status < 500 ? '#ffc07b' : '#ff91a3');

const pretty = (body: string) => JSON.stringify(JSON.parse(body), null, 2);

/** One call: it goes to the backend, may wait there, comes back, and the phone shows what it got. */
type Phase = 'going' | 'waiting' | 'coming' | 'shown';
const TRAVEL_MS = 620;
const LOOK_MS = 2600;

function Phone({ answer, phase, onRetry }: Readonly<{ answer: Answer; phase: Phase; onRetry: () => void }>) {
  const view = phoneShows(answer);
  return (
    <div className="mx-auto w-full max-w-[17rem] rounded-[2.4rem] bg-[#05051f] p-2.5 shadow-[0_30px_60px_-20px_rgb(0_0_0/0.6)]">
      <div className="flex h-[27rem] flex-col overflow-hidden rounded-[1.9rem] bg-white text-[#15171d]">
        <div className="flex items-center justify-between px-6 pt-3 text-xs font-semibold" aria-hidden>
          <span>9:41</span>
          <span className="h-5 w-20 rounded-full bg-[#05051f]" />
          <span>5G</span>
        </div>
        <p className="border-b border-[#e6e8ef] px-5 pt-4 pb-3 text-sm font-semibold">Product</p>
        <div aria-live="polite" className="relative flex-1">
          {phase !== 'shown' ? (
            <div className="space-y-3 p-5">
              <p className="sr-only">Loading</p>
              <div className="shimmer h-36 rounded-xl" />
              <div className="shimmer h-5 w-3/4 rounded" />
              <div className="shimmer h-4 rounded" />
              <div className="shimmer h-4 w-1/2 rounded" />
            </div>
          ) : view.kind === 'product' ? (
            <div key={answer.id} className="arrive flex h-full flex-col p-5">
              <div className="grid h-36 place-items-center rounded-xl bg-[#eeedff]">
                <svg viewBox="0 0 120 60" className="w-52" aria-hidden>
                  <rect x="8" y="22" width="52" height="16" rx="5" fill="#15162f" />
                  <rect x="60" y="25" width="10" height="10" fill="#b2adff" />
                  <rect x="70" y="28.5" width="16" height="3" fill="#15162f" />
                  <path d="M86 24h22q5 6 0 12H86z" fill="#5951df" />
                </svg>
              </div>
              <p className="mt-4 text-lg leading-tight font-semibold">{view.title}</p>
              <p className="mt-1 text-sm text-[#5a6072]">{view.text}</p>
              <p className="mt-2 font-semibold">${view.price}</p>
              <p className="mt-auto rounded-xl bg-[#5951df] py-2.5 text-center text-sm font-medium text-white">Add to cart</p>
            </div>
          ) : (
            <div key={answer.id} className="arrive flex h-full flex-col items-center justify-center p-6 text-center">
              <span aria-hidden className={`grid size-14 place-items-center rounded-full text-2xl font-semibold ${answer.status < 500 ? 'bg-[#fff1df] text-[#9a5200]' : 'bg-[#ffe6ea] text-[#b3203d]'}`}>!</span>
              <p className="mt-4 text-lg leading-tight font-semibold">{view.title}</p>
              <p className="mt-1.5 text-sm text-[#5a6072]">{view.text}</p>
              <button type="button" onClick={onRetry} className="mt-5 rounded-xl border border-[#5951df] px-5 py-2 text-sm font-medium text-[#4840c5] hover:bg-[#eeedff]">
                Try again
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** What travels between the two: the call to the right, the answer to the left. */
function Wire({ answer, phase }: Readonly<{ answer: Answer; phase: Phase }>) {
  return (
    <div className="relative mx-auto h-16 w-1 lg:h-auto lg:w-full lg:self-center" aria-hidden>
      <div className="absolute inset-0 m-auto rounded-full bg-[#2a2b6e] max-lg:w-1 lg:h-1" />
      {(phase === 'going' || phase === 'coming') && (
        <span
          key={phase}
          className={`absolute top-0 left-0 size-full ${phase === 'going' ? 'travel-there' : 'travel-back'}`}
          style={{ '--drop': phase === 'going' ? '#a3b5ff' : dropColour(answer.status) } as React.CSSProperties}
        >
          <span className="drop" />
        </span>
      )}
    </div>
  );
}

/** The reader is the backend: choose the answer of one route, and see what an app does with it. A slow answer is really slow. */
export function LiveDemo() {
  const [chosen, setChosen] = useState<Answer>(answers[0]);
  const [phase, setPhase] = useState<Phase>('shown');
  const [run, setRun] = useState(0);
  const [playing, setPlaying] = useState<boolean>();
  const calm = useCalm();
  const box = useRef<HTMLDivElement>(null);
  const seen = useSeen(box);

  // It plays by itself once, when it comes into view, and stops for good when the reader chooses.
  const auto = seen && !calm && playing !== false;

  const send = (answer: Answer) => {
    setChosen(answer);
    setPhase(calm ? (answer.waitMs > 0 ? 'waiting' : 'shown') : 'going');
    setRun((count) => count + 1);
  };

  useEffect(() => {
    if (phase === 'shown') return undefined;
    const next: Record<Exclude<Phase, 'shown'>, [Phase, number]> = {
      going: chosen.waitMs > 0 ? ['waiting', TRAVEL_MS] : ['coming', TRAVEL_MS],
      waiting: [calm ? 'shown' : 'coming', chosen.waitMs],
      coming: ['shown', TRAVEL_MS],
    };
    const [then, after] = next[phase];
    const timer = setTimeout(() => { setPhase(then); }, after);
    return () => { clearTimeout(timer); };
  }, [phase, run, chosen, calm]);

  useEffect(() => {
    if (!auto || phase !== 'shown') return undefined;
    const timer = setTimeout(() => {
      const next = answers[answers.indexOf(chosen) + 1];
      // One round is enough: it ends where it began.
      if (next === undefined) setPlaying(false);
      send(next ?? answers[0]);
    }, LOOK_MS);
    return () => { clearTimeout(timer); };
  });

  const choose = (answer: Answer) => {
    setPlaying(false);
    send(answer);
  };

  return (
    <div ref={box} className="rounded-3xl bg-[#0b0c3f] p-5 text-[#f7f8fb] sm:p-8 lg:p-10">
      <div className="grid gap-6 lg:grid-cols-[19rem_1fr_minmax(0,28rem)] lg:gap-0">
        <div>
          <h3 className="mb-5 text-center font-semibold">Your app</h3>
          <Phone answer={chosen} phase={phase} onRetry={() => { choose(chosen); }} />
        </div>
        <Wire answer={chosen} phase={phase} />
        <div className="min-w-0">
          <div className="mb-5 flex items-center justify-between gap-4">
            <h3 className="font-semibold">{product}</h3>
            {!calm && (
              <button
                type="button"
                onClick={() => { setPlaying(!auto); if (!auto) send(answers[0]); }}
                className="inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium text-[#d5d8ea] hover:bg-[#1c1d5c]"
              >
                {auto ? <Pause aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />}
                {auto ? 'Stop' : 'Play all'}
              </button>
            )}
          </div>
          <div className="rounded-2xl border border-[#2a2b6e] bg-[#111250]">
            <p className="border-b border-[#2a2b6e] px-5 py-3.5 font-mono text-sm text-[#a3b5ff]">GET {askedPath}</p>
            <fieldset className="p-5">
              <legend className="float-left mb-3 text-[15px] text-[#d5d8ea]">Choose the answer</legend>
              <div className="clear-both flex flex-wrap gap-2">
                {answers.map((answer) => (
                  <label
                    key={answer.id}
                    className="relative flex cursor-pointer items-baseline gap-2 rounded-lg border border-[#33347d] px-3 py-1.5 text-[15px] transition-colors duration-200 hover:bg-[#1c1d5c] has-checked:border-[#8b85f5] has-checked:bg-[#5951df] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-white"
                  >
                    <input type="radio" name="answer" value={answer.id} checked={answer.id === chosen.id} onChange={() => { choose(answer); }} className="peer sr-only" />
                    <span className={`font-mono text-sm font-semibold peer-checked:text-white ${statusColour(answer.status)}`}>{answer.status}</span>
                    {answer.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="min-h-[15.5rem] border-t border-[#2a2b6e] p-5 font-mono text-sm leading-relaxed">
              {phase === 'going' || phase === 'waiting' ? (
                <p className="text-[#b7bdcd]">{phase === 'waiting' ? `Waiting for ${String(chosen.waitMs / 1000)} seconds…` : 'A call arrives…'}</p>
              ) : (
                <div key={`${chosen.id}-${String(run)}`} className="arrive">
                  <p>
                    <span className={`font-semibold ${statusColour(chosen.status)}`}>{chosen.status}</span>
                    <span className="text-[#b7bdcd]"> {chosen.type}</span>
                  </p>
                  <pre className="mt-3 whitespace-pre-wrap [overflow-wrap:anywhere]">{pretty(chosen.body)}</pre>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
