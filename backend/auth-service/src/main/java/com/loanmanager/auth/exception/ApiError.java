package com.loanmanager.auth.exception;

import java.time.Instant;
import java.util.Map;

/** Standard error body returned by every failing request. */
public record ApiError(Instant timestamp, int status, String error, String message,
                       Map<String, String> fieldErrors) {
}
