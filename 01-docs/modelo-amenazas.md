# Modelo de amenazas: SIRES-T EC (MITRE ATT&CK)

| Campo | Valor |
|---|---|
| Versión | 0.4 (conciliación de títulos) |
| Fecha | 2026-12-16 |
| Responsable | Kenned |
| Base | [requisitos.md](requisitos.md) v0.5 y [plan-de-trabajo.md](plan-de-trabajo.md) |
| Cumple | RNF-14: análisis de riesgos antes del desarrollo, con un control asignado a cada riesgo alto |

## 1. Propósito y método

Este documento identifica cómo atacarían SIRES-T EC, decide qué controles se implementan y **justifica cada uno**. No toda seguridad es buena: un control que no responde a una amenaza concreta solo agrega costo, complejidad y fricción para el usuario. Por eso:

1. Cada control nace de una amenaza (sección 5) y nombra la técnica de MITRE ATT&CK que contiene.
2. Cada control explica por qué ese y no otro, y cuánto cuesta (sección 6).
3. Cada técnica tiene también una forma de **detectarla** (sección 7): prevenir no basta si no sabemos cuándo lo intentan.
4. Los controles que se consideraron y **no** se implementan también se justifican (sección 8).
5. Lo que queda sin cubrir se declara como riesgo aceptado (sección 9).

**Método.** Se parte de los activos (sección 3) y de quién querría atacarlos (sección 4). Para cada paso del flujo se buscan las técnicas de ATT&CK Enterprise que aplican y se estima el riesgo:

| Riesgo | Cuándo | Qué se hace |
|---|---|---|
| Alto | Probable y con impacto alto | Control obligatorio en el prototipo |
| Medio | Posible, o probable con impacto moderado | Control si es barato; si no, se acepta y se documenta |
| Bajo | Poco probable o de impacto bajo | Se acepta |

**Límite de ATT&CK.** ATT&CK describe el comportamiento de atacantes sobre sistemas, pero cubre mal los fallos de lógica de una aplicación web: ver un trámite ajeno cambiando su identificador, CSRF o clickjacking. Esos casos se complementan con OWASP Top 10, que ya exige RNF-10, y se marcan como "OWASP" en vez de forzar una técnica que no corresponde.

## 2. Alcance

Se analiza el prototipo que se entrega hoy: tres contenedores en una sola máquina (`app`, `db` y `mail`, ver sección 12 del plan). El sistema académico y el SNIESE son simulados y viven dentro de `app`; todos los datos son ficticios (SU-04).

Las amenazas sobre una infraestructura de producción se mencionan solo cuando cambian una decisión de hoy.

## 3. Activos

| ID | Activo | Qué se protege | Si se compromete | Impacto |
|---|---|---|---|---|
| A1 | Acta y título emitidos | Integridad y autenticidad | Títulos falsos con apariencia oficial; fraude a empleadores | Alto |
| A2 | Claves de firma de los firmantes | Confidencialidad | Cualquiera puede firmar títulos "válidos" | Alto |
| A3 | Documentos de respaldo y datos personales | Confidencialidad (LOPDP) | Filtración de cédulas, fotos y datos académicos; obligación de notificar (RNF-13) | Alto |
| A4 | Bitácora | Integridad | No se puede probar quién emitió un título fraudulento | Alto |
| A5 | Cuentas del Ente Universitario | Control de acceso | El atacante actúa como funcionario: aprueba, firma, remite | Alto |
| A6 | Estado del trámite y registro SNIESE | Integridad | Títulos entregados sin registro o trámites cerrados sin motivo | Medio |
| A7 | Disponibilidad del servicio | Disponibilidad | Se incumple el plazo legal de 45 días (RN-04) | Medio |
| A8 | Secretos del servidor (`.env`: claves de sesión y de cifrado) | Confidencialidad | Con ellos se pueden fabricar sesiones y descifrar documentos y claves de firma | Alto |
| A9 | Huellas de la bitácora ancladas en terceros (MINEDEC - SNIESE y Contraloría) | Integridad y disponibilidad | Si se pierden, la bitácora vuelve a depender solo de la universidad | Medio |

## 4. Atacantes

| ID | Atacante | Acceso de partida | Motivación | Capacidad |
|---|---|---|---|---|
| AT1 | Estudiante que quiere el título sin cumplir requisitos, o curiosear datos de otros | Cuenta propia de estudiante | Alta: el título vale dinero y empleo | Baja o media |
| AT2 | Funcionario del Ente malintencionado o sobornado; incluye a quien administra la base de datos | Cuenta legítima del Ente, o acceso directo a PostgreSQL | Alta: venta de títulos | Media; conoce el proceso |
| AT3 | Atacante externo oportunista | Ninguno; internet o la red local | Media: robar datos, pedir rescate, revender accesos | Media o alta; usa herramientas automáticas |

AT2 es el más peligroso para A1 y A4: no necesita "entrar", ya está dentro. Por eso varios controles (separación de funciones, bitácora anclada en terceros) apuntan a él y no a un atacante externo.

## 5. Amenazas por paso del flujo

Prob.: probabilidad. Imp.: impacto. Los controles (CTL) se justifican en la sección 6.

