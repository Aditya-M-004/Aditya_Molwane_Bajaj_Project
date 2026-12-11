import { HttpErrorResponse } from '@angular/common/http';

/** Turns any failed HTTP call into one readable message for the UI. */
export function errorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return 'Cannot reach the server. Check that the API gateway is running on port 8080.';
    }
    const body = err.error as { message?: string; fieldErrors?: Record<string, string> } | null;
    if (body?.fieldErrors && Object.keys(body.fieldErrors).length > 0) {
      return Object.values(body.fieldErrors).join(' ');
    }
    if (body?.message) {
      return body.message;
    }
    if (err.status === 503) {
      return 'The service is not available yet. Wait a few seconds and try again.';
    }
    return `Request failed (${err.status})`;
  }
  return 'Something went wrong. Please try again.';
}
