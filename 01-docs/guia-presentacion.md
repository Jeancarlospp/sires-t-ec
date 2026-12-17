# Guía para las diapositivas y el guion de la exposición

Instrucciones para la persona o el agente de IA que prepare **las diapositivas** y **el guion en PDF** de la exposición de SIRES-T EC. Léela entera antes de empezar y no inventes datos: todo lo que se afirme debe existir en el código o en [01-docs](.).

Fuentes que debes leer primero:

- [modelo-amenazas.md](modelo-amenazas.md): amenazas (AM-xx), controles (CTL-xx), riesgos aceptados (R-xx).
- [agilidad-criptografica.md](agilidad-criptografica.md): inventario criptográfico y cómo se reemplaza un algoritmo.
- [estado.md](estado.md): qué está hecho y las cifras de pruebas.
- [plan-de-trabajo.md](plan-de-trabajo.md): roles (sección 4), escenarios E1–E8 (sección 10), red y máquina virtual (sección 12).

## 1. El enfoque: todo es seguridad

La materia es **Ingeniería de la Seguridad de Software**. La interfaz del sistema habla en lenguaje de producto, pero **la exposición se basa en seguridad**: cada concepto que se explique debe responder a tres preguntas.

1. **¿Qué amenaza?** Quién ataca y cómo (actor y técnica MITRE ATT&CK; código AM-xx).
2. **¿Qué control?** Qué hace el sistema para impedirlo o detectarlo (CTL-xx), y **por qué ese y no otro**.
3. **¿Cómo se demuestra?** Qué pantalla, prueba automática o escenario lo prueba en vivo.

Si una diapositiva no responde a las tres, sobra o hay que rehacerla. Ni siquiera la diapositiva de "qué hace el sistema" es comercial: presenta el problema de seguridad (títulos falsificados, fraude interno, datos personales expuestos).

**Ideas del docente que deben aparecer de forma explícita:**

- Certificados y firma electrónica.
- Confidencialidad (cifrado en reposo; datos mínimos en bitácora y correos).
- **Agilidad criptográfica:** "si mañana nuestra criptografía es vulnerable, ¿cómo la cambiamos?".
- Roles y separación de funciones.
- Hash con verificación independiente (testigos externos, validación pública).
- **"No toda seguridad es buena":** controles justificados frente a riesgos aceptados.
- Niveles de protección según el riesgo.
- El documento como prueba, al estilo de un documento notarizado.
- Diagrama de red.
- Ley Orgánica de Protección de Datos Personales.
- Enfoque en el mundo real.

## 2. Reglas de diseño de las diapositivas

**Tono:** profesional y empresarial, como la presentación de un producto ante un comité técnico. Sin nombres de expositores ni "parte de…" ni división por persona. Sin "demo", "prototipo" ni "datos ficticios" en las diapositivas.

**Prohibido (diseño genérico de IA):**

- Degradados morados o azules neón, íconos de stock sueltos y fondos con circuitos o candados brillantes.
- Emojis, viñetas de diez líneas y tarjetas idénticas repetidas en cuadrícula.
- Títulos del tipo "Introducción" o "Conclusiones" sin mensaje.

**Identidad visual** (la misma de la aplicación, en `app/globals.css`):

| Elemento | Valor |
|---|---|
| Fondo principal | Azul tinta `#0F1E3D` (o papel `#F7F5F0` en diapositivas de contenido denso) |
| Acento | Latón `#C9A45C`, para cifras clave y la palabra destacada del título |
| Verificado / correcto | Verde `#2E8F74` |
| Alerta / ataque | Rojo sobrio `#C2453D`, solo para el lado del atacante |
| Títulos | Serif de alto contraste (Instrument Serif); cuerpo en Geist o Inter |
| Motivo | Guilloché (líneas finas entrelazadas, como en billetes y diplomas) en una esquina, al 10–15 % de opacidad. Es la metáfora visual de "documento difícil de falsificar" |

**Composición:**

