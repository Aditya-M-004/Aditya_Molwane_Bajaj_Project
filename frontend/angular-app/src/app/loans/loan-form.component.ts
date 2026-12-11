import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { BankService } from '../core/bank.service';
import { errorMessage } from '../core/http-error';
import { LoanService } from '../core/loan.service';
import { Bank, LOAN_TYPES, LOAN_TYPE_META, LoanRequest, LoanType } from '../core/models';

type FieldName = 'lenderName' | 'loanType' | 'principal' | 'annualInterestRate' | 'tenureMonths' | 'startDate';

@Component({
  selector: 'app-loan-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, CurrencyPipe],
  template: `
    <div class="page-head">
      <div>
        <p class="eyebrow">{{ editId() ? 'Update details' : 'New loan' }}</p>
        <h1>{{ editId() ? 'Edit loan' : 'Add a loan' }}</h1>
      </div>
      <a routerLink="/loans" class="btn btn-secondary">Back to loans</a>
    </div>

    @if (error()) {
      <div class="alert alert-error" role="alert">{{ error() }}</div>
    }

    <div class="form-layout">
      <form class="card fade-up" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <h2>What kind of loan is it?</h2>
        <div class="type-cards" role="radiogroup" aria-label="Loan type">
          @for (t of loanTypes; track t) {
            <button
              type="button"
              class="type-card"
              role="radio"
              [attr.aria-checked]="formValue().loanType === t"
              [class.active]="formValue().loanType === t"
              [style.--c]="meta[t].color"
              (click)="form.controls.loanType.setValue(t)"
            >
              <span class="type-card-icon">{{ meta[t].icon }}</span>
              <span>{{ meta[t].label }}</span>
            </button>
          }
        </div>

        <div class="grid grid-2">
          <div class="field">
            <label for="bank">Lender</label>
            <select id="bank" (change)="onBankChange($any($event.target).value)">
              <option value="" [selected]="selectedBank() === ''">Choose a bank…</option>
              @for (b of banks(); track b.id) {
                <option [value]="b.id" [selected]="selectedBank() === '' + b.id">
                  {{ b.name }} · from {{ b.baseRate }}%
                </option>
              }
              <option value="other" [selected]="selectedBank() === 'other'">Other lender…</option>
            </select>
          </div>

          @if (selectedBank() === 'other') {
            <div class="field">
              <label for="lenderName">Lender name</label>
              <input id="lenderName" type="text" formControlName="lenderName" placeholder="e.g. Family friend" />
            </div>
          }
        </div>
        @if (invalid('lenderName')) {
          <small class="error-text">Choose a bank, or enter a lender name (max 100 characters).</small>
        }

        <div class="grid grid-2 spaced">
          <div class="field">
            <label for="principal">Loan amount (₹)</label>
            <input id="principal" type="number" min="1" step="any" formControlName="principal" placeholder="e.g. 500000" />
            @if (invalid('principal')) {
              <small class="error-text">Enter an amount of at least 1.</small>
            }
          </div>

          <div class="field">
            <label for="annualInterestRate">Interest rate (% per year)</label>
            <input id="annualInterestRate" type="number" min="0" max="50" step="any" formControlName="annualInterestRate" />
            @if (invalid('annualInterestRate')) {
              <small class="error-text">Enter a rate from 0 to 50.</small>
            }
          </div>

          <div class="field">
            <label for="tenureMonths">Tenure (months)</label>
            <input id="tenureMonths" type="number" min="1" max="480" step="1" formControlName="tenureMonths" />
            <div class="chips tight">
              @for (m of tenureShortcuts; track m) {
                <button type="button" class="chip" (click)="form.controls.tenureMonths.setValue(m)">
                  {{ m % 12 === 0 ? m / 12 + 'y' : m + 'm' }}
                </button>
              }
            </div>
            @if (invalid('tenureMonths')) {
              <small class="error-text">Enter a whole number from 1 to 480.</small>
            }
          </div>

          <div class="field">
            <label for="startDate">Start date</label>
            <input id="startDate" type="date" formControlName="startDate" />
            @if (invalid('startDate')) {
              <small class="error-text">Start date is required. The first EMI falls due one month later.</small>
            }
          </div>
        </div>

        <div class="form-actions">
          <button type="submit" class="btn btn-primary" [disabled]="saving()">
            {{ saving() ? 'Saving...' : editId() ? 'Save changes' : 'Create loan' }}
          </button>
          <a routerLink="/loans" class="btn btn-secondary">Cancel</a>
        </div>
      </form>

      <aside class="card preview-card fade-up d1">
        <h2>Live estimate</h2>
        @if (preview(); as p) {
          <p class="preview-emi">{{ p.emi | currency: 'INR' : 'symbol' : '1.2-2' }}<small> / month</small></p>
          <div class="split-bar" aria-hidden="true">
            <span class="split-principal" [style.width.%]="100 - p.interestPct"></span>
            <span class="split-interest" [style.width.%]="p.interestPct"></span>
          </div>
          <div class="split-legend">
            <span><i class="dot" style="background: #6366f1"></i> Principal {{ p.principal | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
            <span><i class="dot" style="background: #f59e0b"></i> Interest {{ p.interest | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
          </div>
          <p class="muted">
            Total you will repay: <strong>{{ p.total | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
          </p>
          <p class="muted"><small>An estimate. The server calculates the exact schedule when you save.</small></p>
        } @else {
          <p class="muted">Fill in the amount, rate and tenure to see your EMI and how much interest you will pay.</p>
        }
      </aside>
    </div>
  `,
})
export class LoanFormComponent implements OnInit {
  private readonly loanService = inject(LoanService);
  private readonly bankService = inject(BankService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly loanTypes = LOAN_TYPES;
  protected readonly meta = LOAN_TYPE_META;
  protected readonly tenureShortcuts = [12, 24, 36, 60, 120, 240];

  protected readonly editId = signal<number | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly banks = signal<Bank[]>([]);
  /** '' = nothing chosen, a bank id as text, or 'other' for a free-text lender. */
  protected readonly selectedBank = signal('');

  protected readonly form = new FormGroup({
    lenderName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(100)] }),
    loanType: new FormControl<LoanType>('PERSONAL', { nonNullable: true }),
    principal: new FormControl<number | null>(null, [Validators.required, Validators.min(1)]),
    annualInterestRate: new FormControl<number | null>(null, [Validators.required, Validators.min(0), Validators.max(50)]),
    tenureMonths: new FormControl<number | null>(null, [Validators.required, Validators.min(1), Validators.max(480)]),
    startDate: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  protected readonly formValue = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  /** Live estimate: EMI = P * r * (1 + r)^n / ((1 + r)^n - 1), with r = annual rate / 1200. */
  protected readonly preview = computed<{ emi: number; principal: number; interest: number; total: number; interestPct: number } | null>(() => {
    const v = this.formValue();
    const p = Number(v.principal);
    const rate = Number(v.annualInterestRate);
    const n = Number(v.tenureMonths);
    if (v.principal == null || v.annualInterestRate == null || v.tenureMonths == null) {
      return null;
    }
    if (!(p > 0) || !(rate >= 0) || !(n >= 1)) {
      return null;
    }
    let emi: number;
    if (rate === 0) {
      emi = p / n;
    } else {
      const r = rate / 1200;
      const growth = Math.pow(1 + r, n);
      emi = (p * r * growth) / (growth - 1);
    }
    const total = emi * n;
    const interest = Math.max(0, total - p);
    return { emi, principal: p, interest, total, interestPct: total > 0 ? (interest / total) * 100 : 0 };
  });

