package com.jianofreo.job.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

/** One line of the admin log, e.g. "Banned ana@example.com". */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "admin_actions")
public class AdminAction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(length = 1000)
    private String text;

    private Instant createdAt;

    public static AdminAction of(String text) {
        return new AdminAction(null, text.length() > 1000 ? text.substring(0, 1000) : text, Instant.now());
    }
}
