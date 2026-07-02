# TF-2 — Cliente HTTP y manejo centralizado de sesión y errores

**Tipo:** Historia
**Prioridad:** Alta
**Épica:** TicketFlow Frontend

## Descripción

Como usuario de TicketFlow, necesito que mi sesión se mantenga activa de forma transparente mientras navego la aplicación, y que los errores del sistema se manejen de forma consistente en toda la app, sin que cada pantalla tenga que resolverlo por su cuenta.

## Criterios de aceptación

- [ ] Toda petición que requiera sesión iniciada incluye automáticamente mis credenciales — no tengo que iniciar sesión más de una vez
- [ ] Si mi sesión expira o es inválida, se me redirige al login automáticamente
- [ ] Si intento una acción para la que no tengo permiso, veo un mensaje claro explicando por qué no puedo realizarla
- [ ] Si el servidor falla de forma inesperada, veo un mensaje genérico de error y puedo reintentar
- [ ] Cada tipo de dato de la aplicación (autenticación, perfil, eventos, reservas y pagos) tiene su propio punto de acceso, cubriendo la totalidad de la información con la que interactúa TicketFlow

## Definición de terminado

- [ ] Todos los criterios de aceptación se cumplen
- [ ] No hay errores visibles en la consola del navegador durante el flujo normal de uso
- [ ] El código fue revisado y aprobado por el equipo antes de integrarse
- [ ] Verificado manualmente en el entorno de desarrollo