import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from './api.config';
import { AdminLoan, AdminLoanDetail, AdminSummary, UserSummary } from './models';

export interface AdminLoanFilters {
  search?: string;
  status?: string;
  type?: string;
  userId?: number | null;
}

/** Read-only portfolio calls for administrators. */
@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);

  summary(): Observable<AdminSummary> {
    return this.http.get<AdminSummary>(`${API_BASE_URL}/admin/summary`);
  }

  loans(filters: AdminLoanFilters = {}): Observable<AdminLoan[]> {
    let params = new HttpParams();
    if (filters.search?.trim()) {
      params = params.set('search', filters.search.trim());
    }
    if (filters.status) {
      params = params.set('status', filters.status);
    }
    if (filters.type) {
      params = params.set('type', filters.type);
    }
    if (filters.userId) {
      params = params.set('userId', filters.userId);
    }
    return this.http.get<AdminLoan[]>(`${API_BASE_URL}/admin/loans`, { params });
  }

  loan(id: number): Observable<AdminLoanDetail> {
    return this.http.get<AdminLoanDetail>(`${API_BASE_URL}/admin/loans/${id}`);
  }

  users(): Observable<UserSummary[]> {
    return this.http.get<UserSummary[]>(`${API_BASE_URL}/auth/users`);
  }
}
