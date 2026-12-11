package com.loanmanager.loan.dto;

/** A loan together with the id of its owner (admin views only). */
public record AdminLoanResponse(Long userId, LoanResponse loan) {
}
