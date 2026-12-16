import { Component, input, output } from '@angular/core';
import { EventManagementTab } from '../../../../core/models/event.model';
import { EventManagementScope } from '../../../../core/services/event-management.service';
import { TablistDirective } from '../../../../shared/directives/tablist.directive';

export interface TabItem {
  tab: EventManagementTab;
  label: string;
}

/** Each list's tabs, in its own words and order, the first one open: the admin's chips
 * (AdminSerate.dc.html), the organizer's segmented bar (SeratePubblicate.dc.html), and the bar of
 * whoever proposed nights, those waiting first («Le tue segnalazioni»). */
export const MANAGEMENT_TABS: Record<EventManagementScope, TabItem[]> = {
  admin: [
    { tab: 'UPCOMING', label: 'Prossime' },
    { tab: 'TO_REVIEW', label: 'Da rivedere' },
    { tab: 'CANCELLED', label: 'Annullate' },
    { tab: 'PAST', label: 'Passate' },
  ],
  organizer: [
    { tab: 'UPCOMING', label: 'In programma' },
    { tab: 'TO_REVIEW', label: 'Da rivedere' },
    { tab: 'PAST', label: 'Passate' },
    { tab: 'CANCELLED', label: 'Annullate' },
  ],
  submitter: [
    { tab: 'TO_REVIEW', label: 'In attesa' },
    { tab: 'UPCOMING', label: 'Pubblicate' },
    { tab: 'CANCELLED', label: 'Annullate' },
    { tab: 'PAST', label: 'Passate' },
  ],
};

/** A list's tabs (MANAGEMENT_TABS), each with how many nights it holds once known: chips for the
 * admin, a segmented bar otherwise, as the canvas draws them. */
@Component({
  selector: 'app-management-tabs',
  imports: [TablistDirective],
  host: { class: 'block' },
  templateUrl: './management-tabs.html',
})
export class ManagementTabs {
  readonly tabs = input.required<TabItem[]>();
  readonly tab = input.required<EventManagementTab>();
  readonly counts = input<Partial<Record<EventManagementTab, number>>>({});
  readonly appearance = input<'chips' | 'segmented'>('segmented');
  readonly tabChange = output<EventManagementTab>();
}
