import { TestBed } from '@angular/core/testing';
import { ToastService } from '../../core/services/toast.service';
import { injectSwipeTip } from './swipe-coach';

describe('injectSwipeTip', () => {
  let shown: string[];
  let tip: () => void;

  beforeEach(() => {
    localStorage.clear();
    shown = [];
    TestBed.configureTestingModule({
      providers: [{ provide: ToastService, useValue: { show: (message: string) => shown.push(message) } }],
    });
    tip = TestBed.runInInjectionContext(() => injectSwipeTip());
  });

  afterEach(() => localStorage.clear());

  it('tells once, ever, that the list does it with a slide', () => {
    tip();
    tip();
    expect(shown).toEqual(['Lo sai? Dalla lista basta scorrere']);

    const again = TestBed.runInInjectionContext(() => injectSwipeTip());
    again();
    expect(shown).toHaveLength(1);
  });

  it('says nothing to whoever has slid a row already', () => {
    localStorage.setItem('ballastasera.swipe-learned', 'true');
    tip();
    expect(shown).toEqual([]);
  });
});
