import { Component, model } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONTRIBUTE_TONES, CONTRIBUTE_URLS } from '../../../core/config/contribute';
import { Sheet } from '../../sheet/sheet';

/** «Cosa vuoi segnalare?», from the top bar's «+» for whoever doesn't publish (a user, someone signed
 * out): a night or a venue (D18). Each closes it as it leads away. */
@Component({
  selector: 'app-contribute-sheet',
  imports: [RouterLink, Sheet],
  templateUrl: './contribute-sheet.html',
})
export class ContributeSheet {
  readonly open = model(false);
  protected readonly choices = [
    {
      url: CONTRIBUTE_URLS.night,
      title: 'Segnala serata',
      text: 'Il locale, il giorno e l\'ora: il resto lo prendiamo noi.',
      ...CONTRIBUTE_TONES.night,
    },
    {
      url: CONTRIBUTE_URLS.venue,
      title: 'Segnala locale',
      text: 'Una scuola o un locale dove si balla e che qui non c\'è.',
      ...CONTRIBUTE_TONES.venue,
    },
  ];
}
