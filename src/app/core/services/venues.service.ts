import { HttpClient, HttpParams } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { endpoints } from '../api/endpoints';
import { publicApi } from '../interceptors/auth.interceptor';
import { VenueDetailDto, VenueMapPinDto, VenueProposalDto, VenuesSummaryDto } from '../models/venue.model';

@Service()
export class VenuesService {
  private readonly http = inject(HttpClient);

  getVenues(cityId: number, search?: string): Observable<VenuesSummaryDto[]> {
    let params = new HttpParams().set('cityId', cityId);
    if (search) {
      params = params.set('search', search)
    }
    return this.http.get<VenuesSummaryDto[]>(`${environment.apiUrl}${endpoints.venues.list}`, { params, context: publicApi() });
  }

  /** Every venue of a city, for the map's places layer. */
  getMapVenues(cityId: number): Observable<VenueMapPinDto[]> {
    const params = new HttpParams().set('cityId', cityId);
    return this.http.get<VenueMapPinDto[]>(`${environment.apiUrl}${endpoints.venues.map}`, { params, context: publicApi() });
  }

  /** Everything about one venue, for its page (/luogo/:id). */
  getVenueDetail(id: string): Observable<VenueDetailDto> {
    return this.http.get<VenueDetailDto>(`${environment.apiUrl}${endpoints.venues.detail(id)}`, { context: publicApi() });
  }

  /** «Segnala un locale» (D13): born PENDING, not public until the admin approves it. One with the
   * same name already waiting in the city comes back instead, created false (D14); an ACTIVE one is a 409 with its
   * existingVenueId. */
  propose(body: VenueProposalDto): Observable<{ venue: VenueDetailDto; created: boolean }> {
    return this.http
      .post<VenueDetailDto>(`${environment.apiUrl}${endpoints.venues.propose}`, body, { observe: 'response' })
      .pipe(map((response) => ({ venue: response.body!, created: response.status === 201 })));
  }

  /** The venues the user proposed, with where each stands («Le tue segnalazioni», Locali). */
  getMyProposals(): Observable<VenueDetailDto[]> {
    return this.http.get<VenueDetailDto[]>(`${environment.apiUrl}${endpoints.venues.myProposals}`);
  }

  /** Corrects a proposed venue still waiting, whole: its nights follow it. Its city stays. */
  updateProposal(id: string, body: VenueProposalDto): Observable<VenueDetailDto> {
    return this.http.patch<VenueDetailDto>(`${environment.apiUrl}${endpoints.venues.updateProposal(id)}`, body);
  }

  /** Takes back a proposed venue still waiting, without nights of its own (else 409). */
  cancelProposal(id: string): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}${endpoints.venues.cancelProposal(id)}`);
  }
}
