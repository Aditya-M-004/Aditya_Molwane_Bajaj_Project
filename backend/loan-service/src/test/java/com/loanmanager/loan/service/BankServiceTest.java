package com.loanmanager.loan.service;

import com.loanmanager.loan.dto.BankRequest;
import com.loanmanager.loan.dto.BankResponse;
import com.loanmanager.loan.exception.ConflictException;
import com.loanmanager.loan.exception.ResourceNotFoundException;
import com.loanmanager.loan.model.Bank;
import com.loanmanager.loan.repository.BankRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BankServiceTest {

    @Mock
    private BankRepository banks;

    private BankService service;

    @BeforeEach
    void setUp() {
        service = new BankService(banks);
    }

    private BankRequest request() {
        return new BankRequest("  Sample Bank  ", "smpl", "PRIVATE", new BigDecimal("10.5"));
    }

    @Test
    void createTrimsNameUppercasesCodeAndSetsScale() {
        when(banks.existsByNameIgnoreCase("Sample Bank")).thenReturn(false);
        when(banks.save(any(Bank.class))).thenAnswer(inv -> {
            Bank b = inv.getArgument(0);
            b.setId(3L);
            return b;
        });

        BankResponse created = service.create(request());

        assertEquals("Sample Bank", created.name());
        assertEquals("SMPL", created.shortCode());
        assertEquals(new BigDecimal("10.50"), created.baseRate());
        assertEquals(3L, created.id());
    }

    @Test
    void createRejectsDuplicateName() {
        when(banks.existsByNameIgnoreCase("Sample Bank")).thenReturn(true);

        assertThrows(ConflictException.class, () -> service.create(request()));
        verify(banks, never()).save(any(Bank.class));
    }

    @Test
    void updateUnknownBankIsNotFound() {
        when(banks.findById(9L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.update(9L, request()));
    }

    @Test
    void updateRejectsNameUsedByAnotherBank() {
        Bank existing = new Bank();
        existing.setId(2L);
        when(banks.findById(2L)).thenReturn(Optional.of(existing));
        when(banks.existsByNameIgnoreCaseAndIdNot("Sample Bank", 2L)).thenReturn(true);

        assertThrows(ConflictException.class, () -> service.update(2L, request()));
    }

    @Test
    void deleteUnknownBankIsNotFound() {
        when(banks.findById(9L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.delete(9L));
    }
}
