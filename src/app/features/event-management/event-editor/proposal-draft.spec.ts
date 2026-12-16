import { EditorDraft } from './event-editor-form.store';
import { dropProposalDraft, keepProposalDraft, takeProposalDraft } from './proposal-draft';

const FORM = {
  value: { title: 'Salsa al Tropical', placeMode: 'venue', venueId: 'v1' },
  venue: { id: 'v1', name: 'Tropical', address: 'Via Roma 1', type: 'CLUB' },
  addingVenue: false,
} as unknown as EditorDraft;

describe('proposal draft', () => {
  afterEach(() => {
    vi.useRealTimers();
    sessionStorage.clear();
  });

  it('gives the night back once, after the sign-in', async () => {
    await keepProposalDraft({ form: FORM, flyer: null });
    expect(await takeProposalDraft()).toEqual({ form: FORM, flyer: null });
    expect(await takeProposalDraft()).toBeNull();
  });

  it('forgets it when the sign-in is given up', async () => {
    await keepProposalDraft({ form: FORM, flyer: null });
    dropProposalDraft();
    expect(await takeProposalDraft()).toBeNull();
  });

  it('drops one left too long ago', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    await keepProposalDraft({ form: FORM, flyer: null });
    vi.setSystemTime(Date.now() + 31 * 60 * 1000);
    expect(await takeProposalDraft()).toBeNull();
  });
});
