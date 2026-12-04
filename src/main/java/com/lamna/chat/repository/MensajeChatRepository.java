package com.lamna.chat.repository;

import com.lamna.chat.entity.MensajeChat;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface MensajeChatRepository extends JpaRepository<MensajeChat, UUID> {

    List<MensajeChat> findByConversacionIdOrderByCreatedAtAsc(String conversacionId);

    long countByConversacionId(String conversacionId);
}
