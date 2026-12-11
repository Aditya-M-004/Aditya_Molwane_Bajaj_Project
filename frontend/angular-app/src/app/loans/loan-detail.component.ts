import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { AdminService } from '../core/admin.service';
import { errorMessage } from '../core/http-error';
import { LoanService } from '../core/loan.service';
import { LOAN_TYPE_META, LoanDetail, PrepaymentResult } from '../core/models';
import { BalanceChartComponent } from '../shared/balance-chart.component';
import { CountUpComponent } from '../shared/count-up.component';
import { DonutChartComponent, DonutSlice } from '../shared/donut-chart.component';
import { ProgressRingComponent } from '../shared/progress-ring.component';

type ScheduleFilter = 'ALL' | 'PENDING' | 'PAID';

@Component({
  selector: 'app-loan-detail',
  standalone: true,
  imports: [
    RouterLink,
    ReactiveFormsModule,
    CurrencyPipe,
    DatePipe,
    CountUpComponent,
    DonutChartComponent,
    ProgressRingComponent,
    BalanceChartComponent,
  ],
  template: `
    <div class="page-head">
      <a [routerLink]="isAdmin ? '/admin/loans' : '/loans'" class="btn btn-secondary btn-sm">← Back</a>
      @if (detail(); as d) {
        @if (!isAdmin) {
          <a [routerLink]="['/loans', d.loan.id, 'edit']" class="btn btn-secondary">Edit loan</a>
        }
      }
    </div>

    @if (error()) {
      <div class="alert alert-error" role="alert">{{ error() }}</div>
    }
    @if (message()) {
      <div class="alert alert-success" role="status">{{ message() }}</div>
    }
    @if (loading()) {
      <div class="skeleton tall"></div>
    }

    @if (detail(); as d) {
      <section class="hero detail-hero fade-up">
        <div class="detail-title">
          <span class="type-bubble lg" [style.--c]="meta[d.loan.loanType].color">{{ meta[d.loan.loanType].icon }}</span>
          <div>
            <p class="eyebrow">
              {{ meta[d.loan.loanType].label }} loan
              @if (isAdmin && ownerName()) {
                · {{ ownerName() }}
              }
            </p>
            <h1>{{ d.loan.lenderName }}</h1>
            <p class="hero-sub">
              {{ d.loan.annualInterestRate }}% p.a. · {{ d.loan.tenureMonths }} months · started
              {{ d.loan.startDate | date: 'dd MMM yyyy' }}
            </p>
          </div>
        </div>
        <div class="detail-ring">
          <app-progress-ring [percent]="percentPaid()" [size]="96" />
          <span class="badge" [class.badge-ok]="d.loan.status === 'ACTIVE'" [class.badge-muted]="d.loan.status === 'CLOSED'">
            {{ d.loan.status }}
          </span>
        </div>
      </section>

      <div class="grid grid-4 kpis">
        <div class="card kpi fade-up">
          <span class="kpi-icon" style="--c: #6366f1">📅</span>
          <span class="muted">Monthly EMI</span>
          <strong><app-count-up [value]="d.loan.emiAmount" kind="currency" [decimals]="2" /></strong>
        </div>
        <div class="card kpi fade-up d1">
          <span class="kpi-icon" style="--c: #0ea5e9">💰</span>
          <span class="muted">Outstanding principal</span>
          <strong><app-count-up [value]="d.loan.outstandingPrincipal" kind="currency" /></strong>
        </div>
        <div class="card kpi fade-up d2">
          <span class="kpi-icon" style="--c: #f59e0b">📈</span>
          <span class="muted">Total interest</span>
          <strong><app-count-up [value]="d.totalInterest" kind="currency" /></strong>
        </div>
        <div class="card kpi fade-up d3">
          <span class="kpi-icon" style="--c: #10b981">✅</span>
          <span class="muted">Installments paid</span>
          <strong>{{ d.loan.paidInstallments }} / {{ d.loan.tenureMonths }}</strong>
        </div>
      </div>

      @if (nextPending(); as next) {
        @if (!isAdmin && d.loan.status === 'ACTIVE') {
          <div class="card next-emi fade-up">
            <div>
              <p class="eyebrow">Next EMI</p>
              <strong class="next-amount">{{ next.emiAmount | currency: 'INR' : 'symbol' : '1.2-2' }}</strong>
              <span class="muted"> · installment {{ next.installmentNo }} · due {{ next.dueDate | date: 'dd MMM yyyy' }}</span>
            </div>
            <button type="button" class="btn btn-primary" [disabled]="paying()" (click)="pay(next.installmentNo)">
              {{ paying() ? 'Saving...' : 'Mark as paid' }}
            </button>
          </div>
        }
      }

      <div class="split">
        <div class="card fade-up">
          <h2>Where your money goes</h2>
          <app-donut-chart
            title="Principal versus interest"
            [slices]="costSlices()"
            [centerValue]="totalPayableText()"
            centerLabel="total payable"
          />
        </div>
        <div class="card fade-up d1">
          <h2>Balance over time</h2>
          <p class="muted"><small>Hover the chart to inspect any month. The solid line is what you have already paid off.</small></p>
          <app-balance-chart [installments]="d.installments" />
        </div>
      </div>

      @if (!isAdmin && d.loan.status === 'ACTIVE') {
        <div class="card fade-up">
          <h2>Prepayment simulator</h2>
          <p class="muted">
            What if you pay an extra lump sum now and keep the same EMI? The loan finishes sooner and you pay less interest.
          </p>
          <div class="inline-form">
            <input type="number" min="1" step="any" placeholder="Extra amount (₹)" [formControl]="extra" (keyup.enter)="simulate()" />
            <button type="button" class="btn btn-primary" [disabled]="simulating()" (click)="simulate()">
              {{ simulating() ? 'Calculating...' : 'Simulate' }}
            </button>
          </div>
          <input
            class="slider"
            type="range"
            min="0"
            [max]="d.loan.outstandingPrincipal"
            [step]="sliderStep()"
            [value]="extra.value ?? 0"
            aria-label="Extra payment amount"
            (input)="onSlider($any($event.target).value)"
            (change)="simulate()"
          />
          @if (extra.touched && extra.invalid) {
            <small class="error-text">Enter an extra amount of at least 1.</small>
          }
          @if (simulationError()) {
            <div class="alert alert-error" role="alert">{{ simulationError() }}</div>
          }
          @if (result(); as r) {
            <div class="compare fade-up">
              <div class="compare-row">
                <span class="compare-label">Months left</span>
                <div class="compare-bars">
                  <div class="bar before" [style.width.%]="100"><span>Now: {{ r.remainingMonthsBefore }}</span></div>
                  <div class="bar after" [style.width.%]="monthsPct(r)"><span>With extra: {{ r.remainingMonthsAfter }}</span></div>
                </div>
              </div>
              <div class="compare-row">
                <span class="compare-label">Interest still to pay</span>
                <div class="compare-bars">
                  <div class="bar before" [style.width.%]="100">
                    <span>Now: {{ r.interestBefore | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
                  </div>
                  <div class="bar after" [style.width.%]="interestPct(r)">
                    <span>With extra: {{ r.interestAfter | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
                  </div>
                </div>
              </div>
              <p class="savings">
                🎉 You would save <strong>{{ r.interestSaved | currency: 'INR' : 'symbol' : '1.0-0' }}</strong> in interest and finish
                <strong>{{ r.monthsSaved }}</strong> month{{ r.monthsSaved === 1 ? '' : 's' }} earlier.
              </p>
            </div>
          }
        </div>
      }

      <div class="card fade-up">
        <div class="card-head">
          <h2>Repayment schedule</h2>
          <div class="chips" role="group" aria-label="Schedule filter">
            <button type="button" class="chip" [class.active]="scheduleFilter() === 'ALL'" (click)="scheduleFilter.set('ALL')">All</button>
            <button type="button" class="chip" [class.active]="scheduleFilter() === 'PENDING'" (click)="scheduleFilter.set('PENDING')">Pending</button>
            <button type="button" class="chip" [class.active]="scheduleFilter() === 'PAID'" (click)="scheduleFilter.set('PAID')">Paid</button>
          </div>
        </div>
        <div class="table-wrap tall-scroll">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Due date</th>
                <th>EMI</th>
                <th>Principal</th>
                <th>Interest</th>
                <th>Balance after</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (row of visibleRows(); track row.installmentNo) {
                <tr [class.paid]="row.status === 'PAID'" [class.next]="row.installmentNo === nextPendingNo()">
                  <td>{{ row.installmentNo }}</td>
                  <td>{{ row.dueDate | date: 'dd MMM yyyy' }}</td>
                  <td>{{ row.emiAmount | currency: 'INR' : 'symbol' : '1.2-2' }}</td>
                  <td>{{ row.principalComponent | currency: 'INR' : 'symbol' : '1.2-2' }}</td>
                  <td>{{ row.interestComponent | currency: 'INR' : 'symbol' : '1.2-2' }}</td>
                  <td>{{ row.balanceAfter | currency: 'INR' : 'symbol' : '1.2-2' }}</td>
                  <td>
                    @if (row.status === 'PAID') {
                      <span class="badge badge-ok">Paid {{ row.paidDate | date: 'dd MMM' }}</span>
                    } @else {
                      <span class="badge badge-warn">Pending</span>
                    }
                  </td>
                  <td>
                    @if (!isAdmin && row.installmentNo === nextPendingNo()) {
                      <button type="button" class="btn btn-primary btn-sm" [disabled]="paying()" (click)="pay(row.installmentNo)">
                        Mark paid
                      </button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }
  `,
})
export class LoanDetailComponent implements OnInit {
  private readonly loanService = inject(LoanService);
  private readonly adminService = inject(AdminService);
  private readonly route = inject(ActivatedRoute);

