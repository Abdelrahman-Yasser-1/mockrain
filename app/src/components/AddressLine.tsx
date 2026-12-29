import { useId, type ReactNode, type Ref } from 'react';

import { CopyButton } from '../ui/CopyButton';
import './address-line.css';

export type AddressLineProps = Readonly<{
  /** The name of the whole line. */
  label: string;
  method: string;
  methodLabel: string;
  /** The methods to pick from. Without them the method is only shown. */
  methods?: readonly string[] | undefined;
  /** The same in groups, each method with what it is for. A method that is in no group stays in the list. */
  methodGroups?: readonly Readonly<{ label: string; methods: readonly Readonly<{ name: string; hint?: string | undefined }>[] }>[] | undefined;
  onMethod?: ((method: string) => void) | undefined;
  /** The full address, with every value filled in. */
  address: string;
  addressLabel: string;
  addressRef?: Ref<HTMLDivElement> | undefined;
  /** A field to type the address in, shown instead of the text. */
  field?: ReactNode;
  /** Without it the line has no Copy. */
  copyLabel?: string | undefined;
  sendLabel: string;
  /** Without it the line has no Send. */
  onSend?: (() => void) | undefined;
  /** The keys that send, as `aria-keyshortcuts` writes them. */
  sendKeys?: string | undefined;
  keyHint?: string;
  /** Why nothing can be sent now. */
  blocked?: string | undefined;
  /** What is wrong with the request. It can be sent all the same. */
  notice?: string | undefined;
  /** More buttons after Send. */
  actions?: ReactNode;
}>;

/**
 * The method, the address and Send (T17.W3b). The address wraps instead of being cut, and scrolls after some lines, so
 * it can always be read. It takes the focus, so that a screen reader and the keyboard reach all of it.
 */
export function AddressLine({ label, method, methodLabel, methods, methodGroups, onMethod, address, addressLabel, addressRef, field, copyLabel, sendLabel, onSend, sendKeys, keyHint, blocked, notice, actions }: AddressLineProps) {
  const id = useId();
  const note = blocked ?? notice;
  const tone = method.toLowerCase();
  const grouped = methodGroups?.some((group) => group.methods.some((item) => item.name === method)) ?? true;
  return (
    <div className="md-address" role="group" aria-label={label}>
      <div className="md-address-field">
        {(methods === undefined && methodGroups === undefined) || onMethod === undefined ? (
          <span className="md-address-method" data-method={tone}>{method}</span>
        ) : (
          <select className="md-address-method" data-method={tone} aria-label={methodLabel} value={method} onChange={(event) => { onMethod(event.target.value); }}>
            {grouped ? null : <option>{method}</option>}
            {methods?.map((name) => <option key={name}>{name}</option>)}
            {methodGroups?.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.methods.map(({ name, hint }) => <option key={name} title={hint}>{name}</option>)}
              </optgroup>
            ))}
          </select>
        )}
        {field ?? <div ref={addressRef} className="md-address-text" role="textbox" aria-readonly="true" aria-multiline="true" aria-label={addressLabel} tabIndex={0}>{address}</div>}
        {copyLabel === undefined ? null : <CopyButton icon text={address} name={copyLabel} />}
      </div>
      {onSend === undefined ? null : (
        <button type="button" className="primary md-address-send" disabled={blocked !== undefined} aria-keyshortcuts={sendKeys} aria-describedby={note === undefined ? undefined : id} onClick={onSend}>
          {sendLabel}{keyHint && <kbd aria-hidden="true">{keyHint}</kbd>}
        </button>
      )}
      {actions}
      <p id={id} role="status" className="md-address-note" data-empty={note === undefined}>{note}</p>
    </div>
  );
}
