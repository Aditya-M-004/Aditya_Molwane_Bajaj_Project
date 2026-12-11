package com.loanmanager.loan.service;

import com.loanmanager.loan.calc.EmiCalculator;
import com.loanmanager.loan.calc.EmiCalculator.PayoffResult;
import com.loanmanager.loan.calc.EmiCalculator.ScheduleRow;
import com.loanmanager.loan.dto.DueResponse;
import com.loanmanager.loan.dto.InstallmentResponse;
import com.loanmanager.loan.dto.LoanDetailResponse;
import com.loanmanager.loan.dto.LoanRequest;
import com.loanmanager.loan.dto.LoanResponse;
import com.loanmanager.loan.dto.PrepaymentRequest;
import com.loanmanager.loan.dto.PrepaymentResponse;
import com.loanmanager.loan.dto.SummaryResponse;
import com.loanmanager.loan.exception.BadRequestException;
import com.loanmanager.loan.exception.ConflictException;
import com.loanmanager.loan.exception.ResourceNotFoundException;
import com.loanmanager.loan.model.Installment;
import com.loanmanager.loan.model.InstallmentStatus;
import com.loanmanager.loan.model.Loan;
import com.loanmanager.loan.model.LoanStatus;
import com.loanmanager.loan.model.LoanType;
import com.loanmanager.loan.repository.LoanRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/** All loan business rules. Every method works only on loans owned by the given user. */
@Service
public class LoanService {

    private static final int DEFAULT_DUE_WINDOW_DAYS = 7;
    private static final int MAX_DUE_WINDOW_DAYS = 365;

    private final LoanRepository loans;

    public LoanService(LoanRepository loans) {
        this.loans = loans;
    }

    // ---------- list / search / filter ----------

