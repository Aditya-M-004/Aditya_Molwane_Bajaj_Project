package com.loanmanager.loan.service;

import com.loanmanager.loan.dto.BankRequest;
import com.loanmanager.loan.dto.BankResponse;
import com.loanmanager.loan.exception.ConflictException;
import com.loanmanager.loan.exception.ResourceNotFoundException;
import com.loanmanager.loan.model.Bank;
import com.loanmanager.loan.repository.BankRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.RoundingMode;
import java.util.List;

/** The lender catalogue. Anyone logged in can read it; only admins change it (checked in the controller). */
@Service
public class BankService {

    private final BankRepository banks;

    public BankService(BankRepository banks) {
        this.banks = banks;
    }

    @Transactional(readOnly = true)
    public List<BankResponse> list() {
        return banks.findAllByOrderByNameAsc().stream().map(this::toResponse).toList();
    }

    @Transactional
    public BankResponse create(BankRequest request) {
        String name = request.name().trim();
        if (banks.existsByNameIgnoreCase(name)) {
            throw new ConflictException("A bank named '" + name + "' already exists");
        }
        Bank bank = new Bank();
        apply(bank, request);
        return toResponse(banks.save(bank));
    }

    @Transactional
    public BankResponse update(Long id, BankRequest request) {
        Bank bank = find(id);
        String name = request.name().trim();
        if (banks.existsByNameIgnoreCaseAndIdNot(name, id)) {
            throw new ConflictException("A bank named '" + name + "' already exists");
        }
        apply(bank, request);
        return toResponse(banks.save(bank));
    }

    @Transactional
    public void delete(Long id) {
        banks.delete(find(id));
    }

    private Bank find(Long id) {
        return banks.findById(id).orElseThrow(() -> new ResourceNotFoundException("Bank " + id + " not found"));
    }

    private void apply(Bank bank, BankRequest request) {
        bank.setName(request.name().trim());
        bank.setShortCode(request.shortCode().trim().toUpperCase());
        bank.setBankType(request.bankType());
        bank.setBaseRate(request.baseRate().setScale(2, RoundingMode.HALF_UP));
    }

    private BankResponse toResponse(Bank b) {
        return new BankResponse(b.getId(), b.getName(), b.getShortCode(), b.getBankType(), b.getBaseRate());
    }
}
