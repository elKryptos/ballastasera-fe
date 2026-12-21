import { Component, computed, inject, model } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONTRIBUTE_URLS } from '../../../core/config/contribute';
import { CityEventsService } from '../../../core/services/city-events.service';
import { CurrentCityService } from '../../../core/services/current-city.service';
import { DAY_MS, capitalize, nightIsoDate } from '../../../core/utils/event-filters';
import { ContributeBarState } from '../../contribute-bar/contribute-bar-state';
import { Sheet } from '../../sheet/sheet';

/** «Cosa manca?», from the top bar's «+» for whoever doesn't publish (a user, someone signed out), or from
 * an empty day of Serate (Serate v2, docs/serate-v2.md, phase 6): a night (that day already in its form,
 * ?giorno=) or a venue or school (D18). On top, the gap a flyer would fill: dashed, in front of two of the
 * city's flyers already loaded (none loaded, just the gap). Each choice closes it as it leads away. */
@Component({
  selector: 'app-contribute-sheet',
  imports: [RouterLink, Sheet],
  templateUrl: './contribute-sheet.html',
  styleUrl: './contribute-sheet.css',
})
export class ContributeSheet {
  readonly open = model(false);

  private readonly state = inject(ContributeBarState);
  private readonly cityEvents = inject(CityEventsService);
  private readonly currentCity = inject(CurrentCityService);

  protected readonly nightUrl = CONTRIBUTE_URLS.night;
  protected readonly venueUrl = CONTRIBUTE_URLS.venue;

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
  protected readonly nightQuery = computed(() => {
    const day = this.day();
    return day ? { giorno: day.iso } : {};
  });
  protected readonly venueQuery = computed(() => {
    const city = this.currentCity.city();
    return city ? { city: city.id } : {};
  });
  /** Two flyers of the city's nights, as they're already here: nothing is asked for them. */
  protected readonly flyers = computed(() => {
    const city = this.currentCity.city();
    const entries = this.cityEvents.entries();
    const events = (city ? entries.get(city.id) : entries.values().next().value)?.events ?? [];
    return events
      .map((event) => event.flyerUrl)
      .filter((url): url is string => !!url)
      .slice(0, 2);
  });
}
