package com.lamna.chat.repository;

import com.lamna.chat.entity.ConversacionChat;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ConversacionChatRepository extends JpaRepository<ConversacionChat, String> {

    List<ConversacionChat> findByUsuarioIdOrderByUpdatedAtDesc(UUID usuarioId);

    Optional<ConversacionChat> findByIdAndUsuarioId(String id, UUID usuarioId);
}