### 5.1 Ingreso y sesión

| ID | Atacante | Técnica | Qué haría | Prob. | Imp. | Riesgo | Controles |
|---|---|---|---|---|---|---|---|
| AM-01 | AT3 | T1110.001 Adivinación de contraseñas; T1110.003 Password spraying | Probar contraseñas comunes contra cuentas del Ente | Alta | Alto | **Alto** | CTL-01, CTL-02 |
| AM-02 | AT3 | T1110.002 Descifrado de contraseñas | Robar la tabla de usuarios y descifrar los hashes sin conexión | Baja | Alto | Medio | CTL-01 |
| AM-03 | AT3 | T1078 Cuentas válidas, obtenidas con T1566 Phishing | Entrar con la contraseña robada de un funcionario | Media | Alto | **Alto** | CTL-03 |
| AM-04 | AT3 | T1110 Fuerza bruta (sobre el segundo factor) | Con la contraseña ya robada, probar los 10⁶ códigos OTP | Media | Alto | **Alto** | CTL-02 |
| AM-05 | AT3 | T1589 Recopilar información de identidad | Usar los mensajes del login para saber qué cédulas tienen cuenta, y luego atacar solo esas | Alta | Bajo | Medio | CTL-05 |
| AM-06 | AT1, AT3 | T1531 Eliminación de acceso a cuentas | Fallar a propósito la contraseña de un funcionario para bloquearlo y frenar el proceso | Media | Medio | Medio | Diseño de CTL-02; riesgo aceptado R-06 |
| AM-07 | AT3 | T1539 Robo de cookie de sesión | Usar la sesión de un funcionario desde otro equipo | Baja | Alto | Medio | CTL-04 |
| AM-08 | AT3 | OWASP A01 (CSRF) | Una página externa hace que el navegador del funcionario envíe "aprobar" o "firmar" sin que lo sepa | Baja | Alto | Medio | CTL-04 |
| AM-09 | AT3 | OWASP (clickjacking) | Cargar el panel del Ente en un marco invisible y engañar al funcionario para que pulse "firmar" | Baja | Alto | Medio | CTL-12 |

### 5.2 Solicitud y carga de documentos

| ID | Atacante | Técnica | Qué haría | Prob. | Imp. | Riesgo | Controles |
|---|---|---|---|---|---|---|---|
| AM-10 | AT1 | OWASP A01 (acceso a objeto ajeno) | Cambiar el id en la URL o en la API para ver el trámite y los documentos de otro estudiante | Alta | Alto | **Alto** | CTL-06 |
| AM-11 | AT1 | T1565.001 Manipulación de datos almacenados | Modificar la petición para que el título salga con otro nombre, otra carrera u otras notas | Media | Alto | **Alto** | CTL-07 |
| AM-12 | AT1, AT3 | T1190 Explotar aplicación expuesta (inyección SQL) | Escribir SQL en un campo para leer o cambiar la base | Media | Alto | **Alto** | CTL-08 |
| AM-13 | AT1 | T1190 (XSS, OWASP A03) | Poner código en una respuesta o en el nombre de un archivo, que se ejecuta en el navegador del verificador | Media | Alto | **Alto** | CTL-09, CTL-04 |
| AM-14 | AT1, AT3 | T1204.002 Archivo malicioso | Subir un PDF con código que se ejecuta cuando el verificador lo abre en su equipo | Media | Alto | **Alto** | CTL-10 |
| AM-15 | AT3 | T1505.003 Web shell | Subir un archivo ejecutable o HTML y llamarlo desde el navegador | Baja | Alto | Medio | CTL-11, CTL-12 |
| AM-16 | AT1, AT3 | T1499 Denegación de servicio del endpoint | Subir archivos enormes para llenar el disco | Baja | Medio | Bajo | CTL-10 (límite de tamaño) |

### 5.3 Verificación, emisión y firma

| ID | Atacante | Técnica | Qué haría | Prob. | Imp. | Riesgo | Controles |
|---|---|---|---|---|---|---|---|
| AM-17 | AT1, AT2 | T1565.001 Manipulación de datos almacenados | Llamar la API directamente para saltarse pasos: aprobar con la lista de control incompleta, o entregar sin registro en el SNIESE | Media | Alto | **Alto** | CTL-13 |
| AM-18 | AT2 | T1565.001 | Aprobar y firmar él mismo el título de alguien que no cumple | Media | Alto | **Alto** | CTL-14, CTL-17 |
| AM-19 | AT2 | T1136.001 Crear cuenta local; T1098 Manipulación de cuentas | Crearse otra cuenta o darse permisos para saltarse la separación | Media | Alto | **Alto** | Hoy la función no existe (R-05); regla RNF-25 para cuando exista |
| AM-20 | AT3 | T1539 Robo de cookie, seguido de uso de la sesión | Firmar títulos con la sesión robada de un firmante | Baja | Alto | Medio | CTL-15 |
| AM-21 | AT2, AT3 | T1552.004 Claves privadas; T1649 Robo o falsificación de certificados | Copiar la clave de un firmante desde la base, o firmar con un certificado vencido o revocado | Baja | Alto | Medio | CTL-16 |
| AM-22 | AT1 | T1565.001 | Editar el PDF del título (nota, carrera, fecha) y presentarlo a un empleador | Alta | Alto | **Alto** | CTL-17 |

