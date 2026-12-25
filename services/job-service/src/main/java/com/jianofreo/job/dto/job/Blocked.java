package com.jianofreo.job.dto.job;

/** Why someone can't make new videos at all: code "banned" or "paused", and the sentence they read. */
public record Blocked(String code, String message) {
}
