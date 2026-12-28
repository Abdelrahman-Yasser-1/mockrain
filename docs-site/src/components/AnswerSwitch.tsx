'use client';

import { useEffect, useState } from 'react';

import { answers, askedPath } from '@/lib/answers';
import type { Answer } from '@/lib/answers';

/** Colours of a status on the dark panel, as in the app: it worked, the call is wrong, the backend failed. */
const statusColour = (status: number) => (status < 400 ? 'text-[#62dfb5]' : status < 500 ? 'text-[#ffc07b]' : 'text-[#ff91a3]');

const pretty = (body: string) => JSON.stringify(JSON.parse(body), null, 2);

function Received({ answer }: Readonly<{ answer: Answer }>) {
  return (
    <>
      <p>
        <span className={`font-semibold ${statusColour(answer.status)}`}>{answer.status}</span>
        <span className="text-[#b7bdcd]"> {answer.type}</span>
      </p>
      <pre className="mt-4 whitespace-pre-wrap [overflow-wrap:anywhere]">{pretty(answer.body)}</pre>
    </>
  );
}

/** The reader is the backend: choose the answer of one route, and see what the app gets. A slow answer is really slow. */
export function AnswerSwitch() {
  const [chosen, setChosen] = useState<Answer>(answers[0]);
  const [arrived, setArrived] = useState<Answer>(answers[0]);

  useEffect(() => {
    const timer = setTimeout(() => { setArrived(chosen); }, chosen.waitMs);
    return () => { clearTimeout(timer); };
  }, [chosen]);

  return (
    <div className="grid overflow-hidden rounded-2xl bg-[#0b0c3f] text-[#f7f8fb] md:grid-cols-[17rem_1fr]">
      <fieldset className="border-[#2a2b6e] p-5 max-md:border-b sm:p-7 md:border-r">
        <legend className="float-left mb-4 font-semibold">You choose the answer</legend>
        <div className="clear-both flex flex-wrap gap-2 md:flex-col">
          {answers.map((answer) => (
            <label
              key={answer.id}
              className="relative flex cursor-pointer items-baseline gap-3 rounded-lg px-3 py-2 transition-colors hover:bg-[#1c1d5c] has-checked:bg-[#5951df] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-white"
            >
              <input
                type="radio"
                name="answer"
                value={answer.id}
                checked={answer.id === chosen.id}
                onChange={() => { setChosen(answer); }}
                className="peer sr-only"
              />
              <span className={`font-mono text-sm font-semibold peer-checked:text-white ${statusColour(answer.status)}`}>{answer.status}</span>
              {answer.label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="min-w-0 p-5 sm:p-7">
        <p className="font-semibold">Your app gets it</p>
        <div className="mt-4 min-h-[17.5rem] font-mono text-sm leading-relaxed">
          <p className="mb-4 text-[#a3b5ff]">GET {askedPath}</p>
          <div aria-live="polite">
            {chosen.id === arrived.id ? (
              <Received answer={arrived} />
            ) : (
              <p className="animate-pulse text-[#b7bdcd] motion-reduce:animate-none">
                {chosen.waitMs > 0 ? `Waiting for ${String(chosen.waitMs / 1000)} seconds…` : 'Waiting…'}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
