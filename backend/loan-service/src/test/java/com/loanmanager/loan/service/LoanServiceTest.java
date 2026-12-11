package com.loanmanager.loan.service;

import com.loanmanager.loan.calc.EmiCalculator;
import com.loanmanager.loan.calc.EmiCalculator.ScheduleRow;
import com.loanmanager.loan.dto.LoanDetailResponse;
import com.loanmanager.loan.dto.LoanRequest;
import com.loanmanager.loan.dto.PrepaymentRequest;
import com.loanmanager.loan.dto.PrepaymentResponse;
import com.loanmanager.loan.exception.BadRequestException;
import com.loanmanager.loan.exception.ConflictException;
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
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LoanServiceTest {

    private static final Long USER_ID = 7L;
    private static final Long LOAN_ID = 1L;

    @Mock
    private LoanRepository loans;

    private LoanService service;

    @BeforeEach
    void setUp() {
        service = new LoanService(loans);
    }

    private LoanRequest request(String principal, String rate, int months) {
        return new LoanRequest("Sample Bank", LoanType.PERSONAL, new BigDecimal(principal),
                new BigDecimal(rate), months, LocalDate.of(2026, 10, 15));
    }

    /** A saved loan of 100000 at 12% over 12 months with its full schedule. */
    private Loan existingLoan() {
        Loan loan = new Loan();
        loan.setId(LOAN_ID);
        loan.setUserId(USER_ID);
        loan.setLenderName("Sample Bank");
        loan.setLoanType(LoanType.PERSONAL);
        loan.setPrincipal(new BigDecimal("100000.00"));
        loan.setAnnualInterestRate(new BigDecimal("12.00"));
        loan.setTenureMonths(12);
        loan.setStartDate(LocalDate.of(2026, 10, 15));
        loan.setEmiAmount(EmiCalculator.calculateEmi(loan.getPrincipal(), loan.getAnnualInterestRate(), 12));
        loan.setStatus(LoanStatus.ACTIVE);

        for (ScheduleRow row : EmiCalculator.buildSchedule(loan.getPrincipal(), loan.getAnnualInterestRate(),
                12, loan.getStartDate())) {
            Installment installment = new Installment();
            installment.setInstallmentNo(row.installmentNo());
            installment.setDueDate(row.dueDate());
            installment.setEmiAmount(row.emiAmount());
            installment.setPrincipalComponent(row.principalComponent());
            installment.setInterestComponent(row.interestComponent());
            installment.setBalanceAfter(row.balanceAfter());
            installment.setStatus(InstallmentStatus.PENDING);
            loan.addInstallment(installment);
        }
        return loan;
    }

    private void markPaid(Loan loan, int count) {
        for (int i = 0; i < count; i++) {
            loan.getInstallments().get(i).setStatus(InstallmentStatus.PAID);
            loan.getInstallments().get(i).setPaidDate(LocalDate.of(2026, 11, 20));
        }
    }

    // ---------- create ----------

    @Test
    void createGeneratesOneInstallmentPerMonth() {
        when(loans.save(any(Loan.class))).thenAnswer(invocation -> {
            Loan saved = invocation.getArgument(0);
            saved.setId(LOAN_ID);
            return saved;
        });

        LoanDetailResponse created = service.create(USER_ID, request("100000", "12", 12));

        assertEquals(12, created.installments().size());
        assertEquals(new BigDecimal("8884.88"), created.loan().emiAmount());
        assertEquals(LoanStatus.ACTIVE, created.loan().status());
        assertEquals(new BigDecimal("6618.53"), created.totalInterest());
        assertEquals(new BigDecimal("100000.00"), created.loan().outstandingPrincipal());
    }

    // ---------- read ----------

    @Test
    void getUnknownLoanIsNotFound() {
        when(loans.findByIdAndUserId(99L, USER_ID)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.get(USER_ID, 99L));
    }

    // ---------- pay installment ----------

    @Test
    void payingTheFirstInstallmentMarksItPaid() {
        Loan loan = existingLoan();
        when(loans.findByIdAndUserId(LOAN_ID, USER_ID)).thenReturn(Optional.of(loan));

        LoanDetailResponse result = service.payInstallment(USER_ID, LOAN_ID, 1);

        assertEquals(InstallmentStatus.PAID, result.installments().get(0).status());
        assertNotNull(result.installments().get(0).paidDate());
        assertEquals(InstallmentStatus.PENDING, result.installments().get(1).status());
        assertEquals(1, result.loan().paidInstallments());
        assertEquals(new BigDecimal("92115.12"), result.loan().outstandingPrincipal());
    }

    @Test
    void payingOutOfOrderIsRejected() {
        when(loans.findByIdAndUserId(LOAN_ID, USER_ID)).thenReturn(Optional.of(existingLoan()));

        assertThrows(ConflictException.class, () -> service.payInstallment(USER_ID, LOAN_ID, 2));
    }

    @Test
    void payingTheSameInstallmentTwiceIsRejected() {
        Loan loan = existingLoan();
        markPaid(loan, 1);
        when(loans.findByIdAndUserId(LOAN_ID, USER_ID)).thenReturn(Optional.of(loan));

        assertThrows(ConflictException.class, () -> service.payInstallment(USER_ID, LOAN_ID, 1));
    }

    @Test
    void payingAnUnknownInstallmentIsNotFound() {
        when(loans.findByIdAndUserId(LOAN_ID, USER_ID)).thenReturn(Optional.of(existingLoan()));

        assertThrows(ResourceNotFoundException.class, () -> service.payInstallment(USER_ID, LOAN_ID, 13));
    }

    @Test
    void payingTheLastInstallmentClosesTheLoan() {
        Loan loan = existingLoan();
        markPaid(loan, 11);
        when(loans.findByIdAndUserId(LOAN_ID, USER_ID)).thenReturn(Optional.of(loan));

        LoanDetailResponse result = service.payInstallment(USER_ID, LOAN_ID, 12);

        assertEquals(LoanStatus.CLOSED, result.loan().status());
        assertEquals(new BigDecimal("0.00"), result.loan().outstandingPrincipal());
    }

    // ---------- update ----------

    @Test
    void changingTermsAfterAPaymentIsRejected() {
        Loan loan = existingLoan();
        markPaid(loan, 1);
        when(loans.findByIdAndUserId(LOAN_ID, USER_ID)).thenReturn(Optional.of(loan));

        assertThrows(ConflictException.class,
                () -> service.update(USER_ID, LOAN_ID, request("150000", "12", 12)));
    }

    // ---------- prepayment simulator ----------

    @Test
    void prepaymentSimulationShowsMonthsAndInterestSaved() {
        when(loans.findByIdAndUserId(LOAN_ID, USER_ID)).thenReturn(Optional.of(existingLoan()));

        PrepaymentResponse result = service.simulatePrepayment(USER_ID, LOAN_ID,
                new PrepaymentRequest(new BigDecimal("20000")));

        assertEquals(new BigDecimal("100000.00"), result.outstandingBefore());
        assertEquals(new BigDecimal("80000.00"), result.outstandingAfter());
        assertEquals(12, result.remainingMonthsBefore());
        assertEquals(10, result.remainingMonthsAfter());
        assertEquals(2, result.monthsSaved());
        assertEquals(new BigDecimal("2355.47"), result.interestSaved());
    }

    @Test
    void prepaymentLargerThanTheOutstandingBalanceIsRejected() {
        when(loans.findByIdAndUserId(LOAN_ID, USER_ID)).thenReturn(Optional.of(existingLoan()));

        assertThrows(BadRequestException.class, () -> service.simulatePrepayment(USER_ID, LOAN_ID,
                new PrepaymentRequest(new BigDecimal("100000.01"))));
    }

    @Test
    void prepaymentOnARepaidLoanIsRejected() {
        Loan loan = existingLoan();
        markPaid(loan, 12);
        when(loans.findByIdAndUserId(LOAN_ID, USER_ID)).thenReturn(Optional.of(loan));

        assertThrows(ConflictException.class, () -> service.simulatePrepayment(USER_ID, LOAN_ID,
                new PrepaymentRequest(new BigDecimal("1000"))));
    }

    // ---------- reminders ----------

    @Test
    void overdueInstallmentsAreReportedAsOverdue() {
        Loan loan = existingLoan();
        // shift the whole schedule into the past so installment 1 is overdue
        loan.getInstallments().forEach(i -> i.setDueDate(i.getDueDate().minusYears(2)));
        when(loans.findByUserIdOrderByCreatedAtDesc(USER_ID)).thenReturn(java.util.List.of(loan));

        var dues = service.upcomingDues(USER_ID, 7);

        assertTrue(dues.size() >= 12);
        assertTrue(dues.get(0).overdue());
        assertEquals(1, dues.get(0).installmentNo());
    }

    @Test
    void invalidDueWindowIsRejected() {
        assertThrows(BadRequestException.class, () -> service.upcomingDues(USER_ID, -1));
        assertThrows(BadRequestException.class, () -> service.upcomingDues(USER_ID, 1000));
    }
}
