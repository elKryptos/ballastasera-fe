import { Component, model } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONTRIBUTE_URLS } from '../../../core/config/contribute';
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
    { url: CONTRIBUTE_URLS.night, title: 'Una serata', text: 'Il locale, il giorno e l\'ora: il resto lo prendiamo noi.', tone: 'text-(--ev-like)' },
    { url: CONTRIBUTE_URLS.venue, title: 'Un locale', text: 'Una scuola o un locale dove si balla e che qui non c\'è.', tone: 'text-mint' },
  ];
}
