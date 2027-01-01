import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { TimeSelect } from './time-select';

describe('TimeSelect', () => {
  async function open(value: string, inputs: Record<string, string> = {}) {
    const control = new FormControl(value, { nonNullable: true });
    const fixture = TestBed.createComponent(TimeSelect);
    fixture.componentRef.setInput('control', control);
    fixture.componentRef.setInput('fieldId', 'time');
    for (const [name, input] of Object.entries(inputs)) fixture.componentRef.setInput(name, input);
    await fixture.whenStable();
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('#time')!.click();
    await fixture.whenStable();
    const times = [...document.querySelectorAll<HTMLElement>('[role=option]')].map((one) => one.textContent!.trim());
    const at = () => document.querySelector('[role=option][data-highlighted]')?.textContent?.trim();
    return { control, times, at };
  }

  it('goes round the clock and opens at the usual time, picking nothing', async () => {
    const { control, times, at } = await open('', { opensAt: '16:00' });
    expect(times[0]).toBe('00:00');
    expect(times.at(-1)).toBe('23:45');
    expect(at()).toBe('16:00');
    expect(control.value).toBe('');
  });

  it('opens at the time picked', async () => {
    expect((await open('22:30', { opensAt: '16:00' })).at()).toBe('22:30');
  });

  it("goes on from the start for an end, the day after's times under their name", async () => {
    const { times } = await open('', { after: '21:30' });
    expect(times[0]).toBe('21:45');
    expect(times.at(-1)).toBe('21:30');
    expect(times).toHaveLength(96);
    const group = document.querySelector('[role=group]')!;
    expect(group.textContent).toContain('Giorno dopo');
    expect(group.querySelector('[role=option]')?.textContent?.trim()).toBe('00:00');
  });
});
