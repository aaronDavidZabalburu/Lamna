package com.lamna.api.v1.controller;

import com.lamna.finance.bank.BankCatalog;
import com.lamna.finance.bank.BankCategory;
import com.lamna.finance.bank.BankInfo;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@Slf4j
@RestController
@RequestMapping("/api/v1/banks")
@RequiredArgsConstructor
public class BankApiController {

    private final BankCatalog bankCatalog;

    @GetMapping
    public ResponseEntity<List<BankInfo>> listBanks(
            @RequestParam(required = false) BankCategory category
    ) {
        log.debug("GET /api/v1/banks (category={})", category);
        return ResponseEntity.ok(bankCatalog.findByCategory(category));
    }
}
