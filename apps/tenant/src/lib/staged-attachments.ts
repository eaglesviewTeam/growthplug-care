import type { StagedAttachments } from '../interfaces/attachments.interface';
import { services } from './api';

/** Saves what was staged against a record that has just been created. Returns how many items could not be saved. */
export async function commitStagedAttachments(target: { entityType: string; entityId: string }, careHomeId: string, staged: StagedAttachments): Promise<number> {
  let failed = 0;
  for (const file of staged.uploads) {
    const form = new FormData();
    form.append('title', file.name.replace(/\.[^.]+$/, '').slice(0, 150) || 'Evidence');
    form.append('linkedEntityType', target.entityType);
    form.append('linkedEntityId', target.entityId);
    form.append('careHomeId', careHomeId);
    form.append('file', file);
    await services.evidence.upload(form).catch(() => { failed += 1; });
  }
  if (staged.connected.length) await services.followUp.linkFiles(target, staged.connected.map((file) => file.id)).catch(() => { failed += staged.connected.length; });
  for (const link of staged.urls) await services.followUp.addUrl(target, link.title, link.url).catch(() => { failed += 1; });
  return failed;
}
