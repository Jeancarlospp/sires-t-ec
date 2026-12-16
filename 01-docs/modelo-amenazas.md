# Modelo de amenazas: SIRES-T EC (MITRE ATT&CK)

| Campo | Valor |
|---|---|
| Versión | 0.1 (borrador) |
| Fecha | 2026-12-16 |
| Responsable | Kenned |
| Base | [requisitos.md](requisitos.md) v0.5 y [plan-de-trabajo.md](plan-de-trabajo.md) |
| Cumple | RNF-14: análisis de riesgos antes del desarrollo, con un control asignado a cada riesgo alto |

## 1. Propósito y método

Este documento identifica cómo atacarían SIRES-T EC, decide qué controles se implementan y **justifica cada uno**. No toda seguridad es buena: un control que no responde a una amenaza concreta solo agrega costo, complejidad y fricción para el usuario. Por eso:

1. Cada control nace de una amenaza (sección 5) y nombra la técnica de MITRE ATT&CK que contiene.
2. Cada control explica por qué ese y no otro, y cuánto cuesta (sección 6).
3. Los controles que se consideraron y **no** se implementan también se justifican (sección 7).
4. Lo que queda sin cubrir se declara como riesgo aceptado (sección 8).

**Método.** Se parte de los activos (sección 3) y de quién querría atacarlos (sección 4). Para cada paso del flujo se buscan las técnicas de ATT&CK Enterprise que aplican y se estima el riesgo:

| Riesgo | Cuándo | Qué se hace |
|---|---|---|
| Alto | Probable y con impacto alto | Control obligatorio en el prototipo |
| Medio | Posible, o probable con impacto moderado | Control si es barato; si no, se acepta y se documenta |
| Bajo | Poco probable o de impacto bajo | Se acepta |

**Límite de ATT&CK.** ATT&CK describe el comportamiento de atacantes sobre sistemas, pero cubre mal los fallos de lógica de una aplicación web, como ver un trámite ajeno cambiando su identificador. Esos casos se complementan con OWASP Top 10, que ya exige RNF-10, y se marcan como "OWASP" en la tabla.

## 2. Alcance

Se analiza el prototipo que se entrega hoy: tres contenedores en una sola máquina (`app`, `db` y `mail`, ver sección 12 del plan). El sistema académico y el SNIESE son simulados y viven dentro de `app`; todos los datos son ficticios (SU-04).

Las amenazas sobre una infraestructura de producción (red, servidores, proveedores) se mencionan solo cuando cambian una decisión de hoy.

## 3. Activos

| ID | Activo | Qué se protege | Si se compromete | Impacto |
|---|---|---|---|---|
| A1 | Acta y título emitidos | Integridad y autenticidad | Títulos falsos con apariencia oficial; fraude a empleadores | Alto |
| A2 | Claves de firma de los firmantes | Confidencialidad | Cualquiera puede firmar títulos "válidos" | Alto |
| A3 | Documentos de respaldo y datos personales | Confidencialidad (LOPDP) | Filtración de cédulas, fotos y datos académicos; obligación de notificar (RNF-13) | Alto |
| A4 | Bitácora | Integridad | No se puede probar quién emitió un título fraudulento | Alto |
| A5 | Cuentas del Ente Universitario | Confidencialidad y control de acceso | El atacante actúa como funcionario: aprueba, firma, remite | Alto |
| A6 | Estado del trámite y registro SNIESE | Integridad | Títulos entregados sin registro o trámites cerrados sin motivo | Medio |
| A7 | Disponibilidad del servicio | Disponibilidad | Se incumple el plazo legal de 45 días (RN-04) | Medio |

## 4. Atacantes

| ID | Atacante | Acceso de partida | Motivación | Capacidad |
|---|---|---|---|---|
| AT1 | Estudiante que quiere el título sin cumplir requisitos, o curiosear datos de otros | Cuenta propia de estudiante | Alta: el título vale dinero y empleo | Baja o media |
| AT2 | Funcionario del Ente malintencionado o sobornado | Cuenta legítima del Ente, con permisos | Alta: venta de títulos | Media; conoce el proceso |
| AT3 | Atacante externo oportunista | Ninguno; internet o la red local | Media: robar datos, pedir rescate, revender accesos | Media o alta; usa herramientas automáticas |

