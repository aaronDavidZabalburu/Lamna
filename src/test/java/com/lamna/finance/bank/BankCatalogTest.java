package com.lamna.finance.bank;

import com.lamna.finance.exception.BancoInvalidoException;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class BankCatalogTest {

    private final BankCatalog catalog = new BankCatalog();

    @Test
    void catalogoDebeContenerTodosLosBancosDeEspanaOnlineInversionYGenericos() {
        Set<String> expectedCodes = Set.of(
                // Tradicionales España
                "BBVA", "SANTANDER", "CAIXABANK", "SABADELL", "BANKINTER", "UNICAJA", "ABANCA",
                "IBERCAJA", "KUTXABANK", "LABORAL_KUTXA", "CAJAMAR", "CAJA_RURAL", "CAJA_INGENIEROS",
                "CAJASUR", "BANCA_MARCH", "DEUTSCHE_BANK", "TARGOBANK", "BANC_MEDIOLANUM", "TRIODOS",
                // Online, neobancos e inversión
                "REVOLUT", "TRADE_REPUBLIC", "ING", "OPENBANK", "IMAGIN", "N26", "MYINVESTOR",
                "EVO_BANCO", "B100", "WISE", "BUNQ", "PIBANK", "RENAULT_BANK", "ORANGE_BANK",
                "SELF_BANK", "INDEXA_CAPITAL", "PAYPAL",
                // Genéricos
                "CASH", "OTHER"
        );

        List<BankInfo> all = catalog.findAll();
        Set<String> actualCodes = all.stream().map(BankInfo::code).collect(Collectors.toSet());

        assertThat(all).hasSize(expectedCodes.size());
        assertThat(actualCodes).containsExactlyInAnyOrderElementsOf(expectedCodes);
        assertThat(all).allSatisfy(bank -> {
            assertThat(bank.code()).isNotBlank();
            assertThat(bank.name()).isNotBlank();
            assertThat(bank.category()).isNotNull();
            assertThat(bank.brandColor()).matches("^#[0-9A-Fa-f]{6}$");
        });
    }

    @Test
    void normalizeAndValidateDebePermitirNullOVacioNormalizarMayusculasYRechazarDesconocido() {
        assertThat(BankCatalog.normalizeAndValidate(null)).isNull();
        assertThat(BankCatalog.normalizeAndValidate("   ")).isNull();
        assertThat(BankCatalog.normalizeAndValidate("  revolut ")).isEqualTo("REVOLUT");
        assertThat(BankCatalog.normalizeAndValidate("trade_republic")).isEqualTo("TRADE_REPUBLIC");

        assertThatThrownBy(() -> BankCatalog.normalizeAndValidate("BANCO_FICTICIO"))
                .isInstanceOf(BancoInvalidoException.class)
                .hasMessageContaining("BANCO_FICTICIO");
    }

    @Test
    void findByCategoryDebeFiltrarCorrectamente() {
        assertThat(catalog.findByCategory(BankCategory.TRADITIONAL)).hasSize(19);
        assertThat(catalog.findByCategory(BankCategory.OTHER))
                .extracting(BankInfo::code)
                .containsExactly("CASH", "OTHER");
        assertThat(catalog.findByCategory(null)).hasSize(38);
    }
}
