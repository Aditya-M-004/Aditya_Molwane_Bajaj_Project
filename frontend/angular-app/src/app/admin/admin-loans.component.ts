import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { AdminService } from '../core/admin.service';
import { errorMessage } from '../core/http-error';
import { AdminLoan, LOAN_TYPES, LOAN_TYPE_META, UserSummary } from '../core/models';
import { ProgressRingComponent } from '../shared/progress-ring.component';

@Component({
  selector: 'app-admin-loans',
  standalone: true,
  imports: [RouterLink, CurrencyPipe, DatePipe, ProgressRingComponent],
  template: `
    <div class="page-head">
      <div>
        <p class="eyebrow">Administrator</p>
        <h1>All loans</h1>
      </div>
      <span class="muted">{{ rows().length }} result{{ rows().length === 1 ? '' : 's' }}</span>
    </div>

    @if (error()) {
      <div class="alert alert-error" role="alert">{{ error() }}</div>
    }

    <div class="toolbar">
      <input
        type="search"
        placeholder="🔍  Search by lender name"
        [value]="search()"
        (input)="onSearch($any($event.target).value)"
        (keyup.enter)="load()"
      />
      <select aria-label="Customer" (change)="setCustomer($any($event.target).value)">
        <option value="" [selected]="userId() === ''">All customers</option>
        @for (u of customers(); track u.id) {
          <option [value]="u.id" [selected]="userId() === '' + u.id">{{ u.fullName }}</option>
        }
      </select>
      <div class="chips" role="group" aria-label="Status filter">
        <button type="button" class="chip" [class.active]="status() === ''" (click)="setStatus('')">All</button>
        <button type="button" class="chip" [class.active]="status() === 'ACTIVE'" (click)="setStatus('ACTIVE')">Active</button>
        <button type="button" class="chip" [class.active]="status() === 'CLOSED'" (click)="setStatus('CLOSED')">Closed</button>
      </div>
      <div class="chips" role="group" aria-label="Type filter">
        <button type="button" class="chip" [class.active]="type() === ''" (click)="setType('')">All types</button>
        @for (t of loanTypes; track t) {
          <button type="button" class="chip" [class.active]="type() === t" (click)="setType(t)">
            {{ meta[t].icon }} {{ meta[t].label }}
          </button>
        }
      </div>
    </div>

    <div class="card fade-up">
      @if (loading()) {
        <div class="skeleton tall"></div>
      } @else if (rows().length === 0) {
        <div class="empty">
          <div class="empty-icon">🔎</div>
          <p class="muted">No loans match these filters.</p>
        </div>
      } @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Customer</th><th>Lender</th><th>Type</th><th>Amount</th><th>Rate</th><th>EMI</th>
                <th>Progress</th><th>Outstanding</th><th>Next due</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              @for (row of rows(); track row.loan.id) {
                <tr>
                  <td>{{ customerName(row.userId) }}</td>
                  <td><a [routerLink]="['/admin/loans', row.loan.id]">{{ row.loan.lenderName }}</a></td>
                  <td>{{ meta[row.loan.loanType].icon }} {{ meta[row.loan.loanType].label }}</td>
                  <td>{{ row.loan.principal | currency: 'INR' : 'symbol' : '1.0-0' }}</td>
                  <td>{{ row.loan.annualInterestRate }}%</td>
                  <td>{{ row.loan.emiAmount | currency: 'INR' : 'symbol' : '1.2-2' }}</td>
                  <td>
                    <app-progress-ring [percent]="percent(row)" [size]="40" />
                  </td>
                  <td>{{ row.loan.outstandingPrincipal | currency: 'INR' : 'symbol' : '1.0-0' }}</td>
                  <td>{{ row.loan.nextDueDate ? (row.loan.nextDueDate | date: 'dd MMM yyyy') : '—' }}</td>
                  <td>
                    <span class="badge" [class.badge-ok]="row.loan.status === 'ACTIVE'" [class.badge-muted]="row.loan.status === 'CLOSED'">
                      {{ row.loan.status }}
                    </span>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `,
})
export class AdminLoansComponent implements OnInit, OnDestroy {
  private readonly admin = inject(AdminService);
  private readonly route = inject(ActivatedRoute);

  protected readonly loanTypes = LOAN_TYPES;
  protected readonly meta = LOAN_TYPE_META;

  protected readonly rows = signal<AdminLoan[]>([]);
  protected readonly users = signal<UserSummary[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  protected readonly search = signal('');
  protected readonly status = signal('');
  protected readonly type = signal('');
  protected readonly userId = signal('');

  private searchTimer: ReturnType<typeof setTimeout> | undefined;

  protected customers(): UserSummary[] {
    return this.users().filter((u) => u.role === 'CUSTOMER');
  }

  ngOnInit(): void {
    this.userId.set(this.route.snapshot.queryParamMap.get('userId') ?? '');
    this.admin.users().subscribe({ next: (u) => this.users.set(u), error: () => this.users.set([]) });
    this.load();
  }

  ngOnDestroy(): void {
    clearTimeout(this.searchTimer);
  }

  protected customerName(userId: number): string {
    return this.users().find((u) => u.id === userId)?.fullName ?? `User ${userId}`;
  }

  protected percent(row: AdminLoan): number {
    return row.loan.tenureMonths > 0 ? (row.loan.paidInstallments / row.loan.tenureMonths) * 100 : 0;
  }

  protected onSearch(value: string): void {
    this.search.set(value);
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.load(), 300);
  }

  protected setStatus(value: string): void {
    this.status.set(value);
    this.load();
  }

  protected setType(value: string): void {
    this.type.set(value);
    this.load();
  }

  protected setCustomer(value: string): void {
    this.userId.set(value);
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');
    this.admin
      .loans({
        search: this.search(),
        status: this.status(),
        type: this.type(),
        userId: this.userId() ? Number(this.userId()) : null,
      })
      .subscribe({
        next: (rows) => {
          this.rows.set(rows);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(errorMessage(err));
          this.loading.set(false);
        },
      });
  }
}