AT2 es el más peligroso para A1: no necesita "entrar", ya está dentro. Por eso varios controles (separación de funciones, bitácora encadenada) apuntan a él y no a un atacante externo.

## 5. Amenazas por paso del flujo

Prob.: probabilidad. Imp.: impacto. Los controles (CTL) se justifican en la sección 6.

| ID | Paso | Atacante | Técnica ATT&CK | Qué haría | Prob. | Imp. | Riesgo | Controles |
|---|---|---|---|---|---|---|---|---|
| AM-01 | Ingreso | AT3 | T1110.001 Adivinación de contraseñas; T1110.003 Password spraying | Probar contraseñas comunes contra cuentas del Ente | Alta | Alto | **Alto** | CTL-01, CTL-02 |
| AM-02 | Ingreso | AT3 | T1078 Cuentas válidas (obtenidas con T1566 Phishing) | Entrar con la contraseña robada de un funcionario | Media | Alto | **Alto** | CTL-03 |
| AM-03 | Ingreso | AT3 | T1110.002 Descifrado de contraseñas | Robar la tabla de usuarios y descifrar los hashes sin conexión | Baja | Alto | Medio | CTL-01 |
| AM-04 | Sesión | AT3 | T1539 Robo de cookie de sesión | Usar la sesión de un funcionario desde otro equipo | Baja | Alto | Medio | CTL-04 |
| AM-05 | Consulta del trámite | AT1 | OWASP A01 (control de acceso roto); sin técnica ATT&CK equivalente | Cambiar el id en la URL para ver el trámite y los documentos de otro estudiante | Alta | Alto | **Alto** | CTL-05 |
| AM-06 | Carga de documentos | AT1, AT3 | T1204.002 Archivo malicioso | Subir un PDF con código que se ejecuta cuando el verificador lo abre en su equipo | Media | Alto | **Alto** | CTL-06 |
| AM-07 | Carga de documentos | AT3 | T1505.003 Web shell | Subir un archivo ejecutable y llamarlo desde el navegador para controlar el servidor | Baja | Alto | Medio | CTL-06, CTL-07 |
| AM-08 | Aprobación y firma | AT2 | T1565.001 Manipulación de datos almacenados | Aprobar y firmar él mismo el título de alguien que no cumple | Media | Alto | **Alto** | CTL-08, CTL-11 |
| AM-09 | Firma | AT3 | T1539 Robo de cookie, seguido de uso de la sesión | Firmar títulos con la sesión robada de un firmante | Baja | Alto | Medio | CTL-09 |
| AM-10 | Firma | AT2, AT3 | T1552.004 Claves privadas; T1649 Robo o falsificación de certificados | Copiar la clave de un firmante, o usar un certificado vencido o revocado | Baja | Alto | Medio | CTL-10 |
| AM-11 | Título emitido | AT1 | T1565.001 Manipulación de datos almacenados | Editar el PDF del título (nota, carrera, fecha) y presentarlo a un empleador | Alta | Alto | **Alto** | CTL-11, CTL-12 |
| AM-12 | Bitácora | AT2, AT3 | T1070 Eliminación de indicadores | Borrar o cambiar los eventos que lo delatan, con acceso directo a la base | Media | Alto | **Alto** | CTL-13 |
| AM-13 | Almacenamiento | AT3 | T1005 Datos del sistema local; T1530 Datos de almacenamiento en la nube | Copiar la carpeta de documentos o un respaldo | Baja | Alto | Medio | CTL-14 |
| AM-14 | Red | AT3 | T1190 Explotar aplicación expuesta; T1133 Servicios remotos expuestos | Conectarse directo a PostgreSQL o a Mailpit desde la red local | Media | Alto | **Alto** | CTL-15 |
| AM-15 | Notificaciones | AT3 | T1566.002 Phishing con enlace | Enviar correos falsos "de la universidad" pidiendo datos o con adjuntos | Media | Medio | Medio | CTL-16 |
| AM-16 | Repositorio | AT3 | T1552.001 Credenciales en archivos | Encontrar claves o contraseñas en el código o en el historial de Git | Media | Alto | **Alto** | CTL-17 |
| AM-17 | Dependencias | AT3 | T1195.001 Compromiso de dependencias de software | Una librería de npm con código malicioso o vulnerable | Baja | Alto | Medio | CTL-18 |
| AM-18 | Disponibilidad | AT3 | T1499 Denegación de servicio del endpoint | Saturar la aplicación para que no se registre a tiempo en el SNIESE | Baja | Medio | Bajo | Riesgo aceptado (R-03) |
| AM-19 | Gestión de cuentas | AT2 | T1136.001 Crear cuenta local; T1098 Manipulación de cuentas | Crearse otra cuenta o darse permisos para saltarse la separación | Media | Alto | **Alto** | CTL-08; hoy las cuentas solo se crean en el seed |

