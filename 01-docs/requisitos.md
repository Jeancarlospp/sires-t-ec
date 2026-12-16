# Especificación de requisitos: SIRES-T EC

**Sistema rápido de emisión y seguimiento de títulos a graduados (Ecuador, nivel universitario)**

| Campo | Valor |
|---|---|
| Versión | 0.5 (borrador para revisión) |
| Fecha | 2026-12-16 |
| Fuente principal | Diagrama de flujo del proceso (Estudiante, Ente Universitario, MINEDEC - SNIESE) |

## 1. Propósito

Cuando un estudiante termina su carrera, la universidad debe verificar sus requisitos, emitir el acta consolidada y el título, registrarlo en el SNIESE y entregarlo. SIRES-T EC gestiona ese proceso en línea, controla los plazos y permite al estudiante saber en qué etapa está su trámite.

**Objetivos**

1. Reducir el tiempo entre la solicitud y la entrega del título.
2. Mostrar al estudiante el estado de su trámite sin que tenga que acudir a secretaría.
3. Registrar el título en el SNIESE dentro del plazo legal y antes de entregarlo.
4. Proteger los datos personales y evitar la emisión o alteración fraudulenta de títulos.

## 2. Alcance

| Incluye | No incluye |
|---|---|
| Solicitud de título en línea y carga de documentos | Matrícula, calificaciones y malla curricular |
| Verificación de identidad, documentos y requisitos | Proceso de titulación (tesis, examen complexivo) |
| Observaciones y subsanación | Validación interna que realiza el MINEDEC |
| Emisión del acta consolidada y del título | Conexión con el SNIESE real; reconocimiento de títulos extranjeros |
| Remisión al SNIESE y corrección de observaciones | Títulos honoríficos |
| Entrega electrónica del título, registro de la entrega física y custodia del expediente | Reemplazo de la consulta pública oficial del SNIESE |
| Seguimiento, notificaciones, reportes y auditoría | Cobro de aranceles en línea |
| | Impresión y envío a domicilio del título físico |

**Límite con el MINEDEC.** El MINEDEC - SNIESE es externo. El sistema prepara y remite la información y registra la respuesta, pero no decide si un título es válido. En este proyecto el SNIESE se simula: no hay conexión con el servicio real y los registros generados no tienen validez oficial.

## 3. Actores

Los actores son los tres participantes del diagrama, más el sistema académico como fuente de datos. El Ente Universitario es un solo rol que reúne todos los permisos internos.

| Actor | Tipo | Responsabilidad |
|---|---|---|
| Estudiante | Usuario | Solicita el título, subsana observaciones, da seguimiento y confirma la recepción |
| Ente Universitario | Usuario | Verifica, emite, firma, remite, entrega, administra y audita los trámites |
| MINEDEC - SNIESE | Externo | Valida la información, notifica observaciones, registra el título y habilita la consulta pública |
| Sistema académico | Externo | Provee datos de identidad, carrera y requisitos cumplidos |

**Permisos del Ente Universitario**

| Área | Permisos |
|---|---|
| Gestión del trámite | Verificar identidad, documentos y requisitos; registrar observaciones; aprobar |
| Emisión | Generar y firmar electrónicamente el acta y el título |
| Registro | Remitir al SNIESE, corregir observaciones y guardar el registro oficial |
| Entrega | Habilitar el título electrónico y registrar la entrega física |
| Administración | Gestionar usuarios, plazos, documentos requeridos y plantillas |
| Auditoría | Consultar la bitácora y los expedientes cerrados, solo en modo lectura |

Aunque el rol es único, cada persona usa su propia cuenta para que la bitácora identifique quién realizó cada acción.

## 4. Flujo del proceso

### 4.1 Diagrama

