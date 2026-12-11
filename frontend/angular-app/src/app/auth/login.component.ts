import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../core/auth.service';
import { errorMessage } from '../core/http-error';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="auth-shell">
      <aside class="auth-hero">
        <div class="auth-hero-inner">
          <span class="brand-mark big">₹</span>
          <h1>Every loan.<br />One calm dashboard.</h1>
          <p>Track EMIs, see what you still owe, and find out how much an extra payment really saves.</p>
          <div class="hero-cards" aria-hidden="true">
            <div class="float-card c1"><small>Monthly EMI</small><strong>₹10,661</strong></div>
            <div class="float-card c2"><small>Interest saved</small><strong class="good">₹2,355</strong></div>
            <div class="float-card c3"><small>Paid</small><strong>62%</strong></div>
          </div>
        </div>
      </aside>

      <section class="auth-panel">
        <div class="auth-form fade-up">
          <h2 class="auth-title">Welcome back</h2>
          <p class="muted">Log in to manage your loans.</p>

          @if (error()) {
            <div class="alert alert-error" role="alert">{{ error() }}</div>
          }

          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <div class="field">
              <label for="username">Username</label>
              <input id="username" type="text" formControlName="username" autocomplete="username" />
              @if (form.controls.username.touched && form.controls.username.invalid) {
                <small class="error-text">Username is required.</small>
              }
            </div>
            <div class="field">
              <label for="password">Password</label>
              <input id="password" type="password" formControlName="password" autocomplete="current-password" />
              @if (form.controls.password.touched && form.controls.password.invalid) {
                <small class="error-text">Password is required.</small>
              }
            </div>
            <button type="submit" class="btn btn-primary btn-block" [disabled]="loading()">
              {{ loading() ? 'Logging in...' : 'Log in' }}
            </button>
          </form>

          <div class="demo-box">
            <small class="muted">Demo accounts for local testing (tap to fill)</small>
            <div class="chips">
              <button type="button" class="chip" (click)="fill('demo', 'Demo@123')">👤 Customer: demo</button>
              <button type="button" class="chip" (click)="fill('admin', 'Admin@123')">🛡️ Admin: admin</button>
            </div>
          </div>

          <p class="muted">New here? <a routerLink="/register">Create an account</a></p>
        </div>
      </section>
    </div>
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly loading = signal(false);
  protected readonly error = signal('');

  protected readonly form = new FormGroup({
    username: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  protected fill(username: string, password: string): void {
    this.form.setValue({ username, password });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');

    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => this.router.navigateByUrl(this.auth.homeUrl()),
      error: (err) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }
}