### 5.4 Registro en el SNIESE y funciones de demo

| ID | Atacante | Técnica | Qué haría | Prob. | Imp. | Riesgo | Controles |
|---|---|---|---|---|---|---|---|
| AM-23 | AT3 | T1557 Adversario en el medio | Falsificar la respuesta "registrado" del SNIESE para que se entregue un título no registrado | Baja | Alto | Medio | Riesgo aceptado R-07 (en el prototipo el SNIESE es interno) |
| AM-24 | AT1, AT3 | T1565.001 | Usar las rutas de demo (cambiar el modo del simulador, "alterar" la bitácora) como una puerta trasera | Media | Alto | **Alto** | CTL-18 |

### 5.5 Bitácora, datos y red

| ID | Atacante | Técnica | Qué haría | Prob. | Imp. | Riesgo | Controles |
|---|---|---|---|---|---|---|---|
| AM-25 | AT2 | T1070 Eliminación de indicadores | Con acceso directo a la base, o también al servidor, desactivar el trigger, borrar o cambiar los eventos que lo delatan y **recalcular toda la cadena** para ocultarlo | Media | Alto | **Alto** | CTL-19 |
| AM-34 | AT2 | T1565.001 Manipulación de datos almacenados | Con acceso directo a la base, insertar o cambiar un título, un registro o el estado de un trámite **sin pasar por la aplicación**, de modo que no se genere ningún evento en la bitácora | Media | Alto | **Alto** | CTL-27 |
| AM-26 | AT2 | T1213 Datos de repositorios de información | Consultar o descargar expedientes de estudiantes sin motivo, o en masa | Media | Medio | Medio | CTL-06, CTL-20 |
| AM-27 | AT3 | T1005 Datos del sistema local | Copiar la carpeta de documentos o un respaldo | Baja | Alto | Medio | CTL-21 |
| AM-28 | AT2, AT3 | T1005 | Leer registros (consola, bitácora) que contienen cédulas o nombres | Media | Medio | Medio | CTL-22 |
| AM-29 | AT3 | T1133 Servicios remotos expuestos; T1190 | Conectarse directo a PostgreSQL o a Mailpit desde la red local | Media | Alto | **Alto** | CTL-23 |

### 5.6 Notificaciones, repositorio y disponibilidad

| ID | Atacante | Técnica | Qué haría | Prob. | Imp. | Riesgo | Controles |
|---|---|---|---|---|---|---|---|
| AM-30 | AT3 | T1566.002 Phishing con enlace | Enviar correos falsos "de la universidad" pidiendo datos o con adjuntos | Media | Medio | Medio | CTL-24 |
| AM-31 | AT3 | T1552.001 Credenciales en archivos | Encontrar claves o contraseñas en el código o en el historial de Git | Media | Alto | **Alto** | CTL-25 |
| AM-32 | AT3 | T1195.001 Compromiso de dependencias | Una librería de npm con código malicioso o vulnerable | Baja | Alto | Medio | CTL-26 |
| AM-33 | AT3 | T1499 Denegación de servicio del endpoint | Saturar la aplicación para que no se registre a tiempo en el SNIESE | Baja | Medio | Bajo | Riesgo aceptado R-03 |

## 6. Controles implementados y su justificación

"Mitigación" es el identificador del catálogo de mitigaciones de MITRE ATT&CK.

### 6.1 Ingreso y sesión

| ID | Control | Amenaza | Mitigación | Por qué este control | Costo | Requisito | Dueño |
|---|---|---|---|---|---|---|---|
| CTL-01 | Contraseñas con Argon2id y sal única; la política (algoritmo y parámetros) es configurable y un hash con una política anterior se recalcula en el siguiente ingreso correcto (agilidad criptográfica) | AM-01, AM-02 | M1027 Políticas de contraseñas | Si roban la tabla de usuarios, Argon2id hace muy lento probar contraseñas sin conexión. SHA-256 o MD5 no sirven porque son rápidos a propósito | Bajo: una librería | RNF-03 | Jeancarlo |
| CTL-02 | Bloqueo **temporal** de 15 minutos tras 5 contraseñas fallidas; el OTP vence a los 5 minutos y admite 3 intentos | AM-01, AM-04, AM-06 | M1036 Políticas de uso de cuentas | Corta la adivinación sin molestar al usuario legítimo, que rara vez falla 5 veces. Con 3 intentos por código, adivinar un OTP de 6 dígitos tiene una probabilidad de 3 en un millón. Es temporal y no permanente a propósito: un bloqueo permanente le daría a cualquiera un botón para dejar sin acceso a los funcionarios (AM-06) | Bajo | RNF-05 | Jeancarlo |
| CTL-03 | MFA para el Ente Universitario | AM-03 | M1032 Autenticación multifactor | Con la contraseña robada sola no basta. Se exige solo al Ente porque sus cuentas aprueban y firman títulos (A5); al estudiante no (sección 8) | Medio: un paso más al entrar | RNF-04 | Jeancarlo |
| CTL-04 | Cookie de sesión `httpOnly`, `SameSite=Lax`, firmada, con vencimiento; se crea una nueva al iniciar sesión y se invalida al salir | AM-07, AM-08, AM-13 | M1054 Configuración de software | `httpOnly` impide que un script (incluido un XSS) lea la cookie. `SameSite=Lax` impide que otra página envíe peticiones `POST` con la sesión (CSRF) sin necesidad de tokens. La firma impide fabricarla y el vencimiento limita cuánto sirve una robada | Bajo: configuración | RNF-05 | Jeancarlo |
| CTL-05 | Mensajes de error genéricos: el login responde lo mismo si la cédula no existe o si la contraseña es incorrecta, y ningún error devuelve detalles internos (pila, SQL) | AM-05 | M1054 | Sin la lista de cuentas válidas, el ataque de AM-01 pierde precisión. No mostrar detalles internos evita darle al atacante el mapa del sistema. Cuesta lo mismo que hacerlo mal | Ninguno | RNF-07 | Jeancarlo |

