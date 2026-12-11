package com.loanmanager.loan.repository;

import com.loanmanager.loan.model.Loan;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LoanRepository extends JpaRepository<Loan, Long> {

    List<Loan> findByUserIdOrderByCreatedAtDesc(Long userId);

    /** For the admin portfolio views only. */
    List<Loan> findAllByOrderByCreatedAtDesc();

    /** Always look loans up together with the owner, so one user can never read another's loan. */
    Optional<Loan> findByIdAndUserId(Long id, Long userId);
}