    @Transactional(readOnly = true)
    public List<LoanResponse> list(Long userId, String search, LoanStatus status, LoanType type) {
        String term = search == null ? "" : search.trim().toLowerCase();
        return loans.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .filter(loan -> status == null || loan.getStatus() == status)
                .filter(loan -> type == null || loan.getLoanType() == type)
                .filter(loan -> term.isEmpty() || loan.getLenderName().toLowerCase().contains(term))
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public LoanDetailResponse get(Long userId, Long loanId) {
        return toDetail(find(userId, loanId));
    }

    // ---------- create / update / delete ----------

    @Transactional
    public LoanDetailResponse create(Long userId, LoanRequest request) {
        Loan loan = new Loan();
        loan.setUserId(userId);
        loan.setStatus(LoanStatus.ACTIVE);
        loan.setLenderName(request.lenderName().trim());
        loan.setLoanType(request.loanType());
        applyTerms(loan, request);
        generateSchedule(loan);
        return toDetail(loans.save(loan));
    }

    @Transactional
    public LoanDetailResponse update(Long userId, Long loanId, LoanRequest request) {
        Loan loan = find(userId, loanId);

        boolean termsChanged = loan.getPrincipal().compareTo(request.principal()) != 0
                || loan.getAnnualInterestRate().compareTo(request.annualInterestRate()) != 0
                || loan.getTenureMonths() != request.tenureMonths()
                || !loan.getStartDate().equals(request.startDate());
        boolean anyPaid = loan.getInstallments().stream()
                .anyMatch(i -> i.getStatus() == InstallmentStatus.PAID);

        if (termsChanged && anyPaid) {
            throw new ConflictException("Loan terms cannot be changed after an installment has been paid. "
                    + "You can still change the lender name and the loan type.");
        }

        loan.setLenderName(request.lenderName().trim());
        loan.setLoanType(request.loanType());

        if (termsChanged) {
            loan.getInstallments().clear();
            loans.saveAndFlush(loan); // remove the old schedule before adding the new one
            loan.setStatus(LoanStatus.ACTIVE);
            applyTerms(loan, request);
            generateSchedule(loan);
        }
        return toDetail(loans.save(loan));
    }

    @Transactional
    public void delete(Long userId, Long loanId) {
        loans.delete(find(userId, loanId));
    }

    // ---------- installments ----------

    @Transactional
    public LoanDetailResponse payInstallment(Long userId, Long loanId, int installmentNo) {
        Loan loan = find(userId, loanId);

        Installment target = loan.getInstallments().stream()
                .filter(i -> i.getInstallmentNo() == installmentNo)
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Installment " + installmentNo + " not found for loan " + loanId));

        if (target.getStatus() == InstallmentStatus.PAID) {
            throw new ConflictException("Installment " + installmentNo + " is already paid");
        }
        boolean earlierUnpaid = loan.getInstallments().stream()
                .anyMatch(i -> i.getInstallmentNo() < installmentNo && i.getStatus() == InstallmentStatus.PENDING);
        if (earlierUnpaid) {
            throw new ConflictException("Pay the earlier installments first");
        }

        target.setStatus(InstallmentStatus.PAID);
        target.setPaidDate(LocalDate.now());

        boolean allPaid = loan.getInstallments().stream()
                .allMatch(i -> i.getStatus() == InstallmentStatus.PAID);
        if (allPaid) {
            loan.setStatus(LoanStatus.CLOSED);
        }
        return toDetail(loan);
    }

    // ---------- prepayment simulator ----------

    @Transactional(readOnly = true)
    public PrepaymentResponse simulatePrepayment(Long userId, Long loanId, PrepaymentRequest request) {
        Loan loan = find(userId, loanId);
        BigDecimal outstanding = outstandingPrincipal(loan);

        if (outstanding.signum() <= 0) {
            throw new ConflictException("This loan is already fully repaid");
        }
        BigDecimal extra = request.extraAmount().setScale(2, RoundingMode.HALF_UP);
        if (extra.compareTo(outstanding) > 0) {
            throw new BadRequestException("Extra payment cannot be more than the outstanding principal ("
                    + outstanding.toPlainString() + ")");
        }

        PayoffResult before = EmiCalculator.simulatePayoff(outstanding, loan.getAnnualInterestRate(), loan.getEmiAmount());
        BigDecimal afterBalance = outstanding.subtract(extra);
        PayoffResult after = EmiCalculator.simulatePayoff(afterBalance, loan.getAnnualInterestRate(), loan.getEmiAmount());

        return new PrepaymentResponse(
                outstanding, extra, afterBalance,
                before.months(), after.months(), before.months() - after.months(),
                before.totalInterest(), after.totalInterest(),
                before.totalInterest().subtract(after.totalInterest()));
    }

    // ---------- reminders and summary ----------

    /** Pending installments that are overdue or fall due within the next {@code days} days. */
    @Transactional(readOnly = true)
    public List<DueResponse> upcomingDues(Long userId, Integer days) {
        int window = days == null ? DEFAULT_DUE_WINDOW_DAYS : days;
        if (window < 0 || window > MAX_DUE_WINDOW_DAYS) {
            throw new BadRequestException("days must be between 0 and " + MAX_DUE_WINDOW_DAYS);
        }
        LocalDate today = LocalDate.now();
        LocalDate until = today.plusDays(window);

        List<DueResponse> dues = new ArrayList<>();
        for (Loan loan : loans.findByUserIdOrderByCreatedAtDesc(userId)) {
            if (loan.getStatus() != LoanStatus.ACTIVE) {
                continue;
            }
            for (Installment i : loan.getInstallments()) {
                if (i.getStatus() == InstallmentStatus.PENDING && !i.getDueDate().isAfter(until)) {
                    dues.add(new DueResponse(loan.getId(), loan.getLenderName(), i.getInstallmentNo(),
                            i.getDueDate(), i.getEmiAmount(), i.getDueDate().isBefore(today)));
                }
            }
        }
        dues.sort(Comparator.comparing(DueResponse::dueDate));
        return dues;
    }

    @Transactional(readOnly = true)
    public SummaryResponse summary(Long userId) {
        int active = 0;
        int closed = 0;
        BigDecimal outstanding = BigDecimal.ZERO;
        BigDecimal monthlyEmi = BigDecimal.ZERO;

        for (Loan loan : loans.findByUserIdOrderByCreatedAtDesc(userId)) {
            if (loan.getStatus() == LoanStatus.ACTIVE) {
                active++;
                outstanding = outstanding.add(outstandingPrincipal(loan));
                monthlyEmi = monthlyEmi.add(loan.getEmiAmount());
            } else {
                closed++;
            }
        }
        int dueSoon = upcomingDues(userId, DEFAULT_DUE_WINDOW_DAYS).size();
        return new SummaryResponse(active, closed, outstanding, monthlyEmi, dueSoon);
    }

    // ---------- helpers ----------

    private Loan find(Long userId, Long loanId) {
        return loans.findByIdAndUserId(loanId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Loan " + loanId + " not found"));
    }

    private void applyTerms(Loan loan, LoanRequest request) {
        loan.setPrincipal(request.principal().setScale(2, RoundingMode.HALF_UP));
        loan.setAnnualInterestRate(request.annualInterestRate().setScale(2, RoundingMode.HALF_UP));
        loan.setTenureMonths(request.tenureMonths());
        loan.setStartDate(request.startDate());
        loan.setEmiAmount(EmiCalculator.calculateEmi(
                loan.getPrincipal(), loan.getAnnualInterestRate(), loan.getTenureMonths()));
    }

    private void generateSchedule(Loan loan) {
        List<ScheduleRow> rows = EmiCalculator.buildSchedule(
                loan.getPrincipal(), loan.getAnnualInterestRate(), loan.getTenureMonths(), loan.getStartDate());
        for (ScheduleRow row : rows) {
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
    }

    /** Balance left after the last paid installment (installments are paid strictly in order). */
    BigDecimal outstandingPrincipal(Loan loan) {
        BigDecimal outstanding = loan.getPrincipal();
        for (Installment i : loan.getInstallments()) {
            if (i.getStatus() == InstallmentStatus.PAID) {
                outstanding = i.getBalanceAfter();
            }
        }
        return outstanding;
    }

    LoanResponse toResponse(Loan loan) {
        int paid = 0;
        LocalDate nextDue = null;
        for (Installment i : loan.getInstallments()) {
            if (i.getStatus() == InstallmentStatus.PAID) {
                paid++;
            } else if (nextDue == null) {
                nextDue = i.getDueDate();
            }
        }
        return new LoanResponse(loan.getId(), loan.getLenderName(), loan.getLoanType(), loan.getPrincipal(),
                loan.getAnnualInterestRate(), loan.getTenureMonths(), loan.getStartDate(), loan.getEmiAmount(),
                loan.getStatus(), paid, outstandingPrincipal(loan), nextDue);
    }

    LoanDetailResponse toDetail(Loan loan) {
        List<InstallmentResponse> rows = loan.getInstallments().stream()
                .map(i -> new InstallmentResponse(i.getInstallmentNo(), i.getDueDate(), i.getEmiAmount(),
                        i.getPrincipalComponent(), i.getInterestComponent(), i.getBalanceAfter(),
                        i.getStatus(), i.getPaidDate()))
                .toList();
        BigDecimal totalInterest = loan.getInstallments().stream()
                .map(Installment::getInterestComponent).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalPayable = loan.getInstallments().stream()
                .map(Installment::getEmiAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new LoanDetailResponse(toResponse(loan), rows, totalInterest, totalPayable);
    }
}
