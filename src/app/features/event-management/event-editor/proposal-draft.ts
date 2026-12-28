import { deleteFile, putFile, takeFile } from '../../../core/utils/file-store';
import { sessionDraft } from '../../../core/utils/session-draft';
import { EditorDraft } from './event-editor-form.store';

/** A proposed night filled in signed out, kept while its author signs in with Google (D19): the form
 * in sessionStorage (sessionDraft), the flyer in IndexedDB (a File isn't JSON). Back in the editor
 * it's sent at once; opened later, only filled in. */
export interface ProposalDraft {
  form: EditorDraft;
  flyer: File | null;
}

const FLYER_KEY = 'proposal-draft-flyer';
const form = sessionDraft<EditorDraft>('ballastasera.proposal-draft', 30 * 60 * 1000);

/** Kept, the flyer written before it resolves: the redirect to Google may only start then, or it
 * could cut the write short. */
export async function keepProposalDraft(draft: ProposalDraft): Promise<void> {
  form.keep(draft.form);
  if (draft.flyer) await putFile(FLYER_KEY, draft.flyer);
  else await deleteFile(FLYER_KEY);
}

/** Signing in given up (the dialog closed): nothing to give back later. */
export function dropProposalDraft(): void {
  form.drop();
  void deleteFile(FLYER_KEY);
}

/** The draft kept, read once: whatever happens next, it isn't given twice. */
export async function takeProposalDraft(): Promise<ProposalDraft | null> {
  const kept = form.take();
  const flyer = await takeFile(FLYER_KEY);
  return kept?.value ? { form: kept, flyer } : null;
}
