import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

import { API_BASE_URL } from './api.config';
import { AuthResponse, LoginRequest, RegisterRequest, Role } from './models';

const STORAGE_KEY = 'loan-emi-session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  /** The logged-in user (and JWT), or null. Kept in localStorage so a refresh does not log out. */
  readonly session = signal<AuthResponse | null>(this.readStoredSession());
  readonly isLoggedIn = computed(() => this.session() !== null);
  readonly role = computed<Role>(() => this.session()?.role ?? 'CUSTOMER');
  readonly isAdmin = computed(() => this.role() === 'ADMIN');

  login(body: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${API_BASE_URL}/auth/login`, body).pipe(tap((r) => this.store(r)));
  }

  register(body: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${API_BASE_URL}/auth/register`, body).pipe(tap((r) => this.store(r)));
  }

  logout(): void {
    this.session.set(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* storage unavailable: nothing to clear */
    }
    this.router.navigateByUrl('/login');
  }

  /** Where to send the user after logging in: admins land on their dashboard. */
  homeUrl(): string {
    return this.isAdmin() ? '/admin' : '/loans';
  }

  token(): string | null {
    return this.session()?.token ?? null;
  }

  private store(response: AuthResponse): void {
    this.session.set(response);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(response));
    } catch {
      /* storage unavailable: the session lasts until the tab is closed */
    }
  }

  private readStoredSession(): AuthResponse | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as AuthResponse) : null;
    } catch {
      return null;
    }
  }
}