- 16:9. Una idea por diapositiva. El título es una **afirmación** ("Una sesión robada no alcanza para firmar"), no un tema ("Reautenticación").
- Máximo unas 30 palabras de texto por diapositiva, sin contar los diagramas.
- **Cada diapositiva de control lleva un diagrama propio** dibujado con formas: flechas, cajas, carriles, líneas de tiempo. No uses capturas pegadas sin contexto; si muestras una captura, recórtala y señala con un recuadro latón lo que importa.
- Patrón recomendado para los controles: dos columnas **"El atacante intenta" (rojo) → "El sistema responde" (verde)**, y abajo una línea gris con la referencia `AM-xx · CTL-xx · T-xxxx`.
- Cifras grandes en latón cuando hay evidencia: "463/463 rechazos correctos", "97 pruebas automáticas".

## 3. Estructura de las diapositivas (14 diapositivas, unos 15 minutos)

Cada fila dice qué afirma la diapositiva, qué diagrama lleva y de dónde sale el contenido.

| # | Título (afirmación) | Diagrama o figura | Contenido y fuente |
|---|---|---|---|
| 1 | SIRES-T EC: títulos universitarios que se pueden comprobar | Portada: logo, guilloché y una línea de valor | Sin nombres. Subtítulo: "Emisión, firma, registro y entrega de títulos con integridad verificable" |
| 2 | Un título falso cuesta poco y se detecta tarde | Tres tarjetas de riesgo: falsificación externa, fraude interno, exposición de datos personales | Problema real: el proceso en papel no deja rastro ni permite validar. Actores AT1, AT2 y AT3 del modelo |
| 3 | Cinco etapas, una sola puerta para cada cambio | Carril horizontal: Solicitud → Revisión → Firma → SNIESE → Entrega, con el rol encima de cada etapa y un candado latón entre etapas | Máquina de estados y transiciones (CTL-13); roles (plan, sección 4) |
| 4 | Así se ve la red: solo la aplicación da la cara | Diagrama de red: Internet → proxy TLS → app; PostgreSQL y Mailpit solo en 127.0.0.1; SNIESE y Contraloría como externos | CTL-23; plan, sección 12 (el mismo diagrama de Network Notepad) |
| 5 | Pensamos como el atacante antes de escribir código | Matriz o mapa de calor: 34 amenazas por probabilidad e impacto; destacar las críticas | Modelo de amenazas con MITRE ATT&CK; cada control enlazado a su amenaza |
| 6 | Una contraseña robada no basta para entrar | Flujo del ingreso: contraseña (Argon2id) → código al correo → sesión nueva en cookie httpOnly; al costado, bloqueo tras 5 fallos | CTL-01 a CTL-05. Por qué el MFA es solo para el personal: su cuenta aprueba y firma, la del graduado no ("niveles según el riesgo") |
| 7 | Nadie aprueba y firma el mismo título | Dos personas y un trámite; flecha cortada en rojo cuando la misma persona intenta ambas cosas; autorización por trámite en el servidor | CTL-06 y CTL-14; escenario E5 (`ente.mixto`), E6 (trámite ajeno: 403) |
| 8 | Una sesión robada no alcanza para firmar | Línea de tiempo: ingreso → firma bloqueada → pide código nuevo → 5 minutos para firmar → vuelve a bloquearse | CTL-15. Detalle real: el código del ingreso **no** habilita la firma |
| 9 | Cada título lleva su propia prueba de autenticidad | Documento → SHA-256 → firma JWS con certificado vigente (`kid`) → registro SNIESE → validación pública, que calcula la huella en el navegador | CTL-16 y CTL-17; `/verificar`. Analogía del documento notarizado: el sello lo da un tercero |
| 10 | Si alguien borra su rastro, dos testigos lo delatan | Cadena de bloques de eventos (cada uno con el hash del anterior) y dos flechas de anclaje: SNIESE (en cada remisión) y Contraloría (cierre del día) | CTL-19, CTL-20, CTL-22 y CTL-27; escenario E8: alterar y recalcular la cadena se detecta por los testigos |
| 11 | Si mañana un algoritmo cae, lo cambiamos sin perder nada | Tabla visual del inventario criptográfico (uso, algoritmo, cómo se marca, cómo se migra) y un ciclo Alerta → Convivencia → Migración → Retiro | [agilidad-criptografica.md](agilidad-criptografica.md). Ejemplo real implementado: las contraseñas con parámetros viejos se recalculan solas al ingresar. Mencionar firmas postcuánticas (ML-DSA) como destino |
| 12 | Protegemos los datos personales por diseño | Ciclo de vida del dato: recolección mínima → cifrado AES-256-GCM en reposo → bitácora solo con identificadores → correos sin datos sensibles | LOPDP; CTL-07, CTL-10, CTL-11, CTL-21, CTL-22 y CTL-24; archivos maliciosos rechazados (E7) |
| 13 | No toda seguridad es buena: lo que decidimos no hacer | Balanza: controles adoptados frente a riesgos aceptados (R-xx) con su motivo | Riesgos aceptados R-01 a R-11 del modelo, cada uno con su motivo y su condición de revisión. Ejemplos: claves de firma cifradas en el servidor y no en un HSM (R-02), bloqueo de 15 minutos que un atacante puede provocar (R-06), ventana de un día tras el último anclaje (R-10). Decisiones de proporción: MFA solo para el personal (CTL-03) y no cifrar dos veces sin una amenaza que lo pida |
| 14 | Lo probamos como lo haría un atacante | Tres cifras grandes: rechazos correctos del script de acceso, pruebas automáticas y escenarios E1–E8 superados | `estado.md`. Cierre con el trabajo futuro: módulo académico real, agilidad completa y TLS 1.3 |

