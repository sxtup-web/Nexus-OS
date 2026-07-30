# ADR 001: Server-Sent Events (SSE) vs WebSockets para Telemetría

**Fecha:** 2026-07-30
**Estado:** Aceptado

## Contexto y Problema
Nexus necesita mostrar al usuario el estado de la misión en tiempo real dentro de "Mission Control". El backend recibe docenas de actualizaciones de estado y logs por segundo desde los workers asíncronos que procesan vídeo pesado.
Se necesitaba una arquitectura de comunicación en tiempo real entre el servidor y el cliente web (React) para pintar esta telemetría sin depender de *polling* (peticiones HTTP repetidas) que saturan la base de datos y la red.

## Alternativas Consideradas

### 1. WebSockets (Socket.io)
- **Pros:** Comunicación bidireccional en tiempo real, latencia ínfima.
- **Contras:** Sobrecarga (overhead) alta para inicializar. El servidor debe mantener el estado del socket en memoria. Requiere configuración compleja en proxys inversos (Nginx/Traefik).

### 2. HTTP Polling
- **Pros:** Muy fácil de implementar en React (`setInterval`).
- **Contras:** Ineficiente. Saturación de peticiones innecesarias a la API y sobrecarga masiva a PostgreSQL. Retrasos notables.

### 3. Server-Sent Events (SSE)
- **Pros:** Unidireccional (Server -> Client) que es exactamente nuestro caso de uso (telemetría pura). Funciona sobre HTTP puro sin necesidad de protocolos especiales, saltando firewalls corporativos. Consumo ínfimo de recursos en Node.js.
- **Contras:** No permite al cliente enviar mensajes rápidos por el mismo canal (para interactuar el cliente debe hacer peticiones HTTP `POST` estándar). Límite teórico de 6 conexiones simultáneas por dominio en HTTP/1.1 en el navegador.

## Decisión
Hemos elegido **Server-Sent Events (SSE)** en combinación con **Redis Pub/Sub** interno en el backend.

El flujo decidido es:
1. El backend expone un endpoint estándar `GET /api/events`.
2. El cliente (React) se conecta mediante un objeto `EventSource` nativo.
3. El Worker emite eventos a un canal de Redis local en lugar de guardar todo en la Base de Datos.
4. El Backend intercepta esos eventos en Redis y los empuja (push) al canal SSE de los clientes suscritos.

## Consecuencias
- **Positivas:** La telemetría en Mission Control es ultra-fluida. La base de datos (PostgreSQL) está completamente a salvo de la saturación porque los logs en tiempo real ni siquiera la tocan.
- **Negativas:** Requerimos mantener Redis en el stack de Docker como intermediario. (Lo cual de todas formas ya necesitábamos para BullMQ, por lo que el coste adicional de infraestructura es 0).
