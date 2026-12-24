package com.jianofreo.job.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

/** "I sent the money, here is the reference number." The admin checks it in GCash or Maya and approves or rejects. */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "pro_requests", uniqueConstraints = @UniqueConstraint(columnNames = {"method", "reference"}))
public class ProRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(nullable = false)
    private Integer userId;

    /** "gcash" or "maya". */
    @Column(nullable = false, length = 16)
    private String method;

    /** One transfer can only be used once. A rejected number may be sent again: that reuses its row. */
    @Column(nullable = false, length = 32)
    private String reference;

    /** What the person was asked to pay, in centavos. */
    @Column(nullable = false)
    private long amount;

    /** How many days of Pro it buys. */
    @Column(nullable = false)
    private int days;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private ProRequestStatus status;

    @Column(nullable = false)
    private Instant createdAt;

    private Instant decidedAt;
}
