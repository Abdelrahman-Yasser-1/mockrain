import { useId, type Ref } from 'react';

import { CopyButton } from '../ui/CopyButton';
import './address-line.css';

export type AddressLineProps = Readonly<{
  /** The name of the whole line. */
  label: string;
  method: string;
  methodLabel: string;
  /** The methods to pick from. Without them the method is only shown. */
  methods?: readonly string[] | undefined;
  onMethod?: ((method: string) => void) | undefined;
  /** The full address, with every value filled in. */
  address: string;
  addressLabel: string;
  addressRef?: Ref<HTMLDivElement> | undefined;
  copyLabel: string;
  sendLabel: string;
  /** Without it the line has no Send. */
  onSend?: (() => void) | undefined;
  /** The keys that send, as `aria-keyshortcuts` writes them. */
  sendKeys?: string | undefined;
  /** Why nothing can be sent now. */
  blocked?: string | undefined;
  /** What is wrong with the request. It can be sent all the same. */
  notice?: string | undefined;
}>;

/**
 * The method, the address and Send (T17.W3b). The address wraps instead of being cut, and scrolls after some lines, so
 * it can always be read. It takes the focus, so that a screen reader and the keyboard reach all of it.
 */
export function AddressLine({ label, method, methodLabel, methods, onMethod, address, addressLabel, addressRef, copyLabel, sendLabel, onSend, sendKeys, blocked, notice }: AddressLineProps) {
  const id = useId();
  const note = blocked ?? notice;
  const tone = method.toLowerCase();
  return (
    <div className="md-address" role="group" aria-label={label}>
      <div className="md-address-field">
        {methods === undefined || onMethod === undefined ? (
          <span className="md-address-method" data-method={tone}>{method}</span>
        ) : (
          <select className="md-address-method" data-method={tone} aria-label={methodLabel} value={method} onChange={(event) => { onMethod(event.target.value); }}>
            {methods.map((name) => <option key={name}>{name}</option>)}
          </select>
        )}
        <div ref={addressRef} className="md-address-text" role="textbox" aria-readonly="true" aria-multiline="true" aria-label={addressLabel} tabIndex={0}>{address}</div>
        <CopyButton text={address} name={copyLabel} />
      </div>
      {onSend === undefined ? null : (
        <button type="button" className="primary md-address-send" disabled={blocked !== undefined} aria-keyshortcuts={sendKeys} aria-describedby={note === undefined ? undefined : id} onClick={onSend}>
          {sendLabel}
        </button>
      )}
      <p id={id} role="status" className="md-address-note" data-empty={note === undefined}>{note}</p>
    </div>
  );
}