```mermaid
flowchart TD
    subgraph EST["Estudiante"]
        INI(["Inicio: carrera y requisitos aprobados"])
        E1["Solicitar título universitario"]
        E2["Subsanar observaciones"]
        E3["Recibir y verificar título"]
        FIN(["Fin"])
    end
    subgraph UNI["Ente Universitario"]
        U1["Recibir solicitud"]
        U2["Verificar identidad y documentación"]
        D1{"¿Cumple requisitos legales y académicos?"}
        U3["Notificar inconsistencias"]
        U4["Emitir título y acta correspondiente"]
        U5["Remitir información para registro"]
        U6["Corregir información observada"]
        U7["Entregar título y custodiar expediente"]
    end
    subgraph MIN["MINEDEC - SNIESE"]
        M1["Recibir y validar información"]
        D2{"¿Información válida y consistente?"}
        M2["Notificar observaciones"]
        M3["Registrar oficialmente el título"]
        M4["Habilitar consulta pública"]
    end
    INI --> E1 --> U1 --> U2 --> D1
    D1 -- No --> U3 --> E2 --> U2
    D1 -- Sí --> U4 --> U5 --> M1 --> D2
    D2 -- No --> M2 --> U6 --> U5
    D2 -- Sí --> M3 --> M4 --> U7 --> E3 --> FIN
```

### 4.2 Flujo principal

| Paso | Responsable | Actividad | Estado resultante |
|---|---|---|---|
| P1 | Estudiante | Solicita el título, con carrera y requisitos ya aprobados | `ENVIADA` |
| P2 | Ente Universitario | Recibe la solicitud e inicia su revisión | `EN_VERIFICACION` |
| P3 | Ente Universitario | Verifica identidad, documentos y requisitos legales y académicos | `APROBADA` |
| P4 | Ente Universitario | Emite y firma el acta consolidada y el título | `TITULO_EMITIDO` |
| P5 | Ente Universitario | Remite la información para registro | `REMITIDA_SNIESE` |
| P6 | MINEDEC - SNIESE | Valida la información y registra oficialmente el título | `REGISTRADA` |
| P7 | MINEDEC - SNIESE | Habilita la consulta pública | `LISTA_PARA_ENTREGA` |
| P8 | Ente Universitario | Entrega el título electrónico y custodia el expediente | `ENTREGADA` |
| P9 | Estudiante | Recibe y verifica el título | `FINALIZADA` |

### 4.3 Flujos alternos

**FA-1. La solicitud no cumple los requisitos (desde P3)**

1. El Ente Universitario registra las inconsistencias y el sistema notifica al estudiante. Estado: `OBSERVADA`.
2. El estudiante subsana las observaciones y reenvía.
3. El trámite vuelve a P3. Estado: `EN_VERIFICACION`.

Este ciclo tiene dos límites, que no aparecen en el diagrama:

- **Tiempo:** si el estudiante no reenvía en 30 días desde la notificación, el trámite pasa a `CERRADA`. Puede iniciar una solicitud nueva.
- **Intentos:** si el quinto reenvío tampoco cumple, el trámite pasa a `ATENCION_PRESENCIAL`. El estudiante acude a secretaría y el Ente Universitario decide, con un motivo, si reanuda la verificación o cierra el trámite.

**FA-2. El SNIESE observa la información (desde P6)**

1. El MINEDEC notifica las observaciones. Estado: `OBSERVADA_SNIESE`.
2. El Ente Universitario corrige la información observada.
3. El trámite vuelve a P5. Estado: `REMITIDA_SNIESE`.

**FA-3. El estudiante encuentra un error al verificar el título (desde P9)**

Este caso no aparece en el diagrama. Se propone que el estudiante reporte el error y que el trámite permanezca en `ENTREGADA` hasta que la universidad lo resuelva. Si hay que modificar el registro, la responsable es la universidad (RRA, art. 86).

**FA-4. El estudiante solicita también el título físico (desde P8)**

1. El estudiante solicita la entrega física.
2. El Ente Universitario le notifica cuándo y dónde retirarlo.
3. El Ente Universitario verifica la identidad de quien retira y registra la entrega.

La entrega física es opcional y tiene su propio estado (`NO_SOLICITADA`, `PENDIENTE`, `ENTREGADO`). No impide que el trámite llegue a `FINALIZADA` con el título electrónico.

### 4.4 Transiciones permitidas