  ngOnInit(): void {
    this.bankService.list().subscribe({
      next: (banks) => {
        this.banks.set(banks);
        this.syncSelectedBank();
      },
      error: () => this.selectedBank.set('other'), // catalogue unavailable: allow typing a lender
    });

    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      return;
    }
    this.editId.set(Number(id));
    this.loanService.get(Number(id)).subscribe({
      next: (detail) => {
        const loan = detail.loan;
        this.form.patchValue({
          lenderName: loan.lenderName,
          loanType: loan.loanType,
          principal: loan.principal,
          annualInterestRate: loan.annualInterestRate,
          tenureMonths: loan.tenureMonths,
          startDate: loan.startDate,
        });
        this.syncSelectedBank();
      },
      error: (err) => this.error.set(errorMessage(err)),
    });
  }

  /** Picks the dropdown entry that matches the lender name already in the form (edit mode). */
  private syncSelectedBank(): void {
    const name = this.form.controls.lenderName.value;
    if (!name) {
      return;
    }
    const match = this.banks().find((b) => b.name === name);
    if (match) {
      this.selectedBank.set(String(match.id));
    } else if (this.banks().length > 0) {
      this.selectedBank.set('other');
    }
  }

  protected onBankChange(value: string): void {
    this.selectedBank.set(value);
    if (value === 'other') {
      this.form.controls.lenderName.setValue('');
      return;
    }
    const bank = this.banks().find((b) => String(b.id) === value);
    if (!bank) {
      this.form.controls.lenderName.setValue('');
      return;
    }
    this.form.controls.lenderName.setValue(bank.name);
    // Suggest the bank's base rate, but never overwrite a rate the user already typed.
    if (this.form.controls.annualInterestRate.value == null) {
      this.form.controls.annualInterestRate.setValue(bank.baseRate);
    }
  }

  protected invalid(name: FieldName): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const body: LoanRequest = {
      lenderName: v.lenderName.trim(),
      loanType: v.loanType,
      principal: Number(v.principal),
      annualInterestRate: Number(v.annualInterestRate),
      tenureMonths: Number(v.tenureMonths),
      startDate: v.startDate,
    };

    this.saving.set(true);
    this.error.set('');

    const id = this.editId();
    const request = id ? this.loanService.update(id, body) : this.loanService.create(body);
    request.subscribe({
      next: (detail) => this.router.navigate(['/loans', detail.loan.id]),
      error: (err) => {
        this.error.set(errorMessage(err));
        this.saving.set(false);
      },
    });
  }
}
