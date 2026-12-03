import { rememberPendingNight, takePendingNight } from './pending-night';

describe('pending night', () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.useRealTimers();
  });

  it('gives back the night remembered, once', () => {
    rememberPendingNight({ kind: 'going', eventId: 'e1', title: 'Vibra Latina' });
    expect(takePendingNight()).toEqual({ kind: 'going', eventId: 'e1', title: 'Vibra Latina' });
    expect(takePendingNight()).toBeNull();
  });

  it('drops it once it is too old to be what the visitor signed in for', () => {
    vi.useFakeTimers();
    rememberPendingNight({ kind: 'like', eventId: 'e1', title: 'Vibra Latina' });
    vi.advanceTimersByTime(16 * 60 * 1000);
    expect(takePendingNight()).toBeNull();
  });

  it('ignores anything that is not one', () => {
    sessionStorage.setItem('ballastasera.pending-night', '{"kind":"delete","eventId":"e1","at":0}');
    expect(takePendingNight()).toBeNull();
    sessionStorage.setItem('ballastasera.pending-night', 'not json');
    expect(takePendingNight()).toBeNull();
  });
});
