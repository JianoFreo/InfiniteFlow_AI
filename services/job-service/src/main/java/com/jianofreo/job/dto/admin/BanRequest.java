package com.jianofreo.job.dto.admin;

import jakarta.validation.constraints.Size;

/** @param blockGuest accounts only: also block the addresses they used lately, so logging out doesn't get around it */
public record BanRequest(@Size(max = 200) String reason, boolean blockGuest) {
}
