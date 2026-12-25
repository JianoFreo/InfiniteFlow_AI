package com.jianofreo.job.repository;

import com.jianofreo.job.entity.StoredSetting;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StoredSettingRepository extends JpaRepository<StoredSetting, String> {
}
