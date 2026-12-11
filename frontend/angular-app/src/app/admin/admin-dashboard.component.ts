import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AdminService } from '../core/admin.service';
import { errorMessage } from '../core/http-error';
import { AdminLoan, AdminSummary, LOAN_TYPES, LOAN_TYPE_META, LoanType, UserSummary } from '../core/models';
import { CountUpComponent } from '../shared/count-up.component';
import { DonutChartComponent, DonutSlice } from '../shared/donut-chart.component';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [RouterLink, CurrencyPipe, CountUpComponent, DonutChartComponent],
  template: `
    <section class="hero admin-hero fade-up">
      <div>
        <p class="eyebrow">Administrator</p>
        <h1>Portfolio overview</h1>
        <p class="hero-sub">Every customer loan in one place. This view is read-only; customers manage their own loans.</p>
      </div>
      <a routerLink="/admin/banks" class="btn btn-light">Manage banks</a>
    </section>

    @if (error()) {
      <div class="alert alert-error" role="alert">{{ error() }}</div>
    }

    @if (summary(); as s) {
      <div class="grid grid-4 kpis">
        <div class="card kpi fade-up">
          <span class="kpi-icon" style="--c: #6366f1">👥</span>
          <span class="muted">Customers with loans</span>
          <strong><app-count-up [value]="s.customersWithLoans" /></strong>
        </div>
        <div class="card kpi fade-up d1">
          <span class="kpi-icon" style="--c: #0ea5e9">🏦</span>
          <span class="muted">Total disbursed</span>
          <strong><app-count-up [value]="s.totalDisbursed" kind="currency" /></strong>
        </div>
        <div class="card kpi fade-up d2">
          <span class="kpi-icon" style="--c: #8b5cf6">💰</span>
          <span class="muted">Outstanding principal</span>
          <strong><app-count-up [value]="s.totalOutstanding" kind="currency" /></strong>
        </div>
        <div class="card kpi fade-up d3">
          <span class="kpi-icon" style="--c: #10b981">📅</span>
          <span class="muted">Monthly EMI book</span>
          <strong><app-count-up [value]="s.totalMonthlyEmi" kind="currency" /></strong>
        </div>
      </div>

      <div class="grid grid-3 kpis">
        <div class="card kpi fade-up">
          <span class="kpi-icon" style="--c: #6366f1">📊</span>
          <span class="muted">Loans (active / closed)</span>
          <strong>{{ s.activeLoans }} <small class="muted">/ {{ s.closedLoans }}</small></strong>
        </div>
        <div class="card kpi fade-up d1" [class.alert-card]="s.overdueInstallments > 0">
          <span class="kpi-icon" style="--c: #e11d48">⚠️</span>
          <span class="muted">Overdue installments</span>
          <strong><app-count-up [value]="s.overdueInstallments" /></strong>
        </div>
        <div class="card kpi fade-up d2">
          <span class="kpi-icon" style="--c: #e11d48">💸</span>
          <span class="muted">Overdue amount</span>
          <strong><app-count-up [value]="s.overdueAmount" kind="currency" /></strong>
        </div>
      </div>

      <div class="split">
        <div class="card fade-up">
          <h2>Outstanding by loan type</h2>
          <app-donut-chart
            title="Outstanding principal by loan type"
            [slices]="typeSlices()"
            [centerValue]="s.totalLoans + ''"
            centerLabel="loans"
          />
        </div>

        <div class="card fade-up d1">
          <h2>Top lenders by number of loans</h2>
          <ul class="bar-list">
            @for (l of s.byLender; track l.label) {
              <li>
                <div class="bar-head">
                  <span>{{ l.label }}</span>
                  <span class="muted">{{ l.loans }} loan{{ l.loans === 1 ? '' : 's' }} · {{ l.outstanding | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
                </div>
                <div class="bar-track"><div class="bar-fill" [style.width.%]="lenderPct(l.loans)"></div></div>
              </li>
            }
          </ul>
        </div>
      </div>
    } @else if (!error()) {
      <div class="loan-grid"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div>
    }

    <div class="card fade-up">
      <div class="card-head">
        <h2>Latest loans</h2>
        <a routerLink="/admin/loans" class="btn btn-secondary btn-sm">View all</a>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Customer</th><th>Lender</th><th>Type</th><th>Amount</th><th>Outstanding</th><th>Status</th></tr>
          </thead>
          <tbody>
            @for (row of latest(); track row.loan.id) {
              <tr>
                <td>{{ customerName(row.userId) }}</td>
                <td><a [routerLink]="['/admin/loans', row.loan.id]">{{ row.loan.lenderName }}</a></td>
                <td>{{ meta[row.loan.loanType].icon }} {{ meta[row.loan.loanType].label }}</td>
                <td>{{ row.loan.principal | currency: 'INR' : 'symbol' : '1.0-0' }}</td>
                <td>{{ row.loan.outstandingPrincipal | currency: 'INR' : 'symbol' : '1.0-0' }}</td>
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
    </div>
  `,
})
export class AdminDashboardComponent implements OnInit {
  private readonly admin = inject(AdminService);

  protected readonly meta = LOAN_TYPE_META;
  protected readonly summary = signal<AdminSummary | null>(null);
  protected readonly loans = signal<AdminLoan[]>([]);
  protected readonly users = signal<UserSummary[]>([]);
  protected readonly error = signal('');

  protected readonly latest = computed(() => this.loans().slice(0, 6));

  protected readonly typeSlices = computed<DonutSlice[]>(() => {
    const s = this.summary();
    if (!s) {
      return [];
    }
    return s.byType
      .filter((b) => LOAN_TYPES.includes(b.label as LoanType))
      .map((b) => ({
        label: LOAN_TYPE_META[b.label as LoanType].label,
        value: b.outstanding,
        color: LOAN_TYPE_META[b.label as LoanType].color,
      }));
  });

  private readonly maxLenderLoans = computed(() => Math.max(1, ...(this.summary()?.byLender.map((l) => l.loans) ?? [1])));

  ngOnInit(): void {
    this.admin.summary().subscribe({
      next: (s) => this.summary.set(s),
      error: (err) => this.error.set(errorMessage(err)),
    });
    this.admin.loans().subscribe({ next: (l) => this.loans.set(l), error: () => this.loans.set([]) });
    this.admin.users().subscribe({ next: (u) => this.users.set(u), error: () => this.users.set([]) });
  }

  protected lenderPct(loans: number): number {
    return (loans / this.maxLenderLoans()) * 100;
  }

  protected customerName(userId: number): string {
    return this.users().find((u) => u.id === userId)?.fullName ?? `User ${userId}`;
  }
}