```mermaid
stateDiagram-v2
    [*] --> ENVIADA
    ENVIADA --> EN_VERIFICACION
    EN_VERIFICACION --> OBSERVADA
    OBSERVADA --> EN_VERIFICACION
    OBSERVADA --> CERRADA: 30 días sin respuesta
    EN_VERIFICACION --> ATENCION_PRESENCIAL: quinto intento no conforme
    ATENCION_PRESENCIAL --> EN_VERIFICACION
    ATENCION_PRESENCIAL --> CERRADA
    EN_VERIFICACION --> APROBADA
    APROBADA --> TITULO_EMITIDO
    TITULO_EMITIDO --> REMITIDA_SNIESE
    REMITIDA_SNIESE --> OBSERVADA_SNIESE
    OBSERVADA_SNIESE --> REMITIDA_SNIESE
    REMITIDA_SNIESE --> REGISTRADA
    REGISTRADA --> LISTA_PARA_ENTREGA
    LISTA_PARA_ENTREGA --> ENTREGADA
    ENTREGADA --> FINALIZADA
    FINALIZADA --> [*]
    CERRADA --> [*]
```

## 5. Reglas de negocio

| ID | Regla | Origen |
|---|---|---|
| RN-01 | Solo puede solicitar el título quien tenga aprobados la carrera y todos los requisitos de graduación. | Diagrama; RRA art. 85 |
| RN-02 | No se emite el título si existen observaciones sin resolver. | Diagrama |
| RN-03 | El acta consolidada contiene los datos de identificación del estudiante, el registro de calificaciones y el tipo y número de horas de servicio a la comunidad mediante prácticas preprofesionales o pasantías. | RRA art. 85 |
| RN-04 | El título se registra en el SNIESE en un máximo de 45 días desde la emisión del acta consolidada. | RRA art. 85 |
| RN-05 | El título se entrega solo después de su registro en el SNIESE. | Diagrama; RRA art. 85 |
| RN-06 | Las observaciones del SNIESE no reinician el plazo de 45 días. | Interpretación propuesta de RN-04 |
| RN-07 | Cada acción del Ente Universitario queda asociada a una persona. No se permiten cuentas compartidas. | Control propuesto |
| RN-08 | Existe como máximo un trámite activo por estudiante y carrera. | Control propuesto |
| RN-09 | El acta y el título firmados no se editan. Una corrección genera una versión nueva y conserva la anterior. | Control propuesto |
| RN-10 | El título oficial del sistema es electrónico. La entrega física es opcional y también exige el registro previo en el SNIESE. | Decisión del proyecto; RN-05 |
| RN-11 | El estudiante tiene 30 días desde cada notificación de observaciones para subsanar. Si no responde, el trámite se cierra. | Decisión del proyecto |
| RN-12 | El estudiante tiene un máximo de 5 intentos de subsanación por trámite. Cada reenvío cuenta como un intento. | Decisión del proyecto |
| RN-13 | RN-11 y RN-12 no se aplican a las correcciones que pide el SNIESE, que dependen del plazo de RN-04. | Decisión del proyecto |
| RN-14 | Conservación: acta, título y constancias de registro y entrega, permanente; documentos de respaldo, 2 años desde la entrega electrónica; trámites cerrados sin título, 1 año desde el cierre. | Decisión del proyecto |

## 6. Requisitos funcionales

Prioridad: **M** (imprescindible), **S** (importante), **C** (deseable).

### 6.1 Acceso y usuarios

| ID | Requisito | Criterio de aceptación | Prior. |
|---|---|---|---|
| RF-01 | El sistema debe autenticar a todos los usuarios antes de darles acceso a trámites. | Sin sesión válida, toda ruta privada se rechaza; con credenciales válidas, el usuario accede a sus trámites. | M |
| RF-02 | El sistema debe autorizar cada acción según el rol (Estudiante o Ente Universitario) y la relación del usuario con el trámite. | Un estudiante que pide un trámite ajeno recibe una denegación, aunque conozca su identificador. | M |
| RF-03 | El Ente Universitario debe poder crear y desactivar las cuentas de su personal. | Una cuenta nueva puede iniciar sesión; al desactivarla, sus sesiones se cierran y no puede volver a entrar. | M |

