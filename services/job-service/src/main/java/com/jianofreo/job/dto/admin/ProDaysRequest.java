package com.jianofreo.job.dto.admin;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record ProDaysRequest(@NotNull @Min(1) @Max(366) Integer days) {
}
