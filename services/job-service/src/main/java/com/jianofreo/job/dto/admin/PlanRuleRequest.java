package com.jianofreo.job.dto.admin;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record PlanRuleRequest(@NotNull Boolean enabled,
                              @NotNull @Min(0) @Max(86_400) Integer dailySeconds,
                              @NotNull @Min(1) @Max(3_600) Integer maxClipSeconds,
                              @NotNull @Min(2) @Max(8) Integer maxFactor,
                              @NotNull @Min(1) @Max(20) Integer maxActive) {
}
