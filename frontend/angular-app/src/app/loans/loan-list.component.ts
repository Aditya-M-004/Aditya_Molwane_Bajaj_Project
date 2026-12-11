import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../core/auth.service';
import { errorMessage } from '../core/http-error';
import { LoanService } from '../core/loan.service';
import { Due, LOAN_TYPES, LOAN_TYPE_META, Loan, Summary } from '../core/models';
import { CountUpComponent } from '../shared/count-up.component';
import { DonutChartComponent, DonutSlice } from '../shared/donut-chart.component';
import { ProgressRingComponent } from '../shared/progress-ring.component';

@Component({
  selector: 'app-loan-list',
  standalone: true,
  imports: [RouterLink, CurrencyPipe, DatePipe, CountUpComponent, DonutChartComponent, ProgressRingComponent],
  template: `
    <section class="hero fade-up">
      <div>
        <p class="eyebrow">Your loan dashboard</p>
        <h1>Hi {{ firstName() }} 👋</h1>
        <p class="hero-sub">
          @if (summary(); as s) {
            @if (s.dueSoonCount > 0) {
              You have <strong>{{ s.dueSoonCount }}</strong> EMI{{ s.dueSoonCount === 1 ? '' : 's' }} needing attention.
            } @else {
              You are all caught up. No EMIs are due in the next 7 days.
            }
          } @else {
            Here is where you stand today.
          }
        </p>
      </div>
      <a routerLink="/loans/new" class="btn btn-light">＋ Add loan</a>
    </section>

    @if (error()) {
      <div class="alert alert-error" role="alert">{{ error() }}</div>
    }
    @if (message()) {
      <div class="alert alert-success" role="status">{{ message() }}</div>
    }

    @if (summary(); as s) {
      <div class="grid grid-4 kpis">
        <div class="card kpi fade-up">
          <span class="kpi-icon" style="--c: #6366f1">📊</span>
          <span class="muted">Active loans</span>
          <strong><app-count-up [value]="s.activeLoans" /></strong>
        </div>
        <div class="card kpi fade-up d1">
          <span class="kpi-icon" style="--c: #0ea5e9">💰</span>
          <span class="muted">Outstanding principal</span>
          <strong><app-count-up [value]="s.totalOutstanding" kind="currency" /></strong>
        </div>
        <div class="card kpi fade-up d2">
          <span class="kpi-icon" style="--c: #8b5cf6">📅</span>
          <span class="muted">Monthly EMI total</span>
          <strong><app-count-up [value]="s.totalMonthlyEmi" kind="currency" /></strong>
        </div>
        <div class="card kpi fade-up d3">
          <span class="kpi-icon" style="--c: #f59e0b">⏰</span>
          <span class="muted">Due within 7 days</span>
          <strong><app-count-up [value]="s.dueSoonCount" /></strong>
        </div>
      </div>
    }

    <div class="split">
      @if (slices().length > 0) {
        <div class="card fade-up">
          <h2>Outstanding by loan type</h2>
          <app-donut-chart
            title="Outstanding principal by loan type"
            [slices]="slices()"
            [centerValue]="totalOutstandingText()"
            centerLabel="outstanding"
          />
        </div>
      }

      @if (dues().length > 0) {
        <div class="card fade-up d1">
          <h2>Reminders</h2>
          <ul class="timeline">
            @for (d of dues(); track d.loanId + '-' + d.installmentNo) {
              <li [class.overdue]="d.overdue">
                <span class="tl-dot"></span>
                <div class="tl-body">
                  <div>
                    <a [routerLink]="['/loans', d.loanId]">{{ d.lenderName }}</a>
                    <span class="muted"> · installment {{ d.installmentNo }}</span>
                  </div>
                  <small class="muted">{{ d.dueDate | date: 'dd MMM yyyy' }}</small>
                </div>
                <div class="tl-side">
                  <strong>{{ d.amount | currency: 'INR' : 'symbol' : '1.2-2' }}</strong>
                  <span class="badge" [class.badge-danger]="d.overdue" [class.badge-warn]="!d.overdue">
                    {{ d.overdue ? 'Overdue' : 'Due soon' }}
                  </span>
                </div>
              </li>
            }
          </ul>
        </div>
      }
    </div>

    <div class="toolbar">
      <input
        type="search"
        placeholder="🔍  Search by lender name"
        [value]="search()"
        (input)="onSearch($any($event.target).value)"
        (keyup.enter)="load()"
      />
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
      @if (search() || status() || type()) {
        <button type="button" class="btn btn-secondary btn-sm" (click)="clearFilters()">Clear</button>
      }
    </div>

    @if (loading()) {
      <div class="loan-grid">
        <div class="skeleton"></div>
        <div class="skeleton"></div>
        <div class="skeleton"></div>
      </div>
    } @else if (loans().length === 0) {
      <div class="card empty">
        <div class="empty-icon">🗂️</div>
        <h2>No loans found</h2>
        <p class="muted">Try different filters, or add your first loan to see its schedule.</p>
        <a routerLink="/loans/new" class="btn btn-primary">Add your first loan</a>
      </div>
    } @else {
      <div class="loan-grid">
        @for (loan of loans(); track loan.id; let i = $index) {
          <article class="loan-card fade-up" [style.animation-delay.ms]="i * 40">
            <header class="loan-card-head">
              <span class="type-bubble" [style.--c]="meta[loan.loanType].color">{{ meta[loan.loanType].icon }}</span>
              <div class="loan-card-title">
                <a [routerLink]="['/loans', loan.id]">{{ loan.lenderName }}</a>
                <small class="muted">{{ meta[loan.loanType].label }} loan · {{ loan.annualInterestRate }}% p.a.</small>
              </div>
              <span class="badge" [class.badge-ok]="loan.status === 'ACTIVE'" [class.badge-muted]="loan.status === 'CLOSED'">
                {{ loan.status }}
              </span>
            </header>

            <div class="loan-card-body">
              <app-progress-ring [percent]="percentPaid(loan)" [size]="72" />
              <dl class="loan-facts">
                <div><dt>Loan amount</dt><dd>{{ loan.principal | currency: 'INR' : 'symbol' : '1.0-0' }}</dd></div>
                <div><dt>EMI</dt><dd>{{ loan.emiAmount | currency: 'INR' : 'symbol' : '1.2-2' }}</dd></div>
                <div><dt>Outstanding</dt><dd>{{ loan.outstandingPrincipal | currency: 'INR' : 'symbol' : '1.0-0' }}</dd></div>
                <div>
                  <dt>Next due</dt>
                  <dd [class.text-danger]="isOverdue(loan)">
                    {{ loan.nextDueDate ? (loan.nextDueDate | date: 'dd MMM yyyy') : '—' }}
                  </dd>
                </div>
              </dl>
            </div>

            <footer class="loan-card-foot">
              <small class="muted">{{ loan.paidInstallments }} of {{ loan.tenureMonths }} paid</small>
              <span class="spacer"></span>
              <a [routerLink]="['/loans', loan.id]" class="btn btn-secondary btn-sm">View</a>
              <a [routerLink]="['/loans', loan.id, 'edit']" class="btn btn-secondary btn-sm">Edit</a>
              <button type="button" class="btn btn-danger btn-sm" (click)="remove(loan)">Delete</button>
            </footer>
          </article>
        }
      </div>
    }
  `,
})
export class LoanListComponent implements OnInit, OnDestroy {
  private readonly loanService = inject(LoanService);
  private readonly auth = inject(AuthService);