### 6.2 Solicitud y carga de documentos

| ID | Control | Amenaza | Mitigación | Por qué este control | Costo | Requisito | Dueño |
|---|---|---|---|---|---|---|---|
| CTL-06 | Autorización en el servidor por rol, permiso y dueño del trámite, con denegación por defecto, en **todas** las rutas, incluidas las de descarga y las de demo | AM-10, AM-26 | OWASP A01; M1018 Gestión de cuentas de usuario | Ocultar botones no protege: la API se puede llamar directo. Es la amenaza más probable del sistema, porque AT1 ya tiene cuenta y motivo | Bajo, pero en todas las rutas | RF-02, RNF-06 | Todos; lo comprueba el script de acceso de Kenned |
| CTL-07 | Los datos que van al título (nombre, cédula, carrera, notas, horas) se leen del sistema académico **en el servidor**. El cliente solo envía el id de la carrera y los documentos; cualquier otro campo se ignora | AM-11 | M1013 Guía para desarrolladores | Si el servidor aceptara esos datos del formulario, el estudiante podría editar la petición y el título saldría con datos falsos firmados por la universidad. RF-05 ya dice que el estudiante no edita los datos académicos | Ninguno | RF-05, RF-13 | Pablo y Solano |
| CTL-08 | Toda entrada se valida con Zod en el servidor y las consultas usan Drizzle con parámetros; nunca SQL armado concatenando texto | AM-12 | M1013 | La consulta parametrizada elimina la inyección SQL de raíz: el dato nunca se interpreta como código. Validar con Zod rechaza además lo que no tiene la forma esperada | Ninguno: es como ya se trabaja | RNF-07 | Todos |
| CTL-09 | El frontend muestra todo texto con el escape automático de React; queda prohibido `dangerouslySetInnerHTML` | AM-13 | M1013 | React ya convierte `<script>` en texto. Basta con no desactivarlo. Si a alguien se le escapa un XSS, `httpOnly` (CTL-04) evita que robe la sesión | Ninguno | RNF-07 | Jeancarlo y todos |
| CTL-10 | Análisis de cada archivo antes de aceptarlo: tipo real por *magic bytes* (PDF, JPG, PNG), máximo 5 MB, rechazo de EICAR, de PDF con `/JavaScript`, `/JS`, `/Launch`, `/EmbeddedFile`, `/RichMedia` o `/XFA`, y de PDF cifrados. Cubre dos evasiones: nombres escritos en hexadecimal (`/J#61vaScript`) y diccionarios escondidos en flujos de objetos comprimidos (`/ObjStm`), con un tope de descompresión contra PDF "bomba". Los flujos se delimitan con un recorrido mínimo del PDF: la palabra `stream` dentro de una cadena o un comentario no cuenta, solo cuenta el flujo de un objeto de primer nivel (`N G obj << … >> stream`, no un diccionario anidado ni dentro de un arreglo), y los datos se miden con `/Length`, así que un objeto escondido dentro de un flujo falso también se revisa. Si los datos de un flujo contienen la cabecera de otro objeto, también se revisan, porque algunos lectores reconstruyen el archivo buscando objetos en todo el contenido. Si `/Length` no se puede resolver, se revisan también los datos (puede rechazar un PDF legítimo, pero nunca deja pasar algo sin revisar). Sigue siendo un análisis heurístico: el objetivo real es ClamAV y un analizador de PDF completo | AM-14, AM-16 | M1049 Antivirus/antimalware; M1021 Restringir contenido web | Los verificadores abren en su equipo los PDF de los estudiantes: es una puerta directa a los equipos del Ente. Se revisa lo que de verdad usan los PDF maliciosos (código, ejecución de programas, archivos escondidos) en vez de confiar en la extensión o en el `Content-Type`, que controla el atacante. Un PDF cifrado se rechaza porque no se puede revisar y el verificador tampoco podría leerlo. **No se bloquean `/OpenAction` ni `/AA`**: muchos PDF normales los usan para fijar la vista inicial, solos no ejecutan nada, y si apuntan a JavaScript ya los atrapa `/JS`. Por la misma razón se buscan nombres solo en los diccionarios y no en los datos de las imágenes, donde unos bytes al azar podrían formar `/JS` y rechazar un PDF legítimo | Bajo | RNF-07, RF-06 | Kenned |
| CTL-11 | Los archivos se guardan fuera de la carpeta pública, con nombre aleatorio y cifrados; se descargan solo por la API, como adjunto y con su tipo verificado | AM-15 | M1022 Restringir permisos de archivos y directorios | Un web shell solo sirve si el servidor lo ejecuta o lo sirve como página. Así nunca se ejecuta ni se interpreta, y el nombre aleatorio impide adivinar rutas | Muy bajo | RNF-07 | Kenned |
| CTL-12 | Encabezados `X-Frame-Options: DENY` y `X-Content-Type-Options: nosniff` en todas las respuestas | AM-09, AM-15 | M1054 | El primero impide meter el sistema en un marco invisible (clickjacking sobre "firmar"). El segundo impide que el navegador trate un archivo subido como si fuera una página. Son dos líneas de configuración | Ninguno | RNF-07 | Jeancarlo |

