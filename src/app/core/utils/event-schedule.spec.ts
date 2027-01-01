import {
  dateBadge,
  dayDate,
  dayKey,
  endsNextDay,
  eventDayLabel,
  eventTimeSpan,
  isScheduleComplete,
  pickedDayLabel,
  scheduleEndNote,
  scheduleOf,
  scheduleRange,
  scheduleStart,
  timeSlots,
  usualStart,
} from './event-schedule';

const HOUR = 60 * 60 * 1000;

describe('event schedule', () => {
  const evening = { date: '2026-11-14', start: '21:30', end: '23:30', endDate: '' };
  const overnight = { date: '2026-11-14', start: '21:30', end: '02:00', endDate: '' };
  /** A congress, Friday 18:00 to Sunday 09:00. */
  const overDays = { date: '2026-11-13', start: '18:00', end: '09:00', endDate: '2026-11-15' };

  it('ends on the same day when the end comes after the start', () => {
    expect(endsNextDay(evening)).toBe(false);
    const range = scheduleRange(evening)!;
    expect(new Date(range.endAt).getTime() - new Date(range.startAt).getTime()).toBe(2 * HOUR);
  });

  it('ends on the next day when the end is at or before the start', () => {
    expect(endsNextDay(overnight)).toBe(true);
    expect(endsNextDay({ ...overnight, end: '21:30' })).toBe(true);
    const range = scheduleRange(overnight)!;
    expect(new Date(range.endAt).getTime() - new Date(range.startAt).getTime()).toBe(4.5 * HOUR);
    expect(new Date(range.endAt).getDate()).toBe(15);
  });

  it('ends on its own day when it runs over days, whatever the hour', () => {
    expect(endsNextDay(overDays)).toBe(false);
    const range = scheduleRange(overDays)!;
    expect(new Date(range.endAt).getTime() - new Date(range.startAt).getTime()).toBe(39 * HOUR);
    expect(scheduleOf(range.startAt, range.endAt, true)).toEqual(overDays);
    expect(scheduleEndNote(overDays)).toBeNull();
  });

  it("names the end's day only when it runs over days", () => {
    expect(eventTimeSpan(scheduleRange(overnight)!)).toBe('Sab 14 nov, 21:30 – 02:00');
    expect(eventTimeSpan(scheduleRange(overDays)!)).toBe('Ven 13 nov, 18:00 – Dom 15 nov, 09:00');
    expect(eventTimeSpan({ startAt: scheduleRange(overnight)!.startAt, endAt: null })).toBe('Sab 14 nov, 21:30');
  });

  it('has no range while a part is missing', () => {
    expect(isScheduleComplete({ ...evening, end: '' })).toBe(false);
    expect(scheduleRange({ ...evening, date: '' })).toBeNull();
  });

  it('reads a saved night back into the same fields', () => {
    const range = scheduleRange(overnight)!;
    expect(scheduleOf(range.startAt, range.endAt)).toEqual(overnight);
  });

  it('has a start without an end, for a proposed night that doesn\'t say when it ends', () => {
    const noEnd = { ...evening, end: '' };
    expect(scheduleRange(noEnd)).toBeNull();
    expect(scheduleStart(noEnd)).toBe(scheduleRange(evening)!.startAt);
    expect(scheduleStart({ ...noEnd, start: '' })).toBeNull();
    expect(scheduleOf(scheduleStart(noEnd)!, null)).toEqual(noEnd);
  });

  it('says when an overnight night ends, and nothing for one that ends the same day', () => {
    expect(scheduleEndNote(overnight)).toBe('Finisce domenica 15 alle 02:00');
    expect(scheduleEndNote(evening)).toBeNull();
  });

  it('writes the card\'s date block and the page\'s day in Italian', () => {
    const start = scheduleRange(evening)!.startAt;
    expect(dateBadge(start)).toEqual({ weekday: 'SAB', day: '14', month: 'NOV' });
    expect(eventDayLabel(start)).toBe('Sab 14 nov');
    expect(pickedDayLabel(new Date(2026, 10, 14))).toBe('Sabato 14 novembre');
  });

  it('turns the calendar\'s day into the form\'s and back, in local time', () => {
    const day = new Date(2026, 10, 14, 23, 59);
    expect(dayKey(day)).toBe('2026-11-14');
    expect(dayDate('2026-11-14')).toEqual(new Date(2026, 10, 14));
    expect(dayDate('')).toBeNull();
  });

  it('offers every quarter of an hour, round the clock', () => {
    const slots = timeSlots();
    expect(slots).toHaveLength(96);
    expect(slots.slice(0, 3)).toEqual(['00:00', '00:15', '00:30']);
    expect(slots.at(-1)).toBe('23:45');
  });

  it('keeps a saved time off the quarters, in its place', () => {
    const late = timeSlots('21:10');
    expect(late).toHaveLength(97);
    expect(late.slice(late.indexOf('21:00'), late.indexOf('21:00') + 3)).toEqual(['21:00', '21:10', '21:15']);
    const night = timeSlots('01:05');
    expect(night.slice(night.indexOf('01:00'), night.indexOf('01:00') + 3)).toEqual(['01:00', '01:05', '01:15']);
    expect(timeSlots('23:50').at(-1)).toBe('23:50');
    expect(timeSlots('21:30')).toHaveLength(96);
  });

  it('opens the times in the afternoon on a Sunday, in the evening otherwise', () => {
    expect(usualStart('2026-11-15')).toBe('16:00');
    expect(usualStart('2026-11-14')).toBe('21:00');
    expect(usualStart('')).toBe('21:00');
  });
});
