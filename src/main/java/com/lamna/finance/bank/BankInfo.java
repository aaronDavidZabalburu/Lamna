package com.lamna.finance.bank;

public record BankInfo(
        String code,
        String name,
        BankCategory category,
        String brandColor
) {
}