### 6.3 Verificación, emisión y firma

| ID | Control | Amenaza | Mitigación | Por qué este control | Costo | Requisito | Dueño |
|---|---|---|---|---|---|---|---|
| CTL-13 | Las reglas del proceso viven en el servidor: todo cambio de estado pasa por `tramites.setEstado` con la tabla de transiciones, y cada paso comprueba sus condiciones (lista de control completa, registro antes de entregar) | AM-17 | OWASP A04 (diseño inseguro); M1018 | Si la regla solo estuviera en la interfaz, bastaría con llamar a la API para saltarla. Un único punto de cambio de estado es además fácil de revisar | Bajo | RN-02, RN-05, RF-10, RF-22 | Pablo; Solano en la entrega |
| CTL-14 | Separación de funciones: quien aprobó un trámite no puede firmar su título | AM-18 | M1026 Gestión de cuentas privilegiadas | Un título fraudulento pasa a necesitar dos personas de acuerdo, no una. Responde a AT2, que con un rol único podía hacer todo solo | Bajo; exige dos personas por título | Propuesto RNF-25 | Solano |
| CTL-15 | Reautenticación con OTP antes de firmar, vigente 5 minutos | AM-20 | M1032 Autenticación multifactor | La firma es la acción más valiosa del sistema. Una sesión robada o un equipo desbloqueado no bastan para firmar | Bajo: un OTP por lote de firmas. El código del ingreso no cuenta: hay que pedir uno nuevo para firmar | RF-14 | Jeancarlo y Solano |
| CTL-16 | Clave por firmante, **guardada cifrada** con AES-256-GCM; certificado con vigencia y revocación; se rechazan vencidos o revocados | AM-21 | M1041 Cifrar información sensible; M1026 | Una copia de la base no entrega las claves de firma, porque la clave de cifrado está en el servidor y no en la base. Revocar permite anular un certificado comprometido sin cambiar el sistema. Reutiliza `lib/cripto`, así que no cuesta código nuevo | Bajo | RF-14 | Solano, con `cripto` de Kenned |
| CTL-17 | Hash SHA-256 de cada documento emitido, documentos firmados inmutables (una corrección crea otra versión) y comprobación de integridad | AM-18, AM-22 | M1041 | Cualquier cambio en el PDF cambia el hash, así que la alteración se detecta al comprobar. La inmutabilidad impide "corregir" un título sin dejar rastro de la versión anterior | Bajo | RF-16, RN-09 | Solano |

### 6.4 Funciones de demo, bitácora, datos y red

