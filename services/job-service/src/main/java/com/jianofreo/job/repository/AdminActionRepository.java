package com.jianofreo.job.repository;

import com.jianofreo.job.entity.AdminAction;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AdminActionRepository extends JpaRepository<AdminAction, Integer> {

    List<AdminAction> findTop100ByOrderByIdDesc();
}
