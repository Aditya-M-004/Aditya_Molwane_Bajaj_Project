package com.loanmanager.loan.dto;

import com.loanmanager.loan.model.LoanStatus;
import com.loanmanager.loan.model.LoanType;

import java.math.BigDecimal;
import java.time.LocalDate;

public record LoanResponse(
        Long id,
        String lenderName,
        LoanType loanType,
        BigDecimal principal,
        BigDecimal annualInterestRate,
        int tenureMonths,
        LocalDate startDate,
        BigDecimal emiAmount,
        LoanStatus status,
        int paidInstallments,
        BigDecimal outstandingPrincipal,
        LocalDate nextDueDate) {
}
