package com.jianofreo.job.dto.admin;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record SwitchesRequest(@NotNull Boolean videosOn, @NotNull Boolean signupsOn, @NotNull Boolean paymentsOn,
                              @Size(max = 300) String message) {
}