## 6. Controles implementados y su justificación

"Mitigación ATT&CK" es el identificador del catálogo de mitigaciones de MITRE.

| ID | Control | Amenaza | Mitigación ATT&CK | Por qué este control | Costo | Requisito | Dueño |
|---|---|---|---|---|---|---|---|
| CTL-01 | Contraseñas con Argon2id y sal única | AM-01, AM-03 | M1027 Políticas de contraseñas | Si roban la tabla de usuarios, Argon2id hace muy lento probar contraseñas sin conexión; SHA-256 o MD5 no, porque son rápidos a propósito | Bajo: una librería | RNF-03 | Alex |
| CTL-02 | Bloqueo de 15 minutos tras 5 intentos fallidos | AM-01 | M1036 Políticas de uso de cuentas | Corta la adivinación en línea sin molestar al usuario legítimo, que rara vez falla 5 veces. Se eligió en lugar de CAPTCHA (ver sección 7) | Bajo | RNF-05 | Alex |
| CTL-03 | MFA para el Ente Universitario | AM-02 | M1032 Autenticación multifactor | Con la contraseña robada sola no basta. Se exige solo al Ente porque sus cuentas aprueban y firman títulos (A5); al estudiante se le exige menos (sección 7) | Medio: un paso más al entrar | RNF-04 | Alex |
| CTL-04 | Cookie de sesión `httpOnly`, `SameSite=Lax`, firmada, con vencimiento | AM-04 | M1054 Configuración de software | `httpOnly` impide que un script de la página lea la cookie; la firma impide fabricarla; el vencimiento limita cuánto sirve una robada | Bajo: configuración | RNF-05 | Alex |
| CTL-05 | Autorización en el servidor por rol, permiso y dueño del trámite; denegación por defecto | AM-05 | OWASP A01; M1018 Gestión de cuentas de usuario | Ocultar botones no protege: la API se puede llamar directo. Es la amenaza más probable del sistema (AT1 tiene cuenta y motivo) | Bajo, pero en todas las rutas | RF-02, RNF-06 | Todos; lo comprueba el script de acceso de Kenned |
| CTL-06 | Análisis de cada archivo: tipo real por *magic bytes*, máximo 5 MB, rechazo de EICAR y de PDF con `/JavaScript`, `/JS`, `/Launch` o `/EmbeddedFile` | AM-06, AM-07 | M1049 Antivirus/antimalware; M1021 Restringir contenido web | Los verificadores abren en su equipo los PDF que suben los estudiantes: es una puerta directa a los equipos del Ente. Se revisa lo que de verdad usan los PDF maliciosos (JavaScript, acciones de lanzamiento, adjuntos) en vez de confiar en la extensión o en el `Content-Type`, que el atacante controla | Bajo: unas pocas comprobaciones | RNF-07, RF-06 | Kenned |
| CTL-07 | Los archivos se guardan fuera de la carpeta pública, con nombre aleatorio, y se descargan como adjunto | AM-07 | M1022 Restringir permisos de archivos y directorios | Un web shell solo sirve si el servidor lo ejecuta o lo sirve como página. Así nunca se ejecuta ni se interpreta | Muy bajo | RNF-07 | Kenned |
| CTL-08 | Separación de funciones: quien aprobó un trámite no puede firmar su título | AM-08, AM-19 | M1026 Gestión de cuentas privilegiadas | Obliga a que un título fraudulento necesite a dos personas de acuerdo, no a una. Responde a AT2, que con un rol único podía hacer todo solo | Bajo; exige dos personas por título | Propuesto (sección 9) | Solano y Alex |
| CTL-09 | Reautenticación con OTP antes de firmar (vigente 5 minutos) | AM-09 | M1032 Autenticación multifactor | La firma es la acción más valiosa del sistema. Una sesión robada o un equipo desbloqueado no bastan para firmar | Bajo: un OTP por lote de firmas | RF-14 | Alex y Solano |
| CTL-10 | Firma con clave por firmante y certificado con vigencia y revocación; se rechazan vencidos o revocados | AM-10 | M1026 Gestión de cuentas privilegiadas | Cada firma se atribuye a una persona y se puede invalidar un certificado comprometido sin cambiar el sistema | Medio | RF-14 | Solano |
| CTL-11 | Hash SHA-256 de cada documento emitido y documentos firmados inmutables (una corrección crea otra versión) | AM-08, AM-11 | M1041 Cifrar información sensible (integridad criptográfica) | Cualquier cambio en el PDF cambia el hash, así que la alteración se detecta. La inmutabilidad evita que alguien "corrija" un título sin dejar la versión anterior | Bajo | RF-16, RN-09 | Solano |
| CTL-12 | Comprobación de integridad de un documento contra su hash guardado | AM-11 | M1041 | Sin una forma de comprobar, el hash no sirve de nada. Permite demostrar que un PDF fue modificado | Bajo | RF-16 | Solano |
| CTL-13 | Bitácora encadenada: cada evento guarda el hash del anterior; un trigger rechaza `UPDATE` y `DELETE`; un verificador recalcula la cadena | AM-12 | M1022 Restringir permisos; detección mediante verificación de integridad | El trigger frena al usuario normal, pero quien administra la base puede desactivarlo. La cadena cubre ese caso: no impide la alteración, pero la hace **detectable**, y el atacante que importa (AT2 con acceso a la base) es justo quien podría desactivar el trigger | Bajo | RF-29, RNF-08 | Kenned |
| CTL-14 | Documentos cifrados en reposo con AES-256-GCM | AM-13 | M1041 Cifrar información sensible | Los documentos de respaldo (cédula, fotos, certificados) son lo más sensible para la LOPDP. Quien copie la carpeta o un respaldo solo obtiene datos ilegibles. GCM además detecta si alguien modificó el archivo cifrado | Bajo | RNF-02 | Kenned |
| CTL-15 | PostgreSQL y Mailpit publicados solo en `127.0.0.1`; solo la aplicación se expone a la red | AM-14 | M1035 Limitar el acceso a recursos por la red | La base no necesita estar en la red para funcionar. Cerrarla elimina la amenaza sin costo, en lugar de defenderla con contraseñas | Ninguno: una línea en `docker-compose.yml` | RNF-06 | Jeancarlo |
| CTL-16 | Los correos no llevan datos sensibles ni adjuntos, solo el estado y un enlace a la aplicación | AM-15 | M1017 Formación de usuarios (apoyo) | Si la universidad nunca envía datos ni adjuntos, un correo que sí los trae es sospechoso. Además, un correo interceptado no filtra nada | Ninguno | RF-26 | Andrea |
| CTL-17 | `.env` fuera del repositorio; `.env.example` sin valores reales | AM-16 | M1027 Políticas de contraseñas; M1022 | Las claves de cifrado y de sesión dan acceso a todo. Mantenerlas fuera de Git es la medida más barata posible | Ninguno | RNF-09 | Jeancarlo |
| CTL-18 | Dependencias con versión fijada en el lockfile; solo las aprobadas en la Fase 0 | AM-17 | M1051 Actualizar software; M1016 Análisis de vulnerabilidades (parcial) | Fijar versiones evita que una actualización maliciosa entre sola. Limitar las dependencias reduce la superficie | Bajo | RNF-10 | Jeancarlo |

