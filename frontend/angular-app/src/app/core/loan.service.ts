import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from './api.config';
import { Due, Loan, LoanDetail, LoanRequest, PrepaymentResult, Summary } from './models';

export interface LoanFilters {
  search?: string;
  status?: string;
  type?: string;
}

/** The only place that calls the loan API, so components never build URLs themselves. */
@Injectable({ providedIn: 'root' })
export class LoanService {
  private readonly http = inject(HttpClient);
  private readonly base = `${API_BASE_URL}/loans`;

  list(filters: LoanFilters = {}): Observable<Loan[]> {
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
    return this.http.get<Loan[]>(this.base, { params });
  }

  get(id: number): Observable<LoanDetail> {
    return this.http.get<LoanDetail>(`${this.base}/${id}`);
  }

  create(body: LoanRequest): Observable<LoanDetail> {
    return this.http.post<LoanDetail>(this.base, body);
  }

  update(id: number, body: LoanRequest): Observable<LoanDetail> {
    return this.http.put<LoanDetail>(`${this.base}/${id}`, body);
  }

  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  payInstallment(loanId: number, installmentNo: number): Observable<LoanDetail> {
    return this.http.post<LoanDetail>(`${this.base}/${loanId}/installments/${installmentNo}/pay`, {});
  }

  simulatePrepayment(loanId: number, extraAmount: number): Observable<PrepaymentResult> {
    return this.http.post<PrepaymentResult>(`${this.base}/${loanId}/prepayment-simulation`, { extraAmount });
  }

  dues(days = 7): Observable<Due[]> {
    return this.http.get<Due[]>(`${this.base}/upcoming-dues`, { params: new HttpParams().set('days', days) });
  }

  summary(): Observable<Summary> {
    return this.http.get<Summary>(`${this.base}/summary`);
  }
}
