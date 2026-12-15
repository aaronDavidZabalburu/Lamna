package com.lamna.api.v1.dto;

import java.util.List;

public record BulkCreateTransactionsResponse(
        int created,
        int failed,
        List<String> errors
) {
}
