package com.jianofreo.job.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * One setting the admin changed on /admin: login, price, alert keys, QR images. The BFF owns the meaning and
 * encrypts what is secret, so this service only ever stores text. No row = the value from infra/.env.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "admin_settings")
public class StoredSetting {

    @Id
    @Column(length = 64)
    private String name;

    @Column(name = "setting_value", columnDefinition = "text", nullable = false)
    private String value;
}
