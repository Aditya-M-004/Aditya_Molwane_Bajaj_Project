import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../core/auth.service';
import { errorMessage } from '../core/http-error';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="auth-shell">
      <aside class="auth-hero">
        <div class="auth-hero-inner">
          <span class="brand-mark big">₹</span>
          <h1>Know exactly<br />what you owe.</h1>
          <p>Create a free customer account and add your first loan in under a minute.</p>
          <div class="hero-cards" aria-hidden="true">
            <div class="float-card c1"><small>Outstanding</small><strong>₹24.4 L</strong></div>
            <div class="float-card c2"><small>Months saved</small><strong class="good">2</strong></div>
            <div class="float-card c3"><small>Next EMI</small><strong>15 Dec</strong></div>
          </div>
        </div>
      </aside>
      <section class="auth-panel">
        <div class="auth-form fade-up">
      <h2 class="auth-title">Create an account</h2>

      @if (error()) {
        <div class="alert alert-error" role="alert">{{ error() }}</div>
      }

      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="field">
          <label for="fullName">Full name</label>
          <input id="fullName" type="text" formControlName="fullName" autocomplete="name" />
          @if (form.controls.fullName.touched && form.controls.fullName.invalid) {
            <small class="error-text">Full name is required.</small>
          }
        </div>
        <div class="field">
          <label for="username">Username</label>
          <input id="username" type="text" formControlName="username" autocomplete="username" />
          @if (form.controls.username.touched && form.controls.username.invalid) {
            <small class="error-text">3 to 30 characters: letters, digits, dot, underscore or hyphen.</small>
          }
        </div>
        <div class="field">
          <label for="password">Password</label>
          <input id="password" type="password" formControlName="password" autocomplete="new-password" />
          @if (form.controls.password.touched && form.controls.password.invalid) {
            <small class="error-text">Password must be at least 6 characters.</small>
          }
        </div>
        <button type="submit" class="btn btn-primary btn-block" [disabled]="loading()">
          {{ loading() ? 'Creating account...' : 'Register' }}
        </button>
      </form>

      <p class="muted">Already registered? <a routerLink="/login">Log in</a></p>
        </div>
      </section>
    </div>
  `,
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly loading = signal(false);
  protected readonly error = signal('');

  protected readonly form = new FormGroup({
    fullName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(100)] }),
    username: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(3), Validators.maxLength(30), Validators.pattern(/^[A-Za-z0-9_.-]+$/)],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(6), Validators.maxLength(72)],
    }),
  });

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');

    this.auth.register(this.form.getRawValue()).subscribe({
      next: () => this.router.navigateByUrl(this.auth.homeUrl()),
      error: (err) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }
}
