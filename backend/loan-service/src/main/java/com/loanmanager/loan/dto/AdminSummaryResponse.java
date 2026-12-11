package com.loanmanager.loan.dto;

import java.math.BigDecimal;
import java.util.List;

/** Portfolio-wide numbers for the admin dashboard. */
public record AdminSummaryResponse(
        int totalLoans,
        int activeLoans,
        int closedLoans,
        int customersWithLoans,
        BigDecimal totalDisbursed,
        BigDecimal totalOutstanding,
        BigDecimal totalMonthlyEmi,
        int overdueInstallments,
        BigDecimal overdueAmount,
        List<Breakdown> byType,
        List<Breakdown> byLender) {

    /** One slice of the portfolio: how many loans and how much is still outstanding. */
    public record Breakdown(String label, int loans, BigDecimal outstanding) {
    }
}
