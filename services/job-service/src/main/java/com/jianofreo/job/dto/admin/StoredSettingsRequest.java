package com.jianofreo.job.dto.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.Map;

/** @param log what the admin log says about it. Never contains the values */
public record StoredSettingsRequest(
        @NotEmpty @Size(max = 20) Map<@NotBlank @Size(max = 64) String, @NotNull @Size(max = 2_000_000) String> values,
        @NotBlank @Size(max = 200) String log) {
}
