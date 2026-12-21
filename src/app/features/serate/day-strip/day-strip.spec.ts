import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DayStrip, StripDay } from './day-strip';

const day = (night: number, count: number): StripDay => ({
  night,
  name: 'Lun',
  num: night % 31,
  weekday: night % 7,
  count,
  label: `day ${night}`,
});

describe('DayStrip', () => {
  let fixture: ComponentFixture<DayStrip>;
  let picked: number[];
  let added: number[];

  const days = () => [...fixture.nativeElement.querySelectorAll('.day')] as HTMLButtonElement[];

  beforeEach(() => {
    fixture = TestBed.createComponent(DayStrip);
    fixture.componentRef.setInput('days', [day(100, 7), day(101, 0), day(102, 2)]);
    fixture.componentRef.setInput('active', 100);
    picked = [];
    added = [];
    fixture.componentInstance.picked.subscribe((night) => picked.push(night));
    fixture.componentInstance.addPicked.subscribe((night) => added.push(night));
    fixture.detectChanges();
  });

  it('shows a dot for each night, four at most, and the day looked at pressed', () => {
    expect(days()[0].querySelectorAll('.dot')).toHaveLength(4);
    expect(days()[2].querySelectorAll('.dot')).toHaveLength(2);
    expect(days().map((button) => button.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false']);
  });

  it('goes to a day with nights, and an empty one offers nothing unless one can be added', () => {
    days()[2].click();
    days()[1].click();
    expect(picked).toEqual([102]);
    expect(added).toEqual([]);
    expect(days()[1].getAttribute('aria-disabled')).toBe('true');
    expect(days()[1].querySelector('svg')).toBeNull();

    fixture.componentRef.setInput('canAdd', true);
    fixture.detectChanges();
    days()[1].click();
    expect(added).toEqual([101]);
    expect(days()[1].querySelector('svg')).not.toBeNull();
  });

  it('turns a week at a time with its arrows on a desktop', () => {
    expect(fixture.nativeElement.querySelector('.arrow')).toBeNull();
    fixture.componentRef.setInput('paged', true);
    fixture.detectChanges();
    const arrows = fixture.nativeElement.querySelectorAll('.arrow');
    expect(arrows).toHaveLength(2);
    expect([...arrows].map((arrow) => (arrow as HTMLButtonElement).getAttribute('aria-label'))).toEqual([
      'Settimana prima',
      'Settimana dopo',
    ]);
  });
});