  /** True on /admin/loans/:id: a read-only view (no paying, editing or simulating). */
  protected readonly isAdmin = this.route.snapshot.data['admin'] === true;
  protected readonly meta = LOAN_TYPE_META;

  protected readonly detail = signal<LoanDetail | null>(null);
  protected readonly ownerName = signal('');
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly message = signal('');
  protected readonly paying = signal(false);
  protected readonly scheduleFilter = signal<ScheduleFilter>('ALL');

  protected readonly extra = new FormControl<number | null>(null, [Validators.required, Validators.min(1)]);
  protected readonly simulating = signal(false);
  protected readonly simulationError = signal('');
  protected readonly result = signal<PrepaymentResult | null>(null);

  /** Installments must be paid in order, so only the first pending one can be marked paid. */
  protected readonly nextPending = computed(() => this.detail()?.installments.find((i) => i.status === 'PENDING') ?? null);
  protected readonly nextPendingNo = computed(() => this.nextPending()?.installmentNo ?? null);

  protected readonly percentPaid = computed(() => {
    const loan = this.detail()?.loan;
    return loan && loan.tenureMonths > 0 ? (loan.paidInstallments / loan.tenureMonths) * 100 : 0;
  });

  protected readonly costSlices = computed<DonutSlice[]>(() => {
    const d = this.detail();
    if (!d) {
      return [];
    }
    return [
      { label: 'Principal', value: d.loan.principal, color: '#6366f1' },
      { label: 'Interest', value: d.totalInterest, color: '#f59e0b' },
    ];
  });

