import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';

import { API_BASE_URL } from './api.config';
import { AuthService } from './auth.service';

/** Adds the JWT to every API call, and logs the user out when the token is rejected. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.token();
  const isApiCall = req.url.startsWith(API_BASE_URL);
  // Only login and register are public; other /auth calls (the admin user list) need the token.
  const isAuthCall =
    req.url === `${API_BASE_URL}/auth/login` || req.url === `${API_BASE_URL}/auth/register`;

  const outgoing =
    token && isApiCall && !isAuthCall ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(outgoing).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && isApiCall && !isAuthCall) {
        auth.logout();
      }
      return throwError(() => err);
    }),
  );
};
