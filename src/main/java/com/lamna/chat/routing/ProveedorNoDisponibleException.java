package com.lamna.chat.routing;

import com.lamna.shared.exception.LamnaException;
import lombok.Getter;

@Getter
public class ProveedorNoDisponibleException extends LamnaException {

    private final TaskType tarea;

    public ProveedorNoDisponibleException(TaskType tarea) {
        super(String.format(
                "No hay ningún proveedor de IA disponible para la tarea %s. "
                        + "Arranca la aplicación con el perfil 'gemini' y define la variable de entorno GEMINI_API_KEY.",
                tarea
        ));
        this.tarea = tarea;
    }
}
