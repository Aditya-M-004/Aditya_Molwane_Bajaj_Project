import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { AuthService } from './core/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    @if (auth.session(); as s) {
      <header class="topbar">
        <a class="brand" [routerLink]="auth.homeUrl()"><span class="brand-mark">₹</span>Loan &amp; EMI Manager</a>
        <nav>
          @if (auth.isAdmin()) {
            <a routerLink="/admin" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Dashboard</a>
            <a routerLink="/admin/loans" routerLinkActive="active">All loans</a>
            <a routerLink="/admin/customers" routerLinkActive="active">Customers</a>
            <a routerLink="/admin/banks" routerLinkActive="active">Banks</a>
          } @else {
            <a routerLink="/loans" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">My loans</a>
            <a routerLink="/loans/new" routerLinkActive="active">Add loan</a>
          }
          <span class="user">
            <span class="avatar">{{ s.fullName.charAt(0).toUpperCase() }}</span>
            <span class="user-name">{{ s.fullName }}</span>
            @if (auth.isAdmin()) {
              <span class="badge badge-warn">ADMIN</span>
            }
          </span>
          <button type="button" class="btn btn-secondary btn-sm" (click)="auth.logout()">Log out</button>
        </nav>
      </header>
    }
    <main [class.container]="auth.isLoggedIn()">
      <router-outlet />
    </main>
  `,
})
export class AppComponent {
  protected readonly auth = inject(AuthService);
}
