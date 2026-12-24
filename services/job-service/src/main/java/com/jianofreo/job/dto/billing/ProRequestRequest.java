package com.jianofreo.job.dto.billing;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ProRequestRequest {
    @NotNull
    private Integer userId;

    @NotNull
    @Pattern(regexp = "gcash|maya", message = "must be 'gcash' or 'maya'")
    private String method;

    @NotNull
    @Pattern(regexp = "[A-Z0-9]{6,32}", message = "must be 6 to 32 letters and digits")
    private String reference;

    /** In centavos. */
    @Min(1)
    private long amount;

    @Min(1)
    @Max(366)
    private int days;
}
