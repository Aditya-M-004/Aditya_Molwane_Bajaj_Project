import { Routes } from '@angular/router';

import { AdminBanksComponent } from './admin/admin-banks.component';
import { AdminCustomersComponent } from './admin/admin-customers.component';
import { AdminDashboardComponent } from './admin/admin-dashboard.component';
import { AdminLoansComponent } from './admin/admin-loans.component';
import { LoginComponent } from './auth/login.component';
import { RegisterComponent } from './auth/register.component';
import { adminGuard, authGuard, customerGuard } from './core/auth.guard';
import { LoanDetailComponent } from './loans/loan-detail.component';
import { LoanFormComponent } from './loans/loan-form.component';
import { LoanListComponent } from './loans/loan-list.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'loans' },
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },

  // Customer pages (admins are sent to /admin)
  { path: 'loans', component: LoanListComponent, canActivate: [customerGuard] },
  { path: 'loans/new', component: LoanFormComponent, canActivate: [customerGuard] },
  { path: 'loans/:id/edit', component: LoanFormComponent, canActivate: [customerGuard] },
  { path: 'loans/:id', component: LoanDetailComponent, canActivate: [authGuard] },

  // Admin pages (read-only portfolio views plus the bank catalogue)
  { path: 'admin', component: AdminDashboardComponent, canActivate: [adminGuard] },
  { path: 'admin/loans', component: AdminLoansComponent, canActivate: [adminGuard] },
  { path: 'admin/loans/:id', component: LoanDetailComponent, canActivate: [adminGuard], data: { admin: true } },
  { path: 'admin/customers', component: AdminCustomersComponent, canActivate: [adminGuard] },
  { path: 'admin/banks', component: AdminBanksComponent, canActivate: [adminGuard] },

  { path: '**', redirectTo: 'loans' },
];
