package com.jianofreo.job.dto.admin;

import java.time.Instant;

/** @param email the account's email, or null for a guest */
public record AdminJobResponse(Integer id, String fileName, String email, String status, Integer progress, Integer factor,
                               Long durationMs, String errorMessage, Instant createdAt) {
}