## 4. El guion (PDF)

Un documento en PDF, en español, que diga **qué decir, qué pantalla mostrar y en qué orden**. Formato por bloque:

```
Bloque N · Diapositiva o pantalla · Duración
Qué mostrar: ruta exacta, cuenta y acción.
Qué decir: 3 a 5 frases, siempre amenaza → control → evidencia.
Si preguntan: 1 o 2 respuestas cortas preparadas.
```

### 4.1 Preparación (antes de exponer)

```powershell
npx --yes pnpm@12.26.0 db:reset
npx --yes pnpm@12.26.0 dev
```

- Pestañas abiertas: http://localhost:3000 y http://localhost:8025 (Mailpit, donde llegan los códigos).
- Contraseña de todas las cuentas: la del [README](../README.md#cuentas-de-demo).
- Ten descargado de antemano un título emitido y una copia alterada de un byte, para la validación pública.

### 4.2 Recorrido en vivo (dentro de la exposición, unos 8 minutos)

| Paso | Pantalla y cuenta | Acción | Qué decir (idea central) | Control |
|---|---|---|---|---|
| 1 | `/` (portada) | Mostrar en 10 segundos | El producto habla en lenguaje del usuario; la seguridad está en cada paso aunque no se anuncie | — |
| 2 | `/ingresar` como `est.ana` (cédula 1701234567) | Ingresar y solicitar el título | Los datos del título vienen del sistema académico en el servidor, no del formulario: nadie puede "subirse" la nota | CTL-07 |
| 3 | `/ente/ingresar` como `verificador1` | Contraseña y luego el código desde Mailpit | Con la contraseña robada sola no se entra: hace falta el correo | CTL-03 |
| 4 | Solicitudes → expediente de Ana | Tomar, lista de control y aprobar | Una sola puerta para cada cambio de estado, y cada consulta del expediente queda registrada | CTL-13, CTL-20 |
| 5 | `/ente/emision` como `firmante1` | Intentar firmar, ver el rechazo, pedir el código y firmar acta y título | Una sesión robada no alcanza para firmar | CTL-15 |
| 6 | Igual, como `ente.mixto` | Intentar firmar un trámite que él aprobó | Separación de funciones: quien aprueba no firma | CTL-14 |
| 7 | `/ente/sniese` como `registro1` | Servicio "Sin servicio", enviar, volver a "Disponible" y "Reintentar pendientes" | Un solo registro aunque el servicio caiga; la huella de la bitácora viaja en cada envío | RNF-20, CTL-19 |
| 8 | Emisión → habilitar entrega; luego Ana descarga | Descargar el PDF | No se entrega sin registro oficial | CTL-13 |
| 9 | `/verificar` sin sesión | Subir el PDF original (auténtico) y la copia alterada (sin coincidencias) | Verificación independiente: un byte cambiado se detecta; el archivo no sale del equipo y no se muestra la cédula | CTL-17 |
| 10 | `/ente/auditoria` como `auditor1` | "Cerrar el día", verificar, "Alterar y recalcular la cadena" y verificar de nuevo | Aunque el atacante recalcule toda la cadena, los testigos externos tienen la huella original | CTL-19 |
| 11 | Misma pantalla, conciliación | Mostrar el título huérfano | Fraude interno: un título firmado sin aprobación aparece solo | CTL-27 |
| 12 | Terminal | `npx --yes tsx scripts/seguridad/acceso.ts` | Probamos cada ruta como lo haría un atacante: sin sesión, sin permiso y con un trámite ajeno | CTL-06 |

**Plan B:** si algo falla en vivo, ten capturas de cada paso en el anexo del guion y sigue con la siguiente diapositiva. Nunca depures frente al público.

### 4.3 Preguntas probables y respuestas cortas

- **¿Por qué no MFA para el graduado?** Por riesgo y proporción: su cuenta no aprueba ni firma. El MFA está donde el daño es alto (CTL-03). Es un riesgo aceptado y documentado, y se puede activar.
- **¿Qué pasa si un algoritmo se vuelve inseguro?** Cada dato protegido dice con qué se protegió. Agregamos el nuevo, convivimos y migramos sin perder lo emitido. Las contraseñas ya se migran solas al ingresar.
- **¿Y si el administrador de la base altera la bitácora?** Un trigger impide modificar y borrar. Si lo desactiva y recalcula la cadena, no coincide con la huella que tienen el SNIESE y la Contraloría.
- **¿El validador público permite buscar títulos?** No. Sin la huella exacta del PDF no se encuentra nada, y la respuesta no incluye la cédula.
- **¿Cómo cumplen la LOPDP?** Aviso de privacidad con aceptación, datos mínimos, cifrado en reposo y bitácora sin datos personales.

### 4.4 Cómo generar el PDF del guion

- Usa la habilidad o herramienta de PDF disponible. Página A4, tipografía legible (11–12 pt) y la misma paleta de la sección 2 en títulos y bandas.
- Estructura: portada sin nombres → índice → preparación → un bloque por diapositiva (sección 3) → recorrido en vivo (sección 4.2) → preguntas → anexo de capturas.
- Guarda el PDF en `01-docs/presentacion/` (carpeta de Andrea; coordina con ella) y actualiza [estado.md](estado.md).

## 5. Lista de control final

- [ ] Ninguna diapositiva tiene nombres de expositores, "demo" ni "datos ficticios".
- [ ] Cada diapositiva de control dice amenaza, control y evidencia, con su referencia `AM · CTL · ATT&CK`.
- [ ] Hay una diapositiva de agilidad criptográfica y otra de "no toda seguridad es buena".
- [ ] El diagrama de red coincide con el de Network Notepad y con `docker-compose.yml`.
- [ ] Las cifras salen de [estado.md](estado.md) y se comprobaron ese mismo día con `pnpm check` y el script de acceso.
- [ ] El guion indica, para cada paso, la ruta, la cuenta y la acción exactas.
- [ ] Cada diapositiva lleva un diagrama propio, sin íconos de stock ni degradados genéricos.