### 6.2 Solicitud

| ID | Requisito | Criterio de aceptación | Prior. |
|---|---|---|---|
| RF-04 | El estudiante debe poder solicitar el título de una carrera culminada. | Si no cumple RN-01 o RN-08, la solicitud se bloquea y se indica el motivo. | M |
| RF-05 | El sistema debe precargar los datos personales y académicos desde el sistema académico. | Los datos mostrados coinciden con los del sistema académico; el estudiante puede reportar un error, pero no editar los académicos. | S |
| RF-06 | El estudiante debe poder adjuntar los documentos requeridos. | Un archivo con tipo y tamaño permitidos queda en el trámite; cualquier otro se rechaza e indica el motivo. | M |
| RF-07 | El sistema debe asignar un código único de trámite y emitir un comprobante de recepción. | Dos trámites nunca comparten código; el comprobante muestra código, fecha y hora. | M |

### 6.3 Verificación y subsanación

| ID | Requisito | Criterio de aceptación | Prior. |
|---|---|---|---|
| RF-08 | El sistema debe mostrar al Ente Universitario una bandeja con las solicitudes recibidas. | Toda solicitud nueva aparece en la bandeja, ordenada por antigüedad. | S |
| RF-09 | El sistema debe validar el formato de la identificación. | Rechaza una cédula con dígito verificador incorrecto y acepta pasaporte para extranjeros. | M |
| RF-10 | El Ente Universitario debe verificar identidad, documentos y requisitos mediante una lista de control. | No se puede aprobar con ítems pendientes o no conformes. | M |
| RF-11 | El Ente Universitario debe poder registrar inconsistencias por documento o requisito. | Cada observación lleva una descripción y pasa el trámite a `OBSERVADA`. | M |
| RF-12 | El estudiante debe poder subsanar cada observación y reenviar la solicitud. | Solo reenvía si respondió todas; se conservan los documentos anteriores. | M |
| RF-34 | El sistema debe controlar el plazo de subsanación y cerrar el trámite al vencer (RN-11). | Avisa al estudiante cuando faltan 7 y 1 días; al vencer, pasa a `CERRADA` y le notifica el motivo. | M |
| RF-35 | El sistema debe contar los intentos de subsanación y bloquear nuevos reenvíos al agotarlos (RN-12). | El estudiante ve los intentos restantes; si el quinto no cumple, el trámite pasa a `ATENCION_PRESENCIAL`. | M |
| RF-36 | El Ente Universitario debe poder reanudar o cerrar un trámite en `ATENCION_PRESENCIAL`. | Exige un motivo, que queda en la bitácora; al reanudar, el trámite vuelve a `EN_VERIFICACION` sin habilitar más reenvíos. | M |

### 6.4 Emisión

| ID | Requisito | Criterio de aceptación | Prior. |
|---|---|---|---|
| RF-13 | El sistema debe generar el acta consolidada y el título a partir de los datos verificados. | Ambos documentos coinciden con los datos verificados y el acta contiene todos los elementos de RN-03. | M |
| RF-14 | El Ente Universitario debe poder firmar electrónicamente el acta y el título. | Pide de nuevo la autenticación multifactor antes de firmar; rechaza un certificado vencido o revocado. | M |
| RF-15 | El sistema debe asignar un número único a cada título. | No existen dos títulos con el mismo número. | M |
| RF-16 | El sistema debe guardar un hash criptográfico de cada documento emitido. | Si se altera el archivo, la comprobación de integridad falla. | M |

### 6.5 Registro en el SNIESE

