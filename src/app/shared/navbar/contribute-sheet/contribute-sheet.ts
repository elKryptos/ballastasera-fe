import { Component, computed, inject, model } from '@angular/core';
import { CurrentCityService } from '../../../core/services/current-city.service';
import { DAY_MS, capitalize, nightIsoDate } from '../../../core/utils/event-filters';
import { ContributeBarState } from '../../contribute-bar/contribute-bar-state';
import { ContributeChoices } from '../../contribute-choices/contribute-choices';
import { FlyerFan } from '../../flyer-fan/flyer-fan';
import { Sheet } from '../../sheet/sheet';

/** «Cosa manca?», from the top bar's «+» for whoever doesn't publish (a user, someone signed out), or from
 * an empty day of Serate (Serate v2, docs/serate-v2.md, phase 6): a night (that day already in its form,
 * ?giorno=) or a venue or school (D18). On top, the gap a flyer would fill, before two of the city's
 * (FlyerFan). Each choice closes it as it leads away. */
@Component({
  selector: 'app-contribute-sheet',
  imports: [ContributeChoices, FlyerFan, Sheet],
  templateUrl: './contribute-sheet.html',
})
export class ContributeSheet {
  readonly open = model(false);

  private readonly state = inject(ContributeBarState);
  private readonly currentCity = inject(CurrentCityService);

  /** The empty day it's for: "Lunedì" and 21 in the gap, its date for the form. */
  protected readonly day = computed(() => {
    const night = this.state.sheetDay();
    if (night === null) return null;
    const date = new Date(night * DAY_MS);
    const name = capitalize(date.toLocaleDateString('it-IT', { weekday: 'long', timeZone: 'UTC' }));
    return { name, short: name.slice(0, 3), num: date.getUTCDate(), iso: nightIsoDate(night) };
  });
  protected readonly title = computed(() => {
    const day = this.day();
    return day ? `${day.name} ${day.num}` : 'Cosa manca?';
  });
  protected readonly text = computed(() =>
    this.day()
      ? 'Ancora nessuna serata. Sai dove si balla? Dillo a tutti.'
      : 'Una serata, una scuola, un locale: dillo a tutti.',
  );
  protected readonly cityId = computed(() => this.currentCity.city()?.id ?? null);
}
