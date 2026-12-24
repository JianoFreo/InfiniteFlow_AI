package com.jianofreo.job.dto.billing;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ProRequestResponse {
    private Integer id;
    private Integer userId;
    private String email;
    private String method;
    private String reference;
    /** In centavos. */
    private long amount;
    private int days;
    /** "pending", "approved" or "rejected". */
    private String status;
    private Instant createdAt;
    private Instant decidedAt;
}
