package com.loanmanager.loan.dto;

import java.math.BigDecimal;

/** What-if result: pay an extra lump sum now and keep the same EMI, so the loan ends sooner. */
public record PrepaymentResponse(
        BigDecimal outstandingBefore,
        BigDecimal extraPayment,
        BigDecimal outstandingAfter,
        int remainingMonthsBefore,
        int remainingMonthsAfter,
        int monthsSaved,
        BigDecimal interestBefore,
        BigDecimal interestAfter,
        BigDecimal interestSaved) {
}