  protected readonly totalPayableText = computed(() => {
    const total = this.detail()?.totalPayable ?? 0;
    if (total >= 10000000) {
      return `₹${(total / 10000000).toFixed(2)} Cr`;
    }
    if (total >= 100000) {
      return `₹${(total / 100000).toFixed(1)} L`;
    }
    return `₹${Math.round(total).toLocaleString('en-IN')}`;
  });

  protected readonly visibleRows = computed(() => {
    const rows = this.detail()?.installments ?? [];
    const f = this.scheduleFilter();
    return f === 'ALL' ? rows : rows.filter((r) => r.status === f);
  });

  private loanId = 0;

  ngOnInit(): void {
    this.loanId = Number(this.route.snapshot.paramMap.get('id'));
    if (this.isAdmin) {
      this.adminService.loan(this.loanId).subscribe({
        next: (r) => {
          this.detail.set(r.detail);
          this.loading.set(false);
          this.adminService.users().subscribe({
            next: (users) => this.ownerName.set(users.find((u) => u.id === r.userId)?.fullName ?? `User ${r.userId}`),
            error: () => this.ownerName.set(`User ${r.userId}`),
          });
        },
        error: (err) => {
          this.error.set(errorMessage(err));
          this.loading.set(false);
        },
      });
      return;
    }
    this.loanService.get(this.loanId).subscribe({
      next: (d) => {
        this.detail.set(d);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected sliderStep(): number {
    const outstanding = this.detail()?.loan.outstandingPrincipal ?? 0;
    return outstanding > 1000000 ? 10000 : outstanding > 100000 ? 1000 : 100;
  }

  protected onSlider(value: string): void {
    this.extra.setValue(Number(value) > 0 ? Number(value) : null);
    this.extra.markAsTouched();
  }

  protected monthsPct(r: PrepaymentResult): number {
    return r.remainingMonthsBefore > 0 ? Math.max(4, (r.remainingMonthsAfter / r.remainingMonthsBefore) * 100) : 100;
  }

  protected interestPct(r: PrepaymentResult): number {
    return r.interestBefore > 0 ? Math.max(4, (r.interestAfter / r.interestBefore) * 100) : 100;
  }

  protected pay(installmentNo: number): void {
    this.paying.set(true);
    this.error.set('');
    this.message.set('');
    this.loanService.payInstallment(this.loanId, installmentNo).subscribe({
      next: (d) => {
        this.detail.set(d);
        this.result.set(null);
        this.message.set(`Installment ${installmentNo} marked as paid.`);
        this.paying.set(false);
      },
      error: (err) => {
        this.error.set(errorMessage(err));
        this.paying.set(false);
      },
    });
  }

  protected simulate(): void {
    if (this.extra.invalid) {
      this.extra.markAsTouched();
      return;
    }
    this.simulating.set(true);
    this.simulationError.set('');
    this.result.set(null);
    this.loanService.simulatePrepayment(this.loanId, Number(this.extra.value)).subscribe({
      next: (r) => {
        this.result.set(r);
        this.simulating.set(false);
      },
      error: (err) => {
        this.simulationError.set(errorMessage(err));
        this.simulating.set(false);
      },
    });
  }
}
