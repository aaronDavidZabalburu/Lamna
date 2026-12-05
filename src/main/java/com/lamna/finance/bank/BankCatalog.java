package com.lamna.finance.bank;

import com.lamna.finance.exception.BancoInvalidoException;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/**
 * Fuente única de verdad del catálogo de entidades bancarias operables en España,
 * banca online, neobancos, plataformas de inversión y cuentas genéricas.
 */
@Component
public class BankCatalog {

    private static final List<BankInfo> BANKS = List.of(
            // Tradicionales España
            new BankInfo("BBVA", "BBVA", BankCategory.TRADITIONAL, "#004481"),
            new BankInfo("SANTANDER", "Banco Santander", BankCategory.TRADITIONAL, "#EC0000"),
            new BankInfo("CAIXABANK", "CaixaBank", BankCategory.TRADITIONAL, "#007EAE"),
            new BankInfo("SABADELL", "Banco Sabadell", BankCategory.TRADITIONAL, "#006EC1"),
            new BankInfo("BANKINTER", "Bankinter", BankCategory.TRADITIONAL, "#FF7900"),
            new BankInfo("UNICAJA", "Unicaja", BankCategory.TRADITIONAL, "#00843D"),
            new BankInfo("ABANCA", "ABANCA", BankCategory.TRADITIONAL, "#0066B3"),
            new BankInfo("IBERCAJA", "Ibercaja", BankCategory.TRADITIONAL, "#004990"),
            new BankInfo("KUTXABANK", "Kutxabank", BankCategory.TRADITIONAL, "#007A33"),
            new BankInfo("LABORAL_KUTXA", "Laboral Kutxa", BankCategory.TRADITIONAL, "#781D7E"),
            new BankInfo("CAJAMAR", "Cajamar", BankCategory.TRADITIONAL, "#00529B"),
            new BankInfo("CAJA_RURAL", "Caja Rural", BankCategory.TRADITIONAL, "#006B3F"),
            new BankInfo("CAJA_INGENIEROS", "Caja de Ingenieros", BankCategory.TRADITIONAL, "#003B71"),
            new BankInfo("CAJASUR", "CajaSur", BankCategory.TRADITIONAL, "#E30613"),
            new BankInfo("BANCA_MARCH", "Banca March", BankCategory.TRADITIONAL, "#002F6C"),
            new BankInfo("DEUTSCHE_BANK", "Deutsche Bank", BankCategory.TRADITIONAL, "#0018A8"),
            new BankInfo("TARGOBANK", "TARGOBANK", BankCategory.TRADITIONAL, "#002B5C"),
            new BankInfo("BANC_MEDIOLANUM", "Banco Mediolanum", BankCategory.TRADITIONAL, "#00338D"),
            new BankInfo("TRIODOS", "Triodos Bank", BankCategory.TRADITIONAL, "#00685E"),

            // Banca online, neobancos e inversión
            new BankInfo("REVOLUT", "Revolut", BankCategory.ONLINE, "#191C1F"),
            new BankInfo("TRADE_REPUBLIC", "Trade Republic", BankCategory.INVESTMENT, "#111111"),
            new BankInfo("ING", "ING", BankCategory.ONLINE, "#FF6200"),
            new BankInfo("OPENBANK", "Openbank", BankCategory.ONLINE, "#FF1B4B"),
            new BankInfo("IMAGIN", "imagin", BankCategory.ONLINE, "#00C1D5"),
            new BankInfo("N26", "N26", BankCategory.ONLINE, "#36A18B"),
            new BankInfo("MYINVESTOR", "MyInvestor", BankCategory.INVESTMENT, "#1D2B4F"),
            new BankInfo("EVO_BANCO", "EVO Banco", BankCategory.ONLINE, "#000000"),
            new BankInfo("B100", "B100", BankCategory.ONLINE, "#00D4AA"),
            new BankInfo("WISE", "Wise", BankCategory.ONLINE, "#9FE870"),
            new BankInfo("BUNQ", "bunq", BankCategory.ONLINE, "#2D9CDB"),
            new BankInfo("PIBANK", "Pibank", BankCategory.ONLINE, "#FFCE00"),
            new BankInfo("RENAULT_BANK", "Renault Bank", BankCategory.ONLINE, "#FFCC00"),
            new BankInfo("ORANGE_BANK", "Orange Bank", BankCategory.ONLINE, "#FF7900"),
            new BankInfo("SELF_BANK", "Self Bank", BankCategory.INVESTMENT, "#D4002A"),
            new BankInfo("INDEXA_CAPITAL", "Indexa Capital", BankCategory.INVESTMENT, "#1A73E8"),
            new BankInfo("PAYPAL", "PayPal", BankCategory.ONLINE, "#003087"),

            // Genéricos
            new BankInfo("CASH", "Efectivo", BankCategory.OTHER, "#10B981"),
            new BankInfo("OTHER", "Otro", BankCategory.OTHER, "#64748B")
    );

    private static final Map<String, BankInfo> BY_CODE;

    static {
        Map<String, BankInfo> index = new LinkedHashMap<>();
        for (BankInfo bank : BANKS) {
            index.put(bank.code(), bank);
        }
        BY_CODE = Collections.unmodifiableMap(index);
    }

    public List<BankInfo> findAll() {
        return BANKS;
    }

    public List<BankInfo> findByCategory(BankCategory category) {
        if (category == null) {
            return BANKS;
        }
        return BANKS.stream()
                .filter(bank -> bank.category() == category)
                .toList();
    }

    public Optional<BankInfo> findByCode(String code) {
        return lookup(code);
    }

    public boolean exists(String code) {
        return lookup(code).isPresent();
    }

    public static Optional<BankInfo> lookup(String code) {
        if (!StringUtils.hasText(code)) {
            return Optional.empty();
        }
        return Optional.ofNullable(BY_CODE.get(code.trim().toUpperCase(Locale.ROOT)));
    }

    /**
     * Normaliza un código de banco opcional. Si es null o vacío devuelve null
     * (compatibilidad con cuentas existentes sin banco asociado). Si viene informado,
     * exige que exista en el catálogo oficial.
     */
    public static String normalizeAndValidate(String bankCode) {
        if (!StringUtils.hasText(bankCode)) {
            return null;
        }
        String normalized = bankCode.trim().toUpperCase(Locale.ROOT);
        if (!BY_CODE.containsKey(normalized)) {
            throw new BancoInvalidoException(normalized);
        }
        return normalized;
    }
}
