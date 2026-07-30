# Visión del Producto (Product Vision)

> **Estado**: Oficial a partir de v1.1
> **Objetivo Principal**: Transformar Nexus Studio de un pipeline automatizado de procesamiento de vídeo a un **Agente Inteligente Autónomo especializado en investigación, descubrimiento, selección, análisis y producción de contenido a largo plazo**.

## El Paradigma Anterior (Obsoleto)
- El sistema era una herramienta pasiva ("Pega una URL y cortaré clips").
- Los proyectos eran simples agrupaciones de ejecuciones puntuales.
- El usuario debía hacer el trabajo pesado: investigar, buscar, decidir la URL, y configurar parámetros.

## El Nuevo Paradigma (Autonomous First)
- **El Agente es el centro**: El punto de entrada es una conversación colaborativa. El usuario expresa un **objetivo** (ej. "Quiero crear un canal de finanzas"), y el Agente se encarga de la estrategia.
- **Proyectos con Memoria**: Un "Proyecto" ahora representa una entidad viva y persistente (un canal, una marca, un cliente). Conserva contexto: nicho, audiencia, estilo, historial, y preferencias.
- **Investigación Autónoma**: El sistema es capaz de buscar contenido por sí mismo basándose en el contexto del proyecto (ej. buscando tendencias en YouTube).
- **El Usuario Aprueba, la IA Ejecuta**: La intervención humana se reserva para decisiones estratégicas o confirmaciones clave (ej. "Encontré estos 3 vídeos relevantes, ¿cuál proceso?").

## Principios de Valor
1. **Reducción de Carga Cognitiva**: El usuario no debe pensar en configuraciones técnicas, URLs o herramientas. Solo en objetivos de negocio y contenido.
2. **Contexto Permanente**: Cada interacción enriquece al proyecto. Nunca se empieza desde cero.
3. **Reutilización**: Todo el pipeline de ingeniería (descarga, limpieza, análisis LLM) construido en RC1 se mantiene como el "motor" subyacente que el Agente orquesta de forma invisible.
