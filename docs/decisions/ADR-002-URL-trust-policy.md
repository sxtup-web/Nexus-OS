---
status: Approved
date: 2026-07-30
deciders: Product Architecture Team
related_capability: docs/capabilities/create-mission.md
---

# ADR-002: URL Trust Policy — Never Trust LLM-Generated URLs

## Contexto

Durante la implementación del Hito 1 (Intent Parsing), el Brain (LLM `qwen2.5:1.5b`) demostró un comportamiento de alucinación: cuando el usuario no proporcionó una URL, el modelo inventó una URL plausible (`https://www.example.com/cool-motivational-clips`) y la incluyó en el campo `brief.url` de su respuesta JSON, asignándole también `confidence: 95`.

La lógica original del código confiaba en `brief.url` como fallback si el usuario no había escrito ninguna URL. Esto violaba directamente la regla del Capability Document:

> *"Qué NUNCA debe inferirse: La URL de origen. Nunca se inventa."*
> — docs/capabilities/create-mission.md §3

## Decisión

**La URL del vídeo fuente solo puede provenir del texto literal del usuario, extraída por expresión regular. Cualquier URL generada o sugerida por el LLM en el campo `brief.url` se descarta incondicionalmente.**

```python
# brain.py — parse_intent()
# SOLO confiamos en la URL extraída por regex del input real del usuario
if not url:                    # url = resultado del regex sobre req.intent
    confidence = min(confidence, 40)
    brief["url"] = None        # descartamos brief["url"] del LLM
else:
    brief["url"] = url         # nunca brief.get("url")
```

## Consecuencias

### Positivas
- Elimina el riesgo de que el sistema intente descargar o procesar una URL inventada.
- Fuerza la interacción explícita: si el usuario no provee URL, Nexus pide aclaración en lugar de adivinar.
- Mantiene la coherencia con la regla de negocio del Capability Document.

### Negativas / Trade-offs aceptados
- Si en el futuro se soportan URLs de plataformas distintas de YouTube (Twitch, Vimeo, etc.), el regex deberá actualizarse explícitamente. No se infieren dominios.

## Alternativas descartadas

| Alternativa | Razón del descarte |
|---|---|
| Confiar en `brief.url` del LLM como fallback | Produce URLs alucinadas que crashearían el pipeline |
| Validar la URL del LLM contra HTTP HEAD request | Introduce latencia y no garantiza que sea la URL del usuario |

## Estado

✅ Aprobado e implementado en `brain/brain.py` (Hito 1, 2026-07-30)
