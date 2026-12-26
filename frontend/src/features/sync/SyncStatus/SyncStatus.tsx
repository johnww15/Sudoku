import { useOnline } from '../../../hooks/useOnline/useOnline';
import { rememberedAccount } from '../../account/rememberedAccount';
import { useAccount } from '../../account/useAccount/useAccount';
import { useSync } from '../SyncContext';

/**
 * A few words on the connection and on games still to be sent, to follow a line of text so that
 * it takes no height of its own. A guest who is online is told nothing.
 */
export function SyncStatus({ storageFull = false }: { storageFull?: boolean }) {
  // Asked so that signing in or out redraws this; offline, the remembered name is what counts.
  useAccount();
  const online = useOnline();
  const { pending } = useSync();
  const signedIn = rememberedAccount() !== null;

  const parts: string[] = [];
  if (storageFull) parts.push('Storage full');
  if (!online) parts.push('Offline');
  if (signedIn && pending > 0) parts.push(`${pending} to sync`);
  else if (signedIn && online && !storageFull) parts.push('Synced');

  return <span role="status">{parts.map((part) => ` · ${part}`).join('')}</span>;
}
