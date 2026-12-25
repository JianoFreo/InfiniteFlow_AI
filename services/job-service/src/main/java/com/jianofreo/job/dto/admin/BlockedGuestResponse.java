package com.jianofreo.job.dto.admin;

import java.time.Instant;

/** @param email the banned account this address was blocked with, or null when it was blocked by itself */
public record BlockedGuestResponse(String guestKey, String reason, String email, Instant createdAt) {
}
