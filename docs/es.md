# Notify.Events

Envíe las notificaciones de sus escenas de Gladys a todas las mensajerías que [Notify.Events](https://notify.events/) puede alcanzar: Telegram, Slack, Discord, Microsoft Teams, correo, SMS, llamadas de voz, su aplicación móvil… Un canal Notify.Events agrupa a los destinatarios; Gladys envía al canal.

> Developed without the hardware: feedback welcome. Desarrollada sin el hardware: sus comentarios son bienvenidos. Esta integración se escribió a partir de los clientes oficiales de Notify.Events, sin cuenta de Notify.Events; solo se comprobó con el servicio real el rechazo de un token desconocido. Cuéntenos cómo funciona en su caso en [GitHub](https://github.com/guim31/gladys-notify-events/issues).

## Lo que obtiene

- **Un dispositivo por canal**, que se encuentra en Descubrir: último resultado, último mensaje, fecha del último envío correcto y un botón que envía una prueba.
- La acción de escena **Enviar un mensaje Notify.Events**: título, mensaje, prioridad, nivel y una imagen opcional (una instantánea de cámara, por ejemplo), a un canal.
- El disparador de escena **Mensaje Notify.Events no enviado**, para recurrir a otro canal u otra integración.
- El widget del panel **Notify.Events**: el último resultado de cada canal y un botón **Enviar un mensaje** que abre un breve formulario.
- El botón **Enviar un mensaje de prueba** de la configuración.

## Requisitos

- Gladys 5.2.0 o posterior, con acceso a Internet: todo pasa por la nube de Notify.Events (`notify.events`).
- Una cuenta de Notify.Events. El plan gratuito permite 50 mensajes al mes y 2 canales, **sin archivos adjuntos**: la imagen requiere un plan de pago. Cada mensaje enviado cuenta en su plan.

## Configuración

1. En notify.events, cree un **canal** y añada sus **destinatarios** (Telegram, correo…).
2. En el canal, añada una **fuente**: elija **cURL** (sirve cualquier fuente que dé un token). Notify.Events muestra su **token**, de 32 caracteres.
3. En Gladys, rellene **Canal 1: nombre** (se muestra en Gladys) y **Canal 1: token de la fuente** y guarde. Hasta cinco canales, un token cada uno.
4. **Idioma de los textos de la integración** elige el idioma de los nombres y estados de los dispositivos, del mensaje de prueba y de los errores (francés por defecto).
5. **Enviar un mensaje de prueba** envía un mensaje a cada canal e indica cuáles lo han recibido.

El estado de conexión se pone en rojo cuando no hay ningún token, cuando un token está mal formado o cuando Notify.Events rechazó el token de un canal en su último mensaje.

## Los canales en Gladys

Abra **Descubrir**: cada canal de la configuración es un dispositivo con su nombre. Añada los que quiera usar: la acción de escena y el disparador proponen los canales añadidos. El dispositivo muestra el resultado del último mensaje (enviado, enviado sin imagen o el motivo del fallo), ese mensaje y la fecha del último envío correcto; su botón envía una prueba.

Un canal se reconoce por su posición en la configuración (canal 1 a 5): mover un token a otra posición crea un dispositivo nuevo.

## Escenas

**Enviar un mensaje Notify.Events**: elija el canal entre los dispositivos añadidos y luego:

- **Título** (opcional) y **Mensaje**: aceptan las variables de la escena. Se permiten las etiquetas `<b>`, `<i>`, `<a>` y `<br>`.
- **Prioridad**: muy baja, baja, normal, alta, muy alta (normal si está vacía). El canal puede filtrar por prioridad, y algunos destinatarios suenan más fuerte.
- **Nivel**: detalle, información, aviso, advertencia, error, éxito (información si está vacío). Algunos destinatarios colorean el mensaje según el nivel.
- **URL de una imagen** (opcional): una dirección `http://` o `https://` que la integración descarga y adjunta, como la dirección de instantánea de una cámara (`http://usuario:contraseña@camara/snapshot.jpg`, autenticación Basic). 5 MB como máximo. Si la imagen no se puede cargar, el mensaje se envía igualmente, con una nota.

La acción falla, en rojo, cuando el mensaje no se envía: token desconocido, Notify.Events inaccesible, demasiados mensajes, mensaje rechazado (límite del plan, adjunto con el plan gratuito…). La escena continúa con sus acciones siguientes.

**Mensaje Notify.Events no enviado**: se activa cuando un mensaje de una escena, del widget o de una prueba no se ha podido enviar, como máximo una vez por canal y motivo cada 15 minutos. Filtre por canal y por motivo; las variables dan el nombre del canal, el motivo y el error.

## Panel

Añada el widget **Notify.Events**: una línea por canal con el resultado y la hora de su último mensaje. **Enviar un mensaje** abre un formulario: canal, título y mensaje. Un ajuste oculta el botón.

## Límites

- Notify.Events es un servicio en la nube: sin acceso a Internet, no se envía nada.
- Notify.Events no ofrece ninguna forma de comprobar un token sin enviar un mensaje: un token erróneo se ve en el primer mensaje (o con **Enviar un mensaje de prueba**).
- Una integración externa no puede leer las imágenes de las cámaras de Gladys: indique la dirección de instantánea de la propia cámara (o de Frigate, de un grabador…). La autenticación Digest no es compatible.
- Los botones de acción de los mensajes Notify.Events (callbacks) no son compatibles.

## Solución de problemas

- **Notify.Events no conoce este token**: cópielo de nuevo desde la fuente del canal; una fuente eliminada deja de funcionar al instante.
- **Mensaje rechazado**: se han agotado los mensajes del mes del plan, o se adjuntó una imagen con el plan gratuito. El motivo indicado por Notify.Events aparece entre paréntesis.
- **Enviado sin imagen**: la cámara no ha dado su imagen (dirección, credenciales, código HTTP indicado en el mensaje).
- Registros: Integraciones → Notify.Events → Registros. Los tokens nunca se escriben allí; `LOG_LEVEL=debug` muestra cada mensaje enviado.

## Créditos

Sin relación con Notify.Events. Notify.Events es una marca de su propietario. Informe de los problemas en [GitHub](https://github.com/guim31/gladys-notify-events/issues).
