import { clipped, fitSize } from './story-canvas';

/** A font wider, for its size, the smaller it is, as the title's (its optical size). */
function context(): CanvasRenderingContext2D {
  const ctx = {
    font: '',
    measureText: (text: string) => {
      const size = Number(/([\d.]+)px/.exec(ctx.font)![1]);
      return { width: text.length * size * (0.6 - size / 1000) };
    },
  };
  return ctx as unknown as CanvasRenderingContext2D;
}

describe('fitSize', () => {
  it("leaves the size of a text that fits", () => {
    expect(fitSize(context(), 'Latin Night', 800, 93, 900, 'Title')).toBe(93);
  });

  it('gives a size the text really fits at, so nothing cuts it short', () => {
    const ctx = context();
    const title = 'Party di Capodanno 2027';
    const size = fitSize(ctx, title, 800, 93, 900, 'Title');
    ctx.font = `800 ${size}px Title`;
    expect(ctx.measureText(title).width).toBeLessThanOrEqual(900);
    expect(clipped(ctx, title, 900)).toBe(title);
    ctx.font = `800 ${size + 1}px Title`;
    expect(ctx.measureText(title).width).toBeGreaterThan(900);
  });
});