  protected readonly loanTypes = LOAN_TYPES;
  protected readonly meta = LOAN_TYPE_META;

  protected readonly loans = signal<Loan[]>([]);
  /** Every loan (ignores filters); feeds the portfolio donut. */
  protected readonly allLoans = signal<Loan[]>([]);
  protected readonly dues = signal<Due[]>([]);
  protected readonly summary = signal<Summary | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly message = signal('');

  protected readonly search = signal('');
  protected readonly status = signal('');
  protected readonly type = signal('');

  protected readonly firstName = computed(() => (this.auth.session()?.fullName ?? '').split(' ')[0] || 'there');

  protected readonly slices = computed<DonutSlice[]>(() => {
    const totals = new Map<string, number>();
    for (const loan of this.allLoans()) {
      if (loan.status === 'ACTIVE') {
        totals.set(loan.loanType, (totals.get(loan.loanType) ?? 0) + loan.outstandingPrincipal);
      }
    }
    return LOAN_TYPES.filter((t) => (totals.get(t) ?? 0) > 0).map((t) => ({
      label: LOAN_TYPE_META[t].label,
      value: totals.get(t) ?? 0,
      color: LOAN_TYPE_META[t].color,
    }));
  });

  protected readonly totalOutstandingText = computed(() => {
    const total = this.slices().reduce((sum, s) => sum + s.value, 0);
    if (total >= 10000000) {
      return `₹${(total / 10000000).toFixed(2)} Cr`;
    }
    if (total >= 100000) {
      return `₹${(total / 100000).toFixed(1)} L`;
    }
    return `₹${Math.round(total).toLocaleString('en-IN')}`;
  });

  private searchTimer: ReturnType<typeof setTimeout> | undefined;

  ngOnInit(): void {
    this.load();
    this.loadOverview();
  }

  ngOnDestroy(): void {
    clearTimeout(this.searchTimer);
  }

  protected percentPaid(loan: Loan): number {
    return loan.tenureMonths > 0 ? (loan.paidInstallments / loan.tenureMonths) * 100 : 0;
  }

  protected isOverdue(loan: Loan): boolean {
    if (!loan.nextDueDate || loan.status !== 'ACTIVE') {
      return false;
    }
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    return loan.nextDueDate < iso;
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

  protected load(): void {
    this.loading.set(true);
    this.error.set('');
    this.loanService.list({ search: this.search(), status: this.status(), type: this.type() }).subscribe({
      next: (loans) => {
        this.loans.set(loans);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }

  private loadOverview(): void {
    this.loanService.list().subscribe({ next: (l) => this.allLoans.set(l), error: () => this.allLoans.set([]) });
    this.loanService.summary().subscribe({ next: (s) => this.summary.set(s), error: () => this.summary.set(null) });
    this.loanService.dues(7).subscribe({ next: (d) => this.dues.set(d), error: () => this.dues.set([]) });
  }

  protected clearFilters(): void {
    this.search.set('');
    this.status.set('');
    this.type.set('');
    this.load();
  }

  protected remove(loan: Loan): void {
    if (!confirm(`Delete the loan from ${loan.lenderName}? Its whole repayment schedule will be deleted too.`)) {
      return;
    }
    this.error.set('');
    this.loanService.remove(loan.id).subscribe({
      next: () => {
        this.message.set(`Loan from ${loan.lenderName} deleted.`);
        this.load();
        this.loadOverview();
      },
      error: (err) => this.error.set(errorMessage(err)),
    });
  }
}
