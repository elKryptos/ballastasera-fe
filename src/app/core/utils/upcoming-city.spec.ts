import { CityDto } from '../models/city.model';
import { cityChoiceLabel, upcomingCityOf } from './upcoming-city';

const MILANO = { id: 1, name: 'Milano', isActive: true } as CityDto;
const BERGAMO = { id: 2, name: 'Bergamo', isActive: false } as CityDto;

describe('upcoming cities in the «Segnala» forms', () => {
  it('marks the ones in arrivo', () => {
    expect(cityChoiceLabel(MILANO)).toBe('Milano');
    expect(cityChoiceLabel(BERGAMO)).toBe('Bergamo · in arrivo');
  });

  it('finds the picked city only when it is in arrivo', () => {
    expect(upcomingCityOf([MILANO, BERGAMO], 2)).toBe(BERGAMO);
    expect(upcomingCityOf([MILANO, BERGAMO], 1)).toBeNull();
    expect(upcomingCityOf([MILANO, BERGAMO], '')).toBeNull();
  });
});