| ID | Control | Amenaza | Mitigación | Por qué este control | Costo | Requisito | Dueño |
|---|---|---|---|---|---|---|---|
| CTL-18 | Las rutas de demo (modo del simulador SNIESE, alterar la bitácora) solo existen si `DEMO_MODE=true`, exigen un permiso del Ente y quedan registradas en la bitácora | AM-24 | M1042 Desactivar o quitar funciones | Son necesarias para la demo, pero en producción serían una puerta trasera. Apagarlas con una variable evita olvidar borrarlas | Muy bajo | RNF-06 | Kenned y Jeancarlo |
| CTL-19 | **Cadena de huellas con anclaje en terceros.** Cada evento guarda el SHA-256 del anterior y un trigger rechaza `UPDATE` y `DELETE`. La huella de la cadena (secuencia y hash del último evento) se entrega a alguien de afuera en dos momentos: (1) **en cada remisión al SNIESE**, dentro de los datos del título, y (2) **al cierre del día**, por correo a la Contraloría. El verificador recalcula la cadena y la compara con cada huella anclada; si no coinciden, registra un posible fraude y avisa al auditor **La verificación solo dice "íntegra" si al menos un testigo confirma la huella y ninguno está caído**; si no, dice "sin confirmar". Si la bitácora registra un anclaje que el testigo ya no tiene, lo marca como posible fraude (alguien borró la copia externa). Mailpit guarda los correos en disco, así que reiniciarlo no borra la copia de la Contraloría | AM-25 | M1029 Almacenamiento remoto de datos; M1022 | Tres capas para tres atacantes. El trigger frena al usuario normal. La cadena delata a quien altera un evento sin saber recalcular. El anclaje cubre al caso que importa: quien controla la base **y** el servidor puede recalcular toda la cadena, pero no puede cambiar la huella que ya tienen el MINEDEC o la Contraloría. Así la confianza no depende de un secreto que guarda la propia universidad, sospechosa en un fraude interno, y cualquier tercero puede verificar sin claves. Anclar en cada remisión sella el historial de cada título (quién aprobó y quién firmó) justo cuando sale de la universidad | Bajo: un hash por evento, una huella por remisión y un correo diario | RF-29, RNF-08 | Kenned; Jeancarlo incluye la huella en la remisión |
| CTL-20 | La bitácora registra también las consultas y descargas de expedientes que hace el Ente, no solo los cambios | AM-26 | M1047 Auditoría | No impide mirar, pero hace que cada consulta quede a nombre de alguien (RN-07). Disuade la curiosidad y permite responder a un titular que pregunta quién vio sus datos (LOPDP) | Bajo: un `audit.emit` más por ruta de lectura | RF-29 | Kenned; Pablo y Solano lo llaman |
| CTL-21 | Documentos cifrados en reposo con AES-256-GCM y un IV aleatorio por archivo; también la cédula, los nombres y el correo del esquema `academico`, con el id de su titular dentro del paquete | AM-27 | M1041 | Los documentos de respaldo (cédula, fotos, certificados) son lo más sensible para la LOPDP. Quien copie la carpeta o un respaldo solo obtiene datos ilegibles. GCM además detecta si alguien modificó el archivo cifrado. En `academico`, el id impide copiar los datos de una persona en la fila de otra (AM-34) | Bajo | RNF-02 | Kenned; Andrea en `academico` |
| CTL-22 | La bitácora y los registros usan solo identificadores, nunca cédulas, nombres ni contenido de documentos | AM-28 | LOPDP (minimización, RNF-11) | Los registros se copian, se exportan y los lee más gente que la base. Si no tienen datos personales, filtrarlos no expone a nadie | Ninguno | RNF-11 | Todos |
| CTL-23 | PostgreSQL y Mailpit se publican solo en `127.0.0.1`; solo la aplicación se expone a la red | AM-29 | M1035 Limitar el acceso a recursos por la red | La base no necesita estar en la red para funcionar. Cerrarla elimina la amenaza sin costo, en lugar de defenderla con contraseñas | Ninguno: una línea en `docker-compose.yml` | RNF-06 | Jeancarlo |
| CTL-27 | **Conciliación de títulos:** cruza trámites, títulos, registros SNIESE y bitácora, y marca (1) título firmado sin aprobación previa de otra persona, (2) título entregado sin registro en el SNIESE, (3) saltos o duplicados en la numeración de títulos y (4) trámite cuyo estado no coincide con su último evento en la bitácora | AM-34, AM-17, AM-18 | M1047 Auditoría | La cadena (CTL-19) solo prueba que **la bitácora** no fue alterada. Si alguien cambia directamente la tabla de títulos o de trámites y no toca la bitácora, la cadena sigue íntegra y no lo nota. La conciliación compara lo que dicen los datos con lo que dice la bitácora: un título que existe sin los eventos que debieron producirlo es una puerta trasera. Es el equivalente de "más atendidos que turnos" del Caso Jaque en la ANT | Bajo: consultas de solo lectura a los puertos de Pablo, Solano y Jeancarlo | RF-29, RN-05, RNF-25 | Kenned |

### 6.5 Notificaciones, repositorio y dependencias

| ID | Control | Amenaza | Mitigación | Por qué este control | Costo | Requisito | Dueño |
|---|---|---|---|---|---|---|---|
| CTL-24 | Los correos no llevan datos sensibles ni adjuntos, solo el estado y un enlace a la aplicación | AM-30 | M1017 Formación de usuarios (apoyo) | Si la universidad nunca envía datos ni adjuntos, un correo que sí los trae es sospechoso. Además, un correo interceptado no filtra nada | Ninguno | RF-26 | Andrea |
| CTL-25 | `.env` fuera del repositorio; `.env.example` sin valores reales | AM-31 | M1022 | Las claves de sesión, de cifrado y de la bitácora (A8) dan acceso a todo. Mantenerlas fuera de Git es la medida más barata posible | Ninguno | RNF-09 | Jeancarlo |
| CTL-26 | Dependencias con versión fijada en el lockfile (`--frozen-lockfile`); solo las aprobadas en la Fase 0. Si aun así entra una maliciosa, se limita lo que puede hacer: el token del CI solo lee el repositorio y el contenedor de la app no corre como root | AM-32 | M1051 Actualizar software; M1026 Gestión de cuentas privilegiadas | Fijar versiones evita que una actualización maliciosa entre sola. Limitar las dependencias reduce la superficie. Quitar privilegios al CI y al contenedor no cuesta nada y evita que una dependencia comprometida escriba en el repo o escale dentro del contenedor (T1611) | Bajo | RNF-10 | Jeancarlo |

## 7. Detección

Prevenir no basta: hay que saber cuándo lo intentan. Cada evento se registra en la bitácora con `audit.emit` (usuario, acción, fecha, origen y resultado). En el prototipo, el auditor los revisa en `/ente/auditoria`; las alertas automáticas son trabajo futuro.

