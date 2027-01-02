import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { throwError } from 'rxjs';
import { EventDetailDto } from '../../../../core/models/event.model';
import { EventManagementService } from '../../../../core/services/event-management.service';
import { EVENT_MANAGEMENT_CONTEXT } from '../../event-management.context';
import { EventDangerZone } from './event-danger-zone';

const NIGHT = { id: 'e1', title: 'Salsa Point', status: 'PUBLISHED', goingCount: 0 } as unknown as EventDetailDto;

describe('EventDangerZone', () => {
  let fixture: ComponentFixture<EventDangerZone>;
  const refused = () => throwError(() => new HttpErrorResponse({ status: 404 }));

  // jsdom's <dialog> has no showModal: the open attribute is enough here (as in night-card.spec).
  const { showModal, close } = HTMLDialogElement.prototype;
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
  });
  afterAll(() => Object.assign(HTMLDialogElement.prototype, { showModal, close }));

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: EVENT_MANAGEMENT_CONTEXT, useValue: { scope: 'admin', basePath: '/admin/serate', listLabel: 'Serate' } },
        { provide: EventManagementService, useValue: { updateStatus: refused, delete: refused } },
      ],
    });
    fixture = TestBed.createComponent(EventDangerZone);
    fixture.componentRef.setInput('event', NIGHT);
    await fixture.whenStable();
  });

  const page = () => fixture.nativeElement as HTMLElement;
  const tap = async (label: string, within = '') => {
    [...page().querySelectorAll<HTMLButtonElement>(`${within} button`)].find((b) => b.textContent?.trim() === label)!.click();
    await fixture.whenStable();
  };

  it.each([
    ['Annulla la serata', 'Sì, annulla la serata'],
    ['Elimina la serata', 'Elimina per sempre'],
  ])('«%s» asks afresh when opened again after a refusal', async (ask, confirm) => {
    await tap(ask);
    await tap(confirm, 'dialog[open]');
    expect(page().querySelector('dialog[open] [role="alert"]')?.textContent).toContain('non esiste più');

    await tap('Torna indietro', 'dialog[open]');
    expect(page().querySelector('dialog[open]')).toBeNull();
    await tap(ask);
    expect(page().querySelector('dialog[open]')).not.toBeNull();
    expect(page().querySelector('[role="alert"]')).toBeNull();
  });
});
