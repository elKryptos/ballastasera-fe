import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FEATURE_FLAGS } from '../../../core/config/feature-flags';
import { FeatureFlagService } from '../../../core/services/feature-flag.service';
import { SidebarPushDirective } from '../../../shared/directives/sidebar-push.directive';

interface AdminOption {
  title: string;
  description: string;
  routerLink: string;
}

@Component({
  selector: 'app-admin-home',
  imports: [RouterLink, SidebarPushDirective],
  templateUrl: './admin-home.html',
  styleUrl: './admin-home.css',
})
export class AdminHome {
  protected readonly options: AdminOption[] = [
    ...(inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.organizerRequestPage)
      ? [{
          title: 'Richieste organizzatore',
          description: 'Approva o rifiuta chi chiede di diventare organizzatore.',
          routerLink: '/admin/organizer-requests',
        }]
      : []),
    ...(inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.communitySubmissions)
      ? [{
          title: 'Locali da rivedere',
          description: 'I locali segnalati da chi balla: approva, correggi o elimina.',
          routerLink: '/admin/locali-da-rivedere',
        }]
      : []),
    ...(inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.social)
      ? [
          {
            title: 'Segnalazioni',
            description: 'I profili segnalati: ignora la segnalazione o banna la persona.',
            routerLink: '/admin/segnalazioni',
          },
          {
            title: 'Utenti bannati',
            description: 'Chi è stato bannato, con «Sbanna».',
            routerLink: '/admin/utenti-bannati',
          },
        ]
      : []),
    ...(inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.eventManagementPage)
      ? [{
          title: 'Serate',
          description: 'Tutte le serate: cerca, modifica, annulla o elimina, e pubblicane una nuova.',
          routerLink: '/admin/serate',
        }]
      : []),
    {
      title: 'Crea venue',
      description: 'Aggiungi un locale, bar o discoteca',
      routerLink: '/admin/create-venue',
    },
    {
      title: 'Venue update/delete',
      description: 'Lista dei luoghi per città, dal più recente.',
      routerLink: '/admin/venues-list',
    },
    {
      title: 'Crea organizzatore unclaimed',
      description: 'Aggiungi un organizzatore non ancora rivendicato dal proprietario.',
      routerLink: '/admin/create-unclaimed-organizer', 
    },
    {
      title: 'Crea evento',
      description: 'Aggiungi un nuovo evento.',
      routerLink: '/admin/create-event',
    },
    {
      title: 'Crea evento recurrente',
      description: 'Aggiungi un nuovo evento repetitivo',
      routerLink: '/admin/create-event-series',
    },
    {
      title: 'Contenuti per Instagram',
      description: 'Post, story e reel con le serate o la lezione, pronti da scaricare.',
      routerLink: '/admin/social',
    },
    {
      title: 'Organizzatori verificati update/delete',
      description: 'Organizzatori che hanno completato il processo di verifica.',
      routerLink: '/admin/verified-organizers-list', 
    },
    {
      title: 'Lista organizzatori non rivendicati (DA IMPLEMENTARE)',
      description: 'Lista degli organizzatori non ancora rivendicati dal proprietario.',
      routerLink: '/admin/', 
    },
    {
      title: 'Lista organizzatori non verificati (DA IMPLEMENTARE)',
      description: 'Lista degli organizzatori che non hanno ancora completato il processo di verifica.',
      routerLink: '/admin/', 
    },

  ];
}