| Evento en la bitácora | Qué técnica delata | Señal de ataque |
|---|---|---|
| `login_fallido`, `cuenta_bloqueada` | T1110.001, T1110.003 | Muchos fallos seguidos, o fallos repartidos en muchas cuentas desde un mismo origen |
| `otp_fallido` | T1110 sobre el segundo factor (AM-04) | Contraseña correcta y OTP fallido varias veces: la contraseña probablemente fue robada |
| `acceso_denegado` | OWASP A01 (AM-10), AM-17 | Un estudiante que recibe 403 al pedir trámites ajenos está probando identificadores |
| `archivo_rechazado` | T1204.002 (AM-14) | Un mismo usuario que sube varios archivos rechazados |
| `firma_rechazada` (certificado inválido, separación, sin reautenticación) | T1565.001 (AM-18), T1649 (AM-21) | Intento de firmar lo que uno mismo aprobó |
| `transicion_invalida` | AM-17 | Alguien llama la API para saltarse un paso |
| `expediente_consultado`, `documento_descargado` | T1213 (AM-26) | Un funcionario que consulta muchos expedientes que no le corresponden |
| `demo_ejecutada` | AM-24 | Uso de una ruta de demo fuera de la demo |
| `conciliacion_diferencia` (resultado de `/api/auditoria/conciliacion`) | T1565.001 (AM-34) | Un título, un registro o un estado que existe sin los eventos que debieron producirlo |
| `cadena_rota` (resultado de `/api/auditoria/verificar`) | T1070 (AM-25) | Alguien alteró un evento directamente en la base |
| `anclaje_no_coincide` (resultado de `/api/auditoria/verificar`) | T1070 (AM-25) | La cadena parece íntegra pero no coincide con la huella que tiene un tercero: alguien la alteró y la recalculó. Es el indicio más fuerte de fraude interno; se avisa al auditor |

## 8. Controles descartados o diferidos

| Control | Por qué no | Decisión |
|---|---|---|
| CAPTCHA en el login | El bloqueo por intentos (CTL-02) ya corta la fuerza bruta. El CAPTCHA perjudica a usuarios con discapacidad (RNF-21) y no frena a un atacante con la contraseña correcta | Descartado |
| Bloqueo permanente de cuentas | Convierte la defensa en un ataque: cualquiera podría dejar sin acceso a los funcionarios (T1531). Por eso CTL-02 es temporal | Descartado |
| Cambio obligatorio de contraseña cada cierto tiempo | NIST SP 800-63B lo desaconseja: lleva a contraseñas predecibles (`Clave2026!` → `Clave2027!`). Se cambia solo si hay sospecha de compromiso | Descartado |
| MFA para estudiantes | Un estudiante solo accede a su propio trámite, así que el daño de una cuenta robada es limitado. El costo en usabilidad para miles de usuarios no se justifica | Descartado; se reevalúa si aparecen ataques |
| Tokens anti-CSRF | `SameSite=Lax` (CTL-04) ya impide el CSRF en los navegadores actuales y todas las acciones que cambian algo son `POST` o `PUT`. Un token sería una segunda capa para el mismo riesgo medio | Descartado |
| Content-Security-Policy estricta | Con Next.js exige *nonces* en cada página y volverlas dinámicas: mucho trabajo y riesgo de romper la app hoy. El escape de React (CTL-09) y `httpOnly` (CTL-04) ya limitan el XSS | Diferido |
| Cifrar todas las columnas de la base | Rompe la búsqueda y los filtros (RF-27) y complica todo el código. Lo más sensible está en los documentos y en los datos personales de `academico`, que sí se cifran (CTL-21), y hoy todos los datos son ficticios | Diferido a producción, con índices HMAC para buscar |
| Antivirus completo (ClamAV) | Necesita más de 1 GB de firmas e internet para actualizarse, y la demo es local. CTL-10 cubre los vectores reales de un PDF malicioso | Diferido a producción |
| WAF y proxy inverso | En el prototipo no hay tráfico desde internet. Un componente que no defiende contra ninguna amenaza presente solo agrega complejidad, y tendría que aparecer en el diagrama de red | Diferido a producción |
| TLS/HTTPS | La demo corre en una red local con datos ficticios. En producción es obligatorio (RNF-01) junto con el proxy | Diferido a producción |
| Módulo de seguridad de hardware (HSM) o token para las claves de firma | Es la protección correcta para A2 en producción, pero en el prototipo las claves son ficticias y ya van cifradas (CTL-16) | Diferido a producción |
| Limitación de tasa general contra denegación de servicio | Riesgo bajo en un prototipo local (AM-33) | Diferido; riesgo aceptado R-03 |
| Escaneo de secretos y análisis de dependencias en el CI | Útil y barato, pero no cabe en el tiempo de hoy. CTL-25 y CTL-26 cubren lo básico | Diferido al siguiente sprint |
| Módulo antifraude por umbrales (como el de la ANT) | En la ANT respondía a bots y reventa de turnos escasos. Aquí no hay un recurso escaso que acaparar (un solo trámite activo por estudiante, RN-08) y la fuerza bruta del login ya la cubre CTL-02. Sería un control sin amenaza que lo justifique | Descartado |
| HMAC con clave en el servidor para la cadena de la bitácora | Se consideró en la versión 0.2. Con el anclaje en terceros (CTL-19) solo agregaría protección frente a quien accede a la base pero no al servidor, y solo entre dos anclajes. A cambio exige custodiar otra clave, que vive en el mismo servidor que administraría el atacante interno, e impide que un tercero verifique la cadena sin conocerla | Descartado: redundante con el anclaje |
| Alertas automáticas en tiempo real | Los eventos ya se registran (sección 7); las reglas de alerta son trabajo de operación | Diferido |

