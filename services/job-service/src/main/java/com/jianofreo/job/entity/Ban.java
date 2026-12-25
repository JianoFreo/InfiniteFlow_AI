package com.jianofreo.job.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

/** Someone who can't make new videos. They can still open and download the ones they have. */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "bans")
public class Ban {

    /** "u:<userId>" for an account, "c:<clientKey>" for the guests of one internet address (a hash, never the address). */
    @Id
    @Column(length = 64)
    private String subject;

    @Column(length = 200)
    private String reason;

    /** Set on an address that was blocked together with this account, so unbanning the account frees it too. */
    private Integer userId;

    private Instant createdAt;

    public static String user(Integer id) {
        return "u:" + id;
    }

    public static String guest(String clientKey) {
        return "c:" + clientKey;
    }
}