## 7. Controles descartados o diferidos

Estos controles se consideraron y no se implementan en el prototipo. El motivo está en la columna "Por qué no".

| Control | Por qué no | Decisión |
|---|---|---|
| CAPTCHA en el login | El bloqueo por intentos (CTL-02) ya corta la fuerza bruta. El CAPTCHA perjudica a usuarios con discapacidad (RNF-21) y no frena a un atacante con la contraseña correcta | Descartado |
| Cambio obligatorio de contraseña cada cierto tiempo | NIST SP 800-63B lo desaconseja: lleva a contraseñas predecibles (`Clave2026!` → `Clave2027!`). Se cambia solo si hay sospecha de compromiso | Descartado |
| MFA para estudiantes | Un estudiante solo accede a su propio trámite, así que el daño de una cuenta robada es limitado (riesgo medio). El costo en usabilidad para miles de usuarios no se justifica | Descartado; se reevalúa si aparecen ataques |
| Cifrar todas las columnas de la base | Rompe la búsqueda y los filtros (RF-27) y complica todo el código. Los datos más sensibles están en los documentos, que sí se cifran (CTL-14), y hoy todos los datos son ficticios | Diferido a producción, con índices HMAC para buscar |
| Antivirus completo (ClamAV) | Necesita más de 1 GB de firmas e internet para actualizarse, y la demo es local. Las comprobaciones de CTL-06 cubren los vectores reales de un PDF malicioso | Diferido a producción |
| WAF y proxy inverso | En el prototipo no hay tráfico desde internet. Un componente que no defiende contra ninguna amenaza presente solo agrega complejidad, y tendría que aparecer en el diagrama de red | Diferido a producción |
| TLS/HTTPS | La demo corre en una red local con datos ficticios. En producción es obligatorio (RNF-01) junto con el proxy | Diferido a producción |
| Módulo de seguridad de hardware (HSM) o token para las claves de firma | Es la protección correcta para A2 en producción, pero en el prototipo las claves y los certificados son ficticios | Diferido a producción (sección 9) |
| Limitación de tasa contra denegación de servicio | Riesgo bajo en el prototipo (AM-18); el SNIESE simulado no puede caerse por carga | Diferido; riesgo aceptado R-03 |
| Escaneo de secretos y análisis de dependencias en el CI | Útil y barato, pero no cabe en el tiempo de hoy. CTL-17 y CTL-18 cubren lo básico | Diferido al siguiente sprint |

