package com.loanmanager.loan.dto;

import java.math.BigDecimal;
import java.util.List;

public record LoanDetailResponse(
        LoanResponse loan,
        List<InstallmentResponse> installments,
        BigDecimal totalInterest,
        BigDecimal totalPayable) {
}
