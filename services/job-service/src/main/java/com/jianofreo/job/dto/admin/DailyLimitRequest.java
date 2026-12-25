package com.jianofreo.job.dto.admin;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

/** @param dailySeconds null = back to the plan's own limit */
public record DailyLimitRequest(@Min(0) @Max(86_400) Integer dailySeconds) {
}
