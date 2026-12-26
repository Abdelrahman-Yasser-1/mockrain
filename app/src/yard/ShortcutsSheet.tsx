import type { Command } from '../commands/registry';
import { Modal } from '../ui/Modal';
import { ShortcutList } from './ShortcutList';

/** The keys over any place (⌘/). Help has the same list. */
export function ShortcutsSheet({ commands, onClose }: Readonly<{ commands: readonly Command[]; onClose: () => void }>) {
  return (
    <Modal title={commands.find((command) => command.id === 'app:shortcuts')?.title ?? ''} onClose={onClose} wide>
      <ShortcutList commands={commands} />
    </Modal>
  );
}
