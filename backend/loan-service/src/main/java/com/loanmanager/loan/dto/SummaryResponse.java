package com.loanmanager.loan.dto;

import java.math.BigDecimal;

public record SummaryResponse(
        int activeLoans,
        int closedLoans,
        BigDecimal totalOutstanding,
        BigDecimal totalMonthlyEmi,
        int dueSoonCount) {
}
