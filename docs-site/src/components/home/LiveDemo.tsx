'use client';

import { Check, Copy, Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { answers, askedPath, phoneShows, preview, type Answer } from '@/lib/answers';
import { product } from '@/lib/shared';
import { BrandIcon } from '../BrandIcon';
import { useCalm, useSeen } from './use-motion';

function Shop({
  answer,
  waiting,
  retry,
  stop,
}: Readonly<{ answer: Answer; waiting: boolean; retry: () => void; stop: () => void }>) {
  const view = phoneShows(answer);
  const [added, setAdded] = useState(false);
  return (
    <section className="shop" aria-live="polite">
      <h3>Your app</h3>
      {waiting ? (
        <p>Loading</p>
      ) : view.kind === 'product' ? (
        <>
          <svg viewBox="0 0 120 60" aria-hidden>
            <rect x="8" y="22" width="52" height="16" rx="5" fill="var(--ink)" />
            <rect x="60" y="25" width="10" height="10" fill="var(--accent)" />
            <rect x="70" y="28.5" width="16" height="3" fill="var(--ink)" />
            <path d="M86 24h22q5 6 0 12H86z" fill="var(--accent)" />
          </svg>
          <strong>{view.title}</strong>
          <p>{view.text}</p>
          <div className="flex items-center justify-between gap-2">
            <b>${view.price}</b>
            <button
              disabled={added}
              onClick={() => {
                stop();
                setAdded(true);
              }}
            >
              {added ? 'Added to cart' : 'Add to cart'}
            </button>
          </div>
        </>
      ) : (
        <>
          <strong>{view.title}</strong>
          <p>{view.text}</p>
          <button onClick={retry}>Try again</button>
        </>
      )}
    </section>
  );
}

function ResponseBody({ json, stop }: Readonly<{ json: string; stop: () => void }>) {
  const [message, setMessage] = useState('Copy JSON');
  async function copy() {
    stop();
    try {
      await navigator.clipboard.writeText(json);
      setMessage('Copied');
    } catch {
      setMessage('Copy failed');
    }
  }
  return (
    <div className="response">
      <div className="flex items-center justify-between">
        <h3>Response body</h3>
        <button disabled={!json} onClick={copy} aria-live="polite">
          <Copy size={15} />
          {message}
        </button>
      </div>
      <pre>
        {json.split(/("[^"]*"|\d+(?:\.\d+)?)/).map((part, i, parts) => (
          <span key={i} className={parts[i + 1]?.startsWith(':') ? 'key' : part.startsWith('"') ? 'string' : undefined}>
            {part}
          </span>
        ))}
      </pre>
    </div>
  );
}

export function LiveDemo() {
  const [chosen, setChosen] = useState<Answer>(answers[0]);
  const [waiting, setWaiting] = useState(false);
  const [run, setRun] = useState(0);
  const [playing, setPlaying] = useState(true);
  const calm = useCalm();
  const box = useRef<HTMLDivElement>(null);
  const seen = useSeen(box);
  const stop = () => setPlaying(false);
  const auto = playing && seen && !calm;
  const { call, json } = preview(chosen, waiting);

  function send(answer: Answer, play = false) {
    setPlaying(play);
    setChosen(answer);
    setWaiting(answer.waitMs > 0);
    setRun((count) => count + 1);
  }

  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setWaiting(false), chosen.waitMs);
    return () => clearTimeout(timer);
  }, [waiting, chosen, run]);

  useEffect(() => {
    if (!auto || waiting) return;
    const timer = setTimeout(() => {
      const next = answers[answers.indexOf(chosen) + 1];
      send(next ?? answers[0], next !== undefined);
    }, 3600);
    return () => clearTimeout(timer);
  }, [auto, chosen, waiting, run]);

  return (
    <div ref={box} className="window" role="group" aria-label="Try it: you are the backend">
      <div className="window-bar">
        <BrandIcon />
        <b>{product}</b>
        <span>Shop</span>
        <span className="running">Running</span>
        <code className="ml-auto max-sm:hidden">localhost:4010</code>
        {!calm && (
          <button className="max-sm:ml-auto" onClick={() => (auto ? setPlaying(false) : send(answers[0], true))}>
            {auto ? <Pause size={15} /> : <Play size={15} />}
            {auto ? 'Stop' : 'Play all'}
          </button>
        )}
      </div>
      <div className="workspace">
        <div>
          <p className="route">
            <b>GET</b> {askedPath}
          </p>
          <fieldset>
            <legend>Choose the answer</legend>
            {answers.map((answer) => (
              <label key={answer.id} data-status={answer.status}>
                <input
                  type="radio"
                  className="sr-only"
                  name="answer"
                  value={answer.id}
                  onClick={stop}
                  checked={answer === chosen}
                  onChange={() => send(answer)}
                />
                <b>{answer.status}</b>
                {answer.label}
                {answer === chosen && <Check className="ml-auto" size={16} />}
              </label>
            ))}
          </fieldset>
        </div>
        <ResponseBody key={run} json={json} stop={stop} />
        <Shop answer={chosen} waiting={waiting} retry={() => send(chosen)} stop={stop} />
      </div>
      <div className="call" role="status">
        <strong>Latest call</strong>
        <code data-status={waiting ? undefined : chosen.status}>{call}</code>
        {!waiting && <code>{chosen.type}</code>}
      </div>
    </div>
  );
}
