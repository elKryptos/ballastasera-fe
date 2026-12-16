import { Component } from '@angular/core';

/** A tip in a form, something worth adding (a proposed night's title, its styles, its flyer): the text
 * in full ink, a gold bulb before it. Read, without the weight of an error or of a whole coloured line. */
@Component({
  selector: 'app-form-tip',
  host: { class: 'flex items-start gap-1.5 text-[0.8125rem] leading-snug font-medium text-lead' },
  templateUrl: './form-tip.html',
})
export class FormTip {}
