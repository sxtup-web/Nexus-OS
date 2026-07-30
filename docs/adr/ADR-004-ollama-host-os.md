# ADR-004 — Ollama en Host OS (no en contenedor Docker)

**Fecha**: RC1 Audit (2026-07-29)  
**Estado**: `Aceptado`  
**Autor**: Tech Lead (agente IA)

---

## Contexto

Ollama requiere acceso a GPU y drivers del sistema operativo para aceleración de hardware. Contenerizarlo correctamente requiere Docker con soporte NVIDIA (o equivalente), passthrough de dispositivos y configuración compleja que varía por plataforma. Además, el modelo (`qwen2.5:1.5b`) ya está descargado y funcionando en el Host OS.

---

## Decisión

Ejecutar Ollama directamente en el Host OS como servicio `systemd`. Los contenedores Docker se conectan a Ollama via `host.docker.internal:11434`. Configurar `OLLAMA_HOST=0.0.0.0` en el override de systemd para que el servicio sea accesible desde la red bridge de Docker.

---

## Alternativas Consideradas

| Alternativa | Pros | Contras | Razón de descarte |
|---|---|---|---|
| Ollama en contenedor Docker | Todo en Docker | Complejidad GPU passthrough, varies por OS/distro | Complejidad excesiva |
| API externa de LLM (OpenAI, Anthropic) | Sin infraestructura local | Costo, dependencia de internet, privacidad de datos | Viola el principio de autoalojamiento |
| Llamadas locales desde código Python directamente | Sin red | Acoplamiento del modelo al servicio | Peor separación de responsabilidades |

---

## Consecuencias

**Positivas**:
- Acceso nativo a GPU sin configuración de Docker.
- Modelo compartido entre contenedores sin replicación.
- Configuración simple en el Backend (`OLLAMA_URL`, `OLLAMA_MODEL`).

**Negativas / Riesgos**:
- **Riesgo operacional documentado**: Si el Host OS se recrea o reinstala, debe volver a aplicarse el override de systemd (`OLLAMA_HOST=0.0.0.0`). Ver `docs/DEPLOYMENT.md`.
- El binding de Ollama a `0.0.0.0` expone el puerto 11434 en todas las interfaces del host. Solo aceptable en entornos de desarrollo/producción controlados.
- `host.docker.internal` puede no estar disponible en todos los entornos Linux sin el flag `extra_hosts: host-gateway`.

**Fix aplicado en RC1**:
```bash
sudo mkdir -p /etc/systemd/system/ollama.service.d
echo -e "[Service]\nEnvironment=\"OLLAMA_HOST=0.0.0.0\"" | sudo tee /etc/systemd/system/ollama.service.d/override.conf
sudo systemctl daemon-reload && sudo systemctl restart ollama
```

**Documentos actualizados**:
- `docs/DEPLOYMENT.md` (sección Ollama)
- `docs/AI_PIPELINE.md`
- `docs/KNOWN_ISSUES.md` (riesgo operacional)
- `docs/adr/ADR-004.md` (este documento)
