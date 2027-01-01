import { TestBed } from '@angular/core/testing';
import { StylePicker } from './style-picker';

const STYLES = [
  { id: 1, name: 'Salsa', slug: 'salsa' },
  { id: 2, name: 'Bachata', slug: 'bachata' },
  { id: 3, name: 'Kizomba', slug: 'kizomba' },
];

describe('StylePicker', () => {
  async function render(value: number[]) {
    const fixture = TestBed.createComponent(StylePicker);
    const changed = vi.fn();
    fixture.componentInstance.registerOnChange(changed);
    fixture.componentInstance.writeValue(value);
    fixture.componentRef.setInput('styles', STYLES);
    fixture.componentRef.setInput('labelledBy', 'label');
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const buttons = () => [...root.querySelectorAll('button')];
    const on = () => buttons().filter((one) => one.getAttribute('aria-pressed') === 'true').map((one) => one.textContent?.trim());
    const tap = async (index: number) => {
      buttons()[index].click();
      await fixture.whenStable();
    };
    return { fixture, root, changed, buttons, on, tap };
  }

  it('shows every style at once and picks several, a tap each', async () => {
    const { buttons, on, tap, changed } = await render([]);
    expect(buttons().map((one) => one.textContent?.trim())).toEqual(['Salsa', 'Bachata', 'Kizomba']);
    await tap(2);
    await tap(0);
    expect(changed).toHaveBeenLastCalledWith([3, 1]);
    expect(on()).toEqual(['Salsa', 'Kizomba']);
  });

  it("shows a saved night's styles, and drops one tapped again", async () => {
    const { on, tap, changed } = await render([1, 2]);
    expect(on()).toEqual(['Salsa', 'Bachata']);
    await tap(0);
    expect(changed).toHaveBeenLastCalledWith([2]);
    expect(on()).toEqual(['Bachata']);
  });

  it("tells the styles still loading from the ones that couldn't be", async () => {
    const { fixture, root } = await render([]);
    fixture.componentRef.setInput('styles', undefined);
    await fixture.whenStable();
    expect(root.textContent).toContain('Caricamento stili…');
    fixture.componentRef.setInput('styles', []);
    await fixture.whenStable();
    expect(root.textContent).toContain('Non riusciamo');
  });
});
