package com.lamna.api.v1.controller;

import com.lamna.api.v1.dto.BulkCreateTransactionsRequest;
import com.lamna.api.v1.dto.BulkCreateTransactionsResponse;
import com.lamna.api.v1.dto.CreateTransactionRequest;
import com.lamna.api.v1.dto.CreateTransferRequest;
import com.lamna.api.v1.dto.PagedResponse;
import com.lamna.api.v1.dto.TransactionResponse;
import com.lamna.api.v1.dto.UpdateTransactionRequest;
import com.lamna.api.v1.service.CurrentUserResolver;
import com.lamna.api.v1.service.TransactionApiService;
import com.lamna.finance.entity.TipoTransaccion;
import com.lamna.finance.entity.Usuario;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Slf4j
@Validated
@RestController
@RequestMapping("/api/v1/transactions")
@RequiredArgsConstructor
public class TransactionApiController {

    private final CurrentUserResolver currentUserResolver;
    private final TransactionApiService transactionApiService;

    @GetMapping
    public ResponseEntity<PagedResponse<TransactionResponse>> listTransactions(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @RequestParam(required = false) TipoTransaccion type,
            @RequestParam(required = false) UUID accountId,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.debug("GET /api/v1/transactions para {} (type={}, accountId={}, category={}, search={}, from={}, to={}, page={}, size={})",
                usuario.getEmail(), type, accountId, category, search, from, to, page, size);

        PagedResponse<TransactionResponse> result = transactionApiService.listTransactions(
                usuario.getId(), type, accountId, category, search, from, to, page, size);
        return ResponseEntity.ok(result);
    }

    @GetMapping("/{id}")
    public ResponseEntity<TransactionResponse> getTransaction(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable UUID id
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.debug("GET /api/v1/transactions/{} para {}", id, usuario.getEmail());

        return ResponseEntity.ok(transactionApiService.getTransaction(usuario.getId(), id));
    }

    @PostMapping
    public ResponseEntity<TransactionResponse> createTransaction(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @RequestBody CreateTransactionRequest request
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.info("POST /api/v1/transactions para {} en cuenta {}", usuario.getEmail(), request.accountId());

        TransactionResponse created = transactionApiService.createTransaction(usuario.getId(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    /**
     * Importación de extracto bancario (v3): crea el lote revisado en la
     * vista previa. Cada movimiento va en su propia transacción; los que
     * fallen se cuentan y se devuelven como errores sin tumbar el resto.
     */
    @PostMapping("/bulk")
    public ResponseEntity<BulkCreateTransactionsResponse> createTransactionsBulk(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @RequestBody BulkCreateTransactionsRequest request
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.info("POST /api/v1/transactions/bulk para {}: {} movimientos",
                usuario.getEmail(), request.items().size());

        int created = 0;
        java.util.List<String> errors = new java.util.ArrayList<>();
        for (CreateTransactionRequest item : request.items()) {
            try {
                transactionApiService.createImportedTransaction(usuario.getId(), item);
                created++;
            } catch (RuntimeException ex) {
                errors.add(item.concept() + ": " + ex.getMessage());
            }
        }

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new BulkCreateTransactionsResponse(created, errors.size(), errors));
    }

    @PutMapping("/{id}")
    public ResponseEntity<TransactionResponse> updateTransaction(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateTransactionRequest request
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.info("PUT /api/v1/transactions/{} para {}", id, usuario.getEmail());

        TransactionResponse updated = transactionApiService.updateTransaction(usuario.getId(), id, request);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteTransaction(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @PathVariable UUID id
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.info("DELETE /api/v1/transactions/{} para {}", id, usuario.getEmail());

        transactionApiService.deleteTransaction(usuario.getId(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/transfers")
    public ResponseEntity<List<TransactionResponse>> createTransfer(
            @AuthenticationPrincipal OAuth2User oauth2User,
            @Valid @RequestBody CreateTransferRequest request
    ) {
        Usuario usuario = currentUserResolver.requireUser(oauth2User);
        log.info("POST /api/v1/transactions/transfers para {} ({} -> {})",
                usuario.getEmail(), request.sourceAccountId(), request.targetAccountId());

        List<TransactionResponse> created = transactionApiService.createTransfer(usuario.getId(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }
}
