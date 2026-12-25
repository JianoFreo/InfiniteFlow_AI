package com.jianofreo.job.dto.admin;

import java.time.Instant;

/**
 * @param email    the account's email, or null for a guest
 * @param guestKey guests only: the hash of their address, used to block them
 * @param banned   the account or the guest can't make new videos
 */
public record AdminJobResponse(Integer id, String fileName, String email, String guestKey, boolean banned, String status,
                               Integer progress, Integer factor, Long durationMs, String errorMessage, Instant createdAt) {
}
