# Guía de Experiencia de Usuario (User Experience Guide)

> **Lineamientos de diseño e interacción para Nexus Studio v1.1+**

## 1. El Chat como Centro de Mando
El flujo principal de la aplicación deja de ser un formulario técnico ("New Execution"). Se convierte en una interfaz conversacional inteligente. 
El Dashboard tradicional (gráficos, listas) pasa a ser un soporte visual secundario al que el usuario acude para ver el estado general, pero la *acción* ocurre en el chat.

## 2. Lenguaje Orientado a Objetivos
La interfaz y la IA deben hablar el lenguaje del negocio y la creación de contenido, no el de la ingeniería.
- **Evitar**: "Configurar parámetros de FFmpeg", "Ingresar URL de fuente".
- **Preferir**: "¿Qué tipo de canal queremos crecer hoy?", "Buscando tendencias actuales sobre este tema".

## 3. Observabilidad Extrema (Zero-Anxiety UX)
Cuando el pipeline (Worker -> Prep -> Brain) se activa, el usuario nunca debe ver un simple spinner o un estado genérico "Running".
Debe existir una consola visual o panel de progreso que muestre en tiempo real:
- Etapa actual (Descubrimiento, Descarga, Procesamiento, Análisis).
- Progreso real (porcentaje, MBs, tiempo estimado).
- Logs legibles y métricas relevantes.
Si ocurre un error, debe ser explicativo y accionable, idealmente con una propuesta de solución de la IA.

## 4. Progressive Disclosure (Revelación Progresiva)
Ocultar la complejidad técnica a menos que el usuario la pida. 
Las opciones como modelo de LLM, umbrales de audio, o parámetros de recorte deben vivir en configuraciones avanzadas del proyecto, gestionadas preferiblemente por la IA según el contexto, y no exigidas en el flujo feliz.
