import { WindowMenu } from '../WindowMenu';

export type Account = Readonly<{
  name: string;
  email: string;
  onProfile: () => void;
  /** Missing where the session cannot be ended from here. */
  onSignOut?: () => void;
}>;

/** The first letters of the first and the last word of a name, or of the email when there is no name. */
const initials = ({ name, email }: Account): string => {
  const words = (name.trim() || email).split(/\s+/);
  return [words[0], words.length > 1 ? words.at(-1) : undefined].map((word) => String.fromCodePoint(word?.codePointAt(0) ?? 32).trim()).join('').toLocaleUpperCase();
};

/** The person signed in to the web dashboard. */
export function AccountMenu({ account }: Readonly<{ account: Account }>) {
  const { name, email, onProfile, onSignOut } = account;
  return (
    <WindowMenu
      label={name || email}
      buttonLabel={`Account: ${email}`}
      className="yard-account"
      title={email}
      items={[
        { id: 'profile', label: 'Profile', onSelect: onProfile },
        ...(onSignOut === undefined ? [] : [{ id: 'sign-out', label: 'Sign out', onSelect: onSignOut }]),
      ]}
    >
      {initials(account)}
    </WindowMenu>
  );
}
