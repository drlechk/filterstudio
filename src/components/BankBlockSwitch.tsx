import { Power } from 'lucide-react';
import { usePreferences } from '../lib/preferences';
import type { Project } from '../lib/types';

export function BankBlockSwitch({ project, commit, path, index, compact }: {
  project: Project;
  commit: (next: Project) => void;
  path: number;
  index: number;
  compact?: boolean;
}) {
  const { t } = usePreferences();
  const bank = project.bank!;
  const block = bank.branches[path].blocks[index];
  const name = t(`Zweig ${path + 1} · Block ${index + 1}`, `Branch ${path + 1} · Block ${index + 1}`);
  const state = block.bypassed ? t('Aus', 'Off') : t('An', 'On');
  const action = block.bypassed ? t('Einschalten', 'Enable') : t('Ausschalten', 'Bypass');
  function toggle() {
    const branches = bank.branches.slice();
    const blocks = branches[path].blocks.slice();
    blocks[index] = { ...block, bypassed: block.bypassed ? undefined : true };
    branches[path] = { ...branches[path], blocks };
    commit({ ...project, bank: { ...bank, branches } });
  }
  return <button type="button" className="filter-power" role="switch" aria-checked={!block.bypassed}
    aria-label={name + ' · ' + block.name} title={name + ' · ' + block.name + ' · ' + action} onClick={toggle}>
    <Power size={14} />
    {compact ? state : `${path + 1}.${index + 1} · ${block.name} · ${state}`}
  </button>;
}
