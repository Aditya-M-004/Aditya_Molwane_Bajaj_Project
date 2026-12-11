package com.loanmanager.loan.service;

import com.loanmanager.loan.calc.EmiCalculator;
import com.loanmanager.loan.calc.EmiCalculator.ScheduleRow;
import com.loanmanager.loan.dto.AdminLoanResponse;
import com.loanmanager.loan.dto.AdminSummaryResponse;
import com.loanmanager.loan.exception.ResourceNotFoundException;
import com.loanmanager.loan.model.Installment;
import com.loanmanager.loan.model.InstallmentStatus;
import com.loanmanager.loan.model.Loan;
import com.loanmanager.loan.model.LoanStatus;
import com.loanmanager.loan.model.LoanType;
import com.loanmanager.loan.repository.LoanRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminServiceTest {

    @Mock
    private LoanRepository loans;

    private AdminService service;

    @BeforeEach
    void setUp() {
        service = new AdminService(loans, new LoanService(loans));
    }

    /** 100000 at 12% over 12 months, starting 2020 so every installment is long overdue. */
    private Loan loan(long id, long userId, String lender, LoanType type, LoanStatus status) {
        Loan loan = new Loan();
        loan.setId(id);
        loan.setUserId(userId);
        loan.setLenderName(lender);
        loan.setLoanType(type);
        loan.setPrincipal(new BigDecimal("100000.00"));
        loan.setAnnualInterestRate(new BigDecimal("12.00"));
        loan.setTenureMonths(12);
        loan.setStartDate(LocalDate.of(2020, 1, 15));
        loan.setEmiAmount(EmiCalculator.calculateEmi(loan.getPrincipal(), loan.getAnnualInterestRate(), 12));
        loan.setStatus(status);
        for (ScheduleRow row : EmiCalculator.buildSchedule(loan.getPrincipal(), loan.getAnnualInterestRate(),
                12, loan.getStartDate())) {
            Installment i = new Installment();
            i.setInstallmentNo(row.installmentNo());
            i.setDueDate(row.dueDate());
            i.setEmiAmount(row.emiAmount());
            i.setPrincipalComponent(row.principalComponent());
            i.setInterestComponent(row.interestComponent());
            i.setBalanceAfter(row.balanceAfter());
            i.setStatus(status == LoanStatus.CLOSED ? InstallmentStatus.PAID : InstallmentStatus.PENDING);
            loan.addInstallment(i);
        }
        return loan;
    }

    @Test
    void listFiltersByUserAndLender() {
        when(loans.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(
                loan(1, 10, "Alpha Bank", LoanType.HOME, LoanStatus.ACTIVE),
                loan(2, 11, "Beta Finance", LoanType.CAR, LoanStatus.ACTIVE),
                loan(3, 10, "Beta Finance", LoanType.CAR, LoanStatus.CLOSED)));

        List<AdminLoanResponse> byUser = service.list(null, null, null, 10L);
        List<AdminLoanResponse> byLender = service.list("beta", null, null, null);
        List<AdminLoanResponse> closedOnly = service.list(null, LoanStatus.CLOSED, null, null);

        assertEquals(2, byUser.size());
        assertEquals(2, byLender.size());
        assertEquals(1, closedOnly.size());
        assertEquals(10L, closedOnly.get(0).userId());
    }

    @Test
    void summaryCountsPortfolioAndOverdue() {
        when(loans.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(
                loan(1, 10, "Alpha Bank", LoanType.HOME, LoanStatus.ACTIVE),
                loan(2, 11, "Alpha Bank", LoanType.HOME, LoanStatus.ACTIVE),
                loan(3, 10, "Beta Finance", LoanType.CAR, LoanStatus.CLOSED)));

        AdminSummaryResponse s = service.summary();

        assertEquals(3, s.totalLoans());
        assertEquals(2, s.activeLoans());
        assertEquals(1, s.closedLoans());
        assertEquals(2, s.customersWithLoans());
        assertEquals(new BigDecimal("300000.00"), s.totalDisbursed());
        assertEquals(new BigDecimal("200000.00"), s.totalOutstanding());
        // two active loans, 12 pending installments each, all due in 2020
        assertEquals(24, s.overdueInstallments());
        assertEquals(2, s.byType().size());
        assertEquals("Alpha Bank", s.byLender().get(0).label());
        assertEquals(2, s.byLender().get(0).loans());
    }

    @Test
    void getUnknownLoanIsNotFound() {
        when(loans.findById(99L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.get(99L));
    }
}
