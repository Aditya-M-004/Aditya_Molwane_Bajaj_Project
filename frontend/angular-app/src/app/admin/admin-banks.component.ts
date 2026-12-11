import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

import { BankService } from '../core/bank.service';
import { errorMessage } from '../core/http-error';
import { BANK_TYPES, Bank, BankRequest, BankType } from '../core/models';

@Component({
  selector: 'app-admin-banks',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <div class="page-head">
      <div>
        <p class="eyebrow">Administrator</p>
        <h1>Bank catalogue</h1>
      </div>
      <button type="button" class="btn btn-primary" (click)="startAdd()">＋ Add bank</button>
    </div>

    @if (error()) {
      <div class="alert alert-error" role="alert">{{ error() }}</div>
    }
    @if (message()) {
      <div class="alert alert-success" role="status">{{ message() }}</div>
    }

    @if (formOpen()) {
      <form class="card wide fade-up" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <h2>{{ editingId() ? 'Edit bank' : 'Add a bank' }}</h2>
        <div class="grid grid-2">
          <div class="field">
            <label for="name">Name</label>
            <input id="name" type="text" formControlName="name" />
            @if (invalid('name')) {
              <small class="error-text">Name is required (max 100 characters).</small>
            }
          </div>
          <div class="field">
            <label for="shortCode">Short code</label>
            <input id="shortCode" type="text" formControlName="shortCode" placeholder="e.g. NSTR" />
            @if (invalid('shortCode')) {
              <small class="error-text">Short code is required (max 10 characters).</small>
            }
          </div>
          <div class="field">
            <label for="bankType">Type</label>
            <select id="bankType" formControlName="bankType">
              @for (t of bankTypes; track t) {
                <option [value]="t">{{ t }}</option>
              }
            </select>
          </div>
          <div class="field">
            <label for="baseRate">Base interest rate (% per year)</label>
            <input id="baseRate" type="number" min="0" max="50" step="any" formControlName="baseRate" />
            @if (invalid('baseRate')) {
              <small class="error-text">Enter a rate from 0 to 50.</small>
            }
          </div>
        </div>
        <div class="form-actions">
          <button type="submit" class="btn btn-primary" [disabled]="saving()">{{ saving() ? 'Saving...' : 'Save' }}</button>
          <button type="button" class="btn btn-secondary" (click)="cancel()">Cancel</button>
        </div>
      </form>
    }

    <div class="card fade-up">
      @if (loading()) {
        <div class="skeleton tall"></div>
      } @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Bank</th><th>Code</th><th>Type</th><th>Base rate</th><th></th></tr>
            </thead>
            <tbody>
              @for (b of banks(); track b.id) {
                <tr>
                  <td><strong>{{ b.name }}</strong></td>
                  <td><span class="badge badge-muted">{{ b.shortCode }}</span></td>
                  <td>{{ b.bankType }}</td>
                  <td>{{ b.baseRate }}%</td>
                  <td class="actions">
                    <button type="button" class="btn btn-secondary btn-sm" (click)="startEdit(b)">Edit</button>
                    <button type="button" class="btn btn-danger btn-sm" (click)="remove(b)">Delete</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <p class="muted"><small>
          Existing loans keep the lender name they were created with, so editing or deleting a bank here never changes loan history.
        </small></p>
      }
    </div>
  `,
})
export class AdminBanksComponent implements OnInit {
  private readonly bankService = inject(BankService);

  protected readonly bankTypes = BANK_TYPES;
  protected readonly banks = signal<Bank[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly message = signal('');
  protected readonly formOpen = signal(false);
  protected readonly editingId = signal<number | null>(null);

  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(100)] }),
    shortCode: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(10)] }),
    bankType: new FormControl<BankType>('PRIVATE', { nonNullable: true }),
    baseRate: new FormControl<number | null>(null, [Validators.required, Validators.min(0), Validators.max(50)]),
  });

  ngOnInit(): void {
    this.reload();
  }

  protected invalid(name: 'name' | 'shortCode' | 'baseRate'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  protected startAdd(): void {
    this.editingId.set(null);
    this.form.reset({ name: '', shortCode: '', bankType: 'PRIVATE', baseRate: null });
    this.formOpen.set(true);
    this.message.set('');
  }

  protected startEdit(bank: Bank): void {
    this.editingId.set(bank.id);
    this.form.reset({ name: bank.name, shortCode: bank.shortCode, bankType: bank.bankType, baseRate: bank.baseRate });
    this.formOpen.set(true);
    this.message.set('');
  }

  protected cancel(): void {
    this.formOpen.set(false);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const body: BankRequest = {
      name: v.name.trim(),
      shortCode: v.shortCode.trim(),
      bankType: v.bankType,
      baseRate: Number(v.baseRate),
    };
    this.saving.set(true);
    this.error.set('');
    const id = this.editingId();
    const request = id ? this.bankService.update(id, body) : this.bankService.create(body);
    request.subscribe({
      next: (bank) => {
        this.message.set(`${bank.name} saved.`);
        this.saving.set(false);
        this.formOpen.set(false);
        this.reload();
      },
      error: (err) => {
        this.error.set(errorMessage(err));
        this.saving.set(false);
      },
    });
  }

  protected remove(bank: Bank): void {
    if (!confirm(`Delete ${bank.name} from the catalogue? Existing loans keep their lender name.`)) {
      return;
    }
    this.error.set('');
    this.bankService.remove(bank.id).subscribe({
      next: () => {
        this.message.set(`${bank.name} deleted.`);
        this.reload();
      },
      error: (err) => this.error.set(errorMessage(err)),
    });
  }

  private reload(): void {
    this.loading.set(true);
    this.bankService.list().subscribe({
      next: (banks) => {
        this.banks.set(banks);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }
}
