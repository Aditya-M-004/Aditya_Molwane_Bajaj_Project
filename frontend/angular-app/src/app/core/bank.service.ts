import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from './api.config';
import { Bank, BankRequest } from './models';

/** Bank catalogue calls. Reading is open to any user; changes need the admin role. */
@Injectable({ providedIn: 'root' })
export class BankService {
  private readonly http = inject(HttpClient);
  private readonly base = `${API_BASE_URL}/banks`;

  list(): Observable<Bank[]> {
    return this.http.get<Bank[]>(this.base);
  }

  create(body: BankRequest): Observable<Bank> {
    return this.http.post<Bank>(this.base, body);
  }

  update(id: number, body: BankRequest): Observable<Bank> {
    return this.http.put<Bank>(`${this.base}/${id}`, body);
  }

  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