| ID | Requisito | Criterio de aceptación | Prior. |
|---|---|---|---|
| RF-17 | El sistema debe preparar la información de registro y validar que esté completa antes de remitirla. | Si falta un campo obligatorio, no se remite y se indica cuál. | M |
| RF-18 | El sistema debe remitir la información y guardar constancia del envío. | Quedan registrados fecha, usuario y contenido enviado. | M |
| RF-19 | El sistema debe registrar las observaciones del SNIESE y permitir corregir y remitir de nuevo. | Tras corregir, se puede remitir de nuevo; se conserva el historial de cada envío y su respuesta. | M |
| RF-20 | El sistema debe guardar el número y la fecha de registro oficial, y confirmar que la consulta pública está habilitada. | Sin estos datos, el trámite no pasa a `LISTA_PARA_ENTREGA`. | M |
| RF-21 | El sistema debe calcular y alertar el vencimiento del plazo de 45 días. | Avisa al Ente Universitario cuando faltan 15, 5 y 1 días (valores configurables). | M |
| RF-37 | El sistema debe incluir un simulador del SNIESE que reciba envíos, los registre u observe y ofrezca una consulta pública simulada. | Permite reproducir tres casos: registro exitoso, información observada y servicio no disponible. Toda respuesta se identifica como simulada. | M |

### 6.6 Entrega y custodia

| ID | Requisito | Criterio de aceptación | Prior. |
|---|---|---|---|
| RF-22 | El Ente Universitario debe poder habilitar la entrega del título electrónico. | Se bloquea si no hay registro oficial (RN-05); guarda fecha y responsable. | M |
| RF-32 | El estudiante debe poder solicitar la entrega física del título. | Solo está disponible con el registro oficial confirmado; la entrega pasa a `PENDIENTE`. | S |
| RF-33 | El Ente Universitario debe poder registrar la entrega física. | Guarda fecha, lugar, responsable, nombre e identificación de quien retira y constancia firmada; si retira un tercero, exige la autorización. | M |
| RF-23 | El estudiante debe poder descargar el título, confirmar su recepción o reportar un error. | La confirmación pasa el trámite a `FINALIZADA`; el reporte sigue FA-3. | M |
| RF-24 | El sistema debe conservar el expediente en modo de solo lectura tras la entrega, durante los plazos de RN-14. | Incluye solicitud, documentos, acta, título, envíos y constancias de entrega. Solo se puede añadir la constancia de una entrega física posterior. | M |
| RF-38 | El sistema debe eliminar de forma segura y automática los documentos cuyo plazo de conservación venció (RN-14). | Al día siguiente del vencimiento, el documento ya no se puede consultar ni descargar; los permanentes siguen disponibles y la bitácora registra qué se eliminó y cuándo. | M |

### 6.7 Seguimiento, reportes y auditoría

| ID | Requisito | Criterio de aceptación | Prior. |
|---|---|---|---|
| RF-25 | El estudiante debe poder ver el estado actual, el historial y el siguiente paso de su trámite. | Cada cambio de estado aparece con fecha y hora. | M |
| RF-26 | El sistema debe notificar por correo y en la aplicación los cambios de estado y las observaciones. | Cada cambio de estado genera ambos avisos en 5 minutos o menos; el correo no incluye datos sensibles ni adjunta el título. | M |
| RF-27 | El Ente Universitario debe poder buscar y filtrar trámites. | Filtra por código, identificación, carrera, estado y fechas, y devuelve solo los trámites que cumplen todos los filtros. | S |
| RF-28 | El sistema debe generar reportes de tiempos por etapa, trámites observados y plazos por vencer. | Los totales coinciden con los trámites del período elegido y el reporte se exporta en PDF y CSV. | S |
| RF-29 | El sistema debe registrar en una bitácora los accesos y las acciones sobre trámites. | Guarda usuario, acción, fecha, origen y resultado. | M |
| RF-30 | El Ente Universitario debe poder configurar plazos, número de intentos, documentos requeridos y plantillas. | El cambio queda en la bitácora y no altera trámites finalizados ni cerrados. | S |
| RF-31 | El sistema debe ofrecer un código QR para comprobar la autenticidad del documento emitido. | El QR de un documento auténtico muestra datos mínimos y el enlace a la consulta simulada; un código inexistente se informa como no válido. | C |

## 7. Requisitos no funcionales

Las metas numéricas son propuestas del equipo, salvo las que citan una norma.

