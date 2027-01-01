import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { CityDto } from '../../core/models/city.model';
import { CitySelect } from './city-select';

const CITIES = [
  { id: 1, name: 'Milano', isActive: true },
  { id: 2, name: 'Bari', isActive: false },
] as CityDto[];

describe('CitySelect', () => {
  beforeEach(() => {
    // The select's list asks for both as it opens; jsdom has neither.
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    Element.prototype.scrollIntoView ??= () => undefined;
  });
  afterEach(() => vi.unstubAllGlobals());

  async function open(value: number | '' | null = '') {
    const control = new FormControl<number | '' | null>(value);
    const fixture = TestBed.createComponent(CitySelect);
    fixture.componentRef.setInput('control', control);
    fixture.componentRef.setInput('cities', CITIES);
    fixture.componentRef.setInput('fieldId', 'city');
    const picked = vi.fn();
    fixture.componentInstance.picked.subscribe(picked);
    await fixture.whenStable();
    const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('#city')!;
    const options = async () => {
      button.click();
      await fixture.whenStable();
      return [...document.querySelectorAll<HTMLElement>('[role=option]')];
    };
    return { control, fixture, picked, button, options };
  }

  it('lists the cities, saying which are in arrivo', async () => {
    const { button, options } = await open();
    expect(button.textContent).toContain('Scegli la città');
    const [milano, bari] = await options();
    expect(milano.textContent).not.toContain('In arrivo');
    expect(bari.textContent).toContain('In arrivo');
  });

  it('asks for the city when none is set, empty or null', async () => {
    expect((await open(null)).button.textContent).toContain('Scegli la città');
  });

  it('puts the city picked in the form, and says it was by hand', async () => {
    const { control, fixture, picked, button, options } = await open(1);
    (await options())[1].click();
    await fixture.whenStable();
    expect(control.value).toBe(2);
    expect(button.textContent).toContain('Bari · in arrivo');
    expect(picked).toHaveBeenCalledTimes(1);
  });

  it("doesn't take the form's own change, or the same city again, for a pick", async () => {
    const { control, fixture, picked, button, options } = await open();
    control.setValue(1);
    await fixture.whenStable();
    expect(button.textContent).toContain('Milano');
    (await options())[0].click();
    await fixture.whenStable();
    expect(picked).not.toHaveBeenCalled();
  });
});