## 9. Riesgos aceptados

| ID | Riesgo | Por qué se acepta | Cuándo se revisa |
|---|---|---|---|
| R-01 | El tráfico en la red local va sin cifrar (sin TLS) | Datos ficticios y red del aula; en producción va TLS (RNF-01) | Antes de cualquier uso con datos reales |
| R-02 | Las claves de firma están en el servidor (cifradas) y no en un HSM | Son ficticias | Antes de firmar títulos reales |
| R-03 | No hay protección contra denegación de servicio | Riesgo bajo en un prototipo local | Al publicar en internet |
| R-04 | Los datos personales en columnas de la base no van cifrados | Ficticios; los documentos sí van cifrados | Antes de cargar datos reales |
| R-05 | Las cuentas del Ente solo se crean en el seed; no hay gestión de cuentas (RF-03) | Fuera del alcance de hoy. Al no existir la función, AM-19 no tiene por dónde entrar | Cuando se implemente RF-03: aplicar RNF-25 |
| R-06 | Un atacante puede bloquear 15 minutos la cuenta de un funcionario | Es el costo de CTL-02; un bloqueo corto no detiene el proceso | Si se observa abuso, bloquear por origen además de por cuenta |
| R-07 | La respuesta del SNIESE no se autentica | En el prototipo el simulador vive dentro de la app y no hay red de por medio | Al conectar el SNIESE real: TLS mutuo o respuesta firmada |
| R-08 | Todas las cuentas del seed comparten contraseña y, con `DEMO_MODE=true`, se acepta además el OTP fijo (`123456`) junto al código enviado por correo | Facilita la demo; los datos son ficticios. Sin `DEMO_MODE` solo sirve el código de un solo uso enviado al correo | Antes de cualquier uso real: `DEMO_MODE=false`, contraseñas propias y OTP por TOTP o correo institucional |
| R-09 | La aplicación se conecta a la base con el usuario dueño, que puede desactivar el trigger | La cadena y el anclaje en terceros (CTL-19) detectan la alteración igual | En producción: usuario de mínimo privilegio sin permiso sobre triggers |
| R-10 | Quien controla la base y el servidor puede reescribir sin ser detectado lo ocurrido **después del último anclaje** | La ventana es de un día como máximo, y los eventos de cada título quedan sellados al remitirlo al SNIESE, que es lo que más importa proteger | Si se observa abuso: anclar también en cada firma |
| R-11 | En el prototipo, la copia del SNIESE vive en el esquema `sniese` de la misma base, así que no es realmente independiente; la de la Contraloría sí está fuera de la base (en Mailpit, otro contenedor), pero en la misma máquina: quien la administra podría borrarla. Eso no oculta una alteración: la verificación pasa a "sin confirmar" o detecta el anclaje perdido, nunca dice "íntegra" | El SNIESE es simulado (SU-04). Con el SNIESE real, su copia está en otra institución | Al conectar el SNIESE real |

## 10. Requisitos que propone este análisis

| ID propuesto | Requisito | Amenaza |
|---|---|---|
| RNF-25 | Los permisos del Ente se separan por función (verificar, emitir, registrar, auditar). Quien aprobó un trámite no puede firmar su título, y nadie puede cambiar sus propios permisos | AM-18, AM-19 |
| RNF-26 | Las claves de firma se custodian en un HSM o token del firmante y nunca salen de él | AM-21 |
| RNF-27 | La firma de un documento exige reautenticación con el segundo factor | AM-20 |
| RNF-28 | La huella de la bitácora se ancla en terceros independientes: en cada remisión al SNIESE y al menos una vez al día ante un organismo de control | AM-25 |
| RNF-29 | Las funciones de demostración no existen en un despliegue de producción | AM-24 |

## 11. Cómo se demuestra cada control

| Control | Escenario de la demo (plan, sección 10) |
|---|---|
| CTL-02, CTL-03, CTL-05, CTL-06 | E6: acceso indebido |
| CTL-10 | E7: archivo malicioso |
| CTL-14, CTL-15, CTL-16, CTL-17 | E5: firma y separación |
| CTL-13 | E4: entregar sin registro da `REGISTRO_SNIESE_REQUERIDO` |
| CTL-19, CTL-27 | E8: bitácora y conciliación. Se altera un evento y la cadena se rompe; luego se altera y se recalcula toda la cadena, que parece íntegra, pero no coincide con la huella anclada y se detecta igual. La conciliación muestra el título huérfano sembrado en el seed |
| CTL-23 | Diagrama de red: la base y el correo solo escuchan en `127.0.0.1` |