### 7.1 Seguridad

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| RNF-01 | Todo el tráfico usa TLS 1.2 o superior. | El escaneo TLS no encuentra conexiones sin cifrar ni versiones anteriores a 1.2. |
| RNF-02 | Los documentos y los datos personales se cifran en reposo con AES-256 o equivalente. | Los archivos y respaldos leídos directamente del almacenamiento son ilegibles sin la clave. |
| RNF-03 | Las contraseñas se almacenan con Argon2id o bcrypt, con sal única. | La base de datos no contiene contraseñas en texto plano, y dos contraseñas iguales producen hashes distintos. |
| RNF-04 | El Ente Universitario usa autenticación multifactor. | Con contraseña correcta y sin segundo factor, el acceso se rechaza. |
| RNF-05 | Tras 5 intentos fallidos se limita el acceso temporalmente; la sesión del Ente Universitario expira tras 15 minutos de inactividad. | El sexto intento se rechaza durante 15 minutos; tras 15 minutos sin actividad se pide iniciar sesión. |
| RNF-06 | La autorización se valida en el servidor, con mínimo privilegio y denegación por defecto. | El 100 % de las pruebas de acceso no autorizado por rol y por trámite se rechaza en el servidor. |
| RNF-07 | Toda entrada se valida en el servidor y los archivos se analizan contra malware antes de estar disponibles. | Las pruebas de inyección no tienen efecto y el archivo de prueba EICAR se rechaza. |
| RNF-08 | Ningún usuario, incluido el Ente Universitario, puede editar o borrar la bitácora; el sistema permite detectar alteraciones. | Todo intento de edición o borrado se rechaza, y una alteración directa en la base de datos se detecta. |
| RNF-09 | Las claves y los secretos no se guardan en el código ni en el repositorio. | El escaneo de secretos del repositorio y su historial da cero hallazgos. |
| RNF-10 | No se publica una versión con vulnerabilidades críticas o altas conocidas, según OWASP Top 10. | Los análisis SAST, DAST y de dependencias dan cero hallazgos críticos o altos antes de publicar. |

### 7.2 Privacidad (LOPDP)

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| RNF-11 | Se recogen solo los datos necesarios y se informa al titular sobre la finalidad del tratamiento. | Cada dato solicitado tiene una finalidad documentada y el aviso de privacidad se muestra antes de enviar la solicitud. |
| RNF-12 | Las solicitudes de acceso y rectificación se atienden en máximo 15 días (arts. 13 y 14). | El 100 % de las solicitudes registradas tiene respuesta en 15 días o menos. |
| RNF-13 | Una vulneración de datos se notifica a la autoridad en el término de 5 días (art. 43) y al titular en el de 3 días cuando exista riesgo para sus derechos (art. 46). | En un simulacro, ambas notificaciones quedan listas y fechadas dentro de su término. |
| RNF-14 | La protección de datos se aplica desde el diseño y por defecto (art. 39). | Existe un análisis de riesgos aprobado antes del desarrollo, y cada riesgo alto tiene un control asignado. |

### 7.3 Rendimiento, disponibilidad y calidad

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| RNF-15 | El 95 % de las consultas responde en 2 segundos o menos con 200 usuarios concurrentes. | Una prueba de carga de 10 minutos cumple la meta con menos de 1 % de errores. |
| RNF-16 | La verificación inicial termina en 3 días laborables o menos en el 90 % de los casos. | El reporte mensual (RF-28) muestra 90 % o más de casos dentro del plazo. |
| RNF-17 | El título se emite en 5 días laborables o menos desde la aprobación en el 90 % de los casos. | El reporte mensual (RF-28) muestra 90 % o más de casos dentro del plazo. |
| RNF-18 | La disponibilidad mensual es de al menos 99,5 %. | El monitoreo registra como máximo 3,6 horas de caída en un mes de 30 días. |
| RNF-19 | Hay respaldos diarios cifrados, con RPO de 24 horas y RTO de 4 horas. | Una restauración trimestral termina en 4 horas o menos y pierde como máximo 24 horas de datos. |
| RNF-20 | Si el SNIESE no está disponible, el envío queda pendiente y se reintenta sin duplicarse. | Al simular una caída y recuperar el servicio, el envío se completa y existe un solo registro. |
| RNF-21 | La interfaz está en español, se adapta a móviles y cumple WCAG 2.1 nivel AA. | La evaluación WCAG no halla incumplimientos A ni AA, y el flujo se completa en una pantalla de 360 px. |
| RNF-22 | Funciona en las dos últimas versiones de Chrome, Edge, Firefox y Safari. | El flujo principal se completa sin errores en los cuatro navegadores. |
| RNF-23 | La conexión con el SNIESE está aislada en un módulo, de modo que el simulador se pueda reemplazar por el servicio real. | Se puede cambiar el simulador por otra implementación sin modificar la lógica de negocio. |
| RNF-24 | La lógica de negocio tiene al menos 80 % de cobertura de pruebas. | El reporte de cobertura muestra 80 % o más; si baja, la integración se rechaza. |

