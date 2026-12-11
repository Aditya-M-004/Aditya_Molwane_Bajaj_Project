import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AdminService } from '../core/admin.service';
import { errorMessage } from '../core/http-error';
import { AdminLoan, UserSummary } from '../core/models';

interface CustomerCard {
  user: UserSummary;
  loans: number;
  active: number;
  outstanding: number;
}

@Component({
  selector: 'app-admin-customers',
  standalone: true,
  imports: [RouterLink, CurrencyPipe],
  template: `
    <div class="page-head">
      <div>
        <p class="eyebrow">Administrator</p>
        <h1>Customers</h1>
      </div>
      <input type="search" placeholder="🔍  Search customers" [value]="search()" (input)="search.set($any($event.target).value)" />
    </div>

    @if (error()) {
      <div class="alert alert-error" role="alert">{{ error() }}</div>
    }

    @if (loading()) {
      <div class="loan-grid"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div>
    } @else if (cards().length === 0) {
      <div class="card empty">
        <div class="empty-icon">👥</div>
        <p class="muted">No customers match your search.</p>
      </div>
    } @else {
      <div class="loan-grid">
        @for (c of cards(); track c.user.id; let i = $index) {
          <article class="loan-card fade-up" [style.animation-delay.ms]="i * 40">
            <header class="loan-card-head">
              <span class="avatar lg">{{ c.user.fullName.charAt(0).toUpperCase() }}</span>
              <div class="loan-card-title">
                <strong>{{ c.user.fullName }}</strong>
                <small class="muted">&#64;{{ c.user.username }}</small>
              </div>
              <span class="badge badge-muted">ID {{ c.user.id }}</span>
            </header>
            <dl class="loan-facts wide">
              <div><dt>Loans</dt><dd>{{ c.loans }}</dd></div>
              <div><dt>Active</dt><dd>{{ c.active }}</dd></div>
              <div><dt>Outstanding</dt><dd>{{ c.outstanding | currency: 'INR' : 'symbol' : '1.0-0' }}</dd></div>
            </dl>
            <footer class="loan-card-foot">
              <span class="spacer"></span>
              <a [routerLink]="['/admin/loans']" [queryParams]="{ userId: c.user.id }" class="btn btn-secondary btn-sm">
                View loans
              </a>
            </footer>
          </article>
        }
      </div>
    }
  `,
})
export class AdminCustomersComponent implements OnInit {
  private readonly admin = inject(AdminService);

  protected readonly users = signal<UserSummary[]>([]);
  protected readonly loans = signal<AdminLoan[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly search = signal('');

  protected readonly cards = computed<CustomerCard[]>(() => {
    const term = this.search().trim().toLowerCase();
    return this.users()
      .filter((u) => u.role === 'CUSTOMER')
      .filter((u) => !term || u.fullName.toLowerCase().includes(term) || u.username.toLowerCase().includes(term))
      .map((user) => {
        const mine = this.loans().filter((l) => l.userId === user.id);
        return {
          user,
          loans: mine.length,
          active: mine.filter((l) => l.loan.status === 'ACTIVE').length,
          outstanding: mine.filter((l) => l.loan.status === 'ACTIVE').reduce((s, l) => s + l.loan.outstandingPrincipal, 0),
        };
      });
  });

  ngOnInit(): void {
    this.admin.users().subscribe({
      next: (u) => {
        this.users.set(u);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
    this.admin.loans().subscribe({ next: (l) => this.loans.set(l), error: () => this.loans.set([]) });
  }
}
