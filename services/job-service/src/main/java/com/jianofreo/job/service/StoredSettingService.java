package com.jianofreo.job.service;

import com.jianofreo.job.dto.admin.StoredSettingsRequest;
import com.jianofreo.job.entity.AdminAction;
import com.jianofreo.job.entity.StoredSetting;
import com.jianofreo.job.repository.AdminActionRepository;
import com.jianofreo.job.repository.StoredSettingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.stream.Collectors;

/** Keeps the settings the BFF reads when it starts. See {@link StoredSetting}. */
@Service
@RequiredArgsConstructor
public class StoredSettingService {

    private final StoredSettingRepository settingRepository;
    private final AdminActionRepository actionRepository;

    public Map<String, String> all() {
        return settingRepository.findAll().stream().collect(Collectors.toMap(StoredSetting::getName, StoredSetting::getValue));
    }

    @Transactional
    public void save(StoredSettingsRequest request) {
        request.values().forEach((name, value) -> settingRepository.save(new StoredSetting(name, value)));
        actionRepository.save(AdminAction.of(request.log()));
    }
}