## 8. Trazabilidad con el diagrama

| Actividad del diagrama | Requisitos |
|---|---|
| Inicio y Solicitar título universitario | RF-04, RF-05, RF-06 |
| Recibir solicitud | RF-07, RF-08 |
| Verificar identidad y documentación | RF-09, RF-10 |
| ¿Cumple requisitos legales y académicos? | RF-10 |
| Notificar inconsistencias | RF-11, RF-26 |
| Subsanar observaciones | RF-12, RF-34, RF-35, RF-36 |
| Emitir título y acta correspondiente | RF-13, RF-14, RF-15, RF-16 |
| Remitir información para registro | RF-17, RF-18, RF-21 |
| Recibir y validar; ¿Información válida?; Notificar observaciones | RF-19, RF-37 (actividad externa simulada) |
| Corregir información observada | RF-19 |
| Registrar oficialmente y Habilitar consulta pública | RF-20, RF-37 (actividad externa simulada) |
| Entregar título y custodiar expediente | RF-22, RF-24, RF-32, RF-33, RF-38 |
| Recibir y verificar título; Fin | RF-23 |

RF-01 a RF-03 y RF-25 a RF-31 no corresponden a una actividad concreta: cubren seguridad, seguimiento y administración de todo el proceso.

## 9. Marco normativo

| Norma | Relación con el sistema |
|---|---|
| Ley Orgánica de Educación Superior (LOES) | Marco general de los títulos y del SNIESE |
| Reglamento de Régimen Académico (RRA) del CES, 2022, arts. 85 a 87 | Emisión, plazo de registro, modificación y obtención irregular de títulos |
| Ley Orgánica de Protección de Datos Personales (LOPDP), 2021 | Tratamiento de los datos del estudiante |
| Ley de Comercio Electrónico, Firmas Electrónicas y Mensajes de Datos | Validez de los documentos firmados electrónicamente |

Pendiente de confirmar con la normativa vigente:

- **Plazo de registro.** Se usan los 45 días del RRA de 2022. Documentos anteriores de la Senescyt mencionan 30 días.
- **Reformas posteriores.** Falta confirmar si el RRA o el art. 43 de la LOPDP cambiaron. Hay indicios de una reforma de este último que agregaría un destinatario a la notificación de vulneraciones.
- **Conservación.** Los plazos de RN-14 son una decisión del proyecto. Para un uso real deben contrastarse con la normativa de archivo de la universidad.

## 10. Supuestos

- SU-01: El sistema atiende a una sola universidad.
- SU-02: El sistema académico puede entregar los datos del estudiante, por integración o por archivo.
- SU-03: Las personas del Ente Universitario que firman tienen certificados de firma electrónica vigentes.
- SU-04: El SNIESE es simulado, y las pruebas y demostraciones usan solo datos ficticios.

## 11. Glosario

| Término | Significado |
|---|---|
| Acta consolidada | Documento de finalización de estudios que emite la universidad junto con el título |
| CES | Consejo de Educación Superior |
| MINEDEC | Ministerio de Educación, Deporte y Cultura |
| RPO / RTO | Pérdida máxima de datos aceptable / tiempo máximo de recuperación |
| Senescyt | Secretaría de educación superior, fusionada con el ministerio por decreto en 2025 |
| SNIESE | Sistema Nacional de Información de la Educación Superior |
| Subsanar | Corregir o completar lo observado en una solicitud |