## 8. Riesgos aceptados

| ID | Riesgo | Por qué se acepta | Cuándo se revisa |
|---|---|---|---|
| R-01 | El tráfico en la red local va sin cifrar (sin TLS) | Datos ficticios y red del aula; en producción va TLS (RNF-01) | Antes de cualquier uso con datos reales |
| R-02 | Las claves de firma se guardan en la base de la aplicación | Son ficticias; la protección real es un HSM | Antes de firmar títulos reales |
| R-03 | No hay protección contra denegación de servicio | Riesgo bajo en un prototipo local | Al publicar en internet |
| R-04 | Los datos personales en columnas de la base no van cifrados | Ficticios; los documentos sí van cifrados | Antes de cargar datos reales |
| R-05 | Las cuentas del Ente solo se crean en el seed; no hay gestión de cuentas (RF-03) | Fuera del alcance de hoy. Al no existir la función, tampoco existe AM-19 por esa vía | Cuando se implemente RF-03: aplicar las reglas de la sección 9 |

## 9. Requisitos que propone este análisis

| ID propuesto | Requisito | Amenaza |
|---|---|---|
| RNF-25 | Los permisos del Ente se separan por función (verificar, emitir, registrar, auditar). Quien aprobó un trámite no puede firmar su título, y nadie puede cambiar sus propios permisos | AM-08, AM-19 |
| RNF-26 | Las claves de firma se custodian en un HSM o token del firmante y nunca salen de él | AM-10 |
| RNF-27 | La firma de un documento exige reautenticación con el segundo factor | AM-09 |

## 10. Cómo se demuestra cada control

| Control | Escenario de la demo (plan, sección 10) |
|---|---|
| CTL-02, CTL-03, CTL-05 | E6: acceso indebido |
| CTL-06 | E7: archivo malicioso |
| CTL-08, CTL-09, CTL-10, CTL-11, CTL-12 | E5: firma y separación |
| CTL-13 | E8: bitácora |
| CTL-15 | Diagrama de red: la base y el correo solo escuchan en `127.0.0.1` |
