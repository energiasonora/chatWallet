# Novedades de ChatWallet

Qué cambió en cada versión, contado para quien usa la app (no para quien lee el código).
Es la fuente de verdad: `deploy.sh` la exige en cada publicación, le pone el número de
versión y la fecha, y la incrusta en la app para que **Novedades** funcione sin conexión.

Cómo se escribe:

- Todo lo que todavía no salió va bajo `## Sin publicar`, como viñetas.
- `./deploy.sh` renombra esa sección a `## X.YY — AAAA-MM-DD` y abre una nueva vacía.
- Una viñeta se escribe en castellano llano y en pasado, contando qué cambia para el
  usuario, no qué archivo se tocó. Se admite `**negrita**` y `` `código` ``.
- Si una versión no tiene nada que contarle a nadie (un redeploy), no se lista.

Las versiones anteriores a la 3.00 están en los
[releases de GitHub](https://github.com/energiasonora/chatWallet/releases).

## Sin publicar

## 3.160 — 2027-01-02

- En la página del **libro**, si ya lo compraste con tu wallet, ahora recuperás la descarga **firmando con esa wallet** (no cuesta gas). Así nadie más puede bajarse tu copia.

## 3.159 — 2026-12-30

- En el historial de **Monero**, lo que te mandás a una dirección tuya ahora muestra **las dos partes**: lo que salió y lo que entró. Y ya no desaparece de la lista cuando se confirma.

- Y cuando esa plata entra en un bloque, la app **suena y avisa que llegó**, como con cualquier otro cobro.

- **«Mis 25 palabras»** de Monero ahora se llama **«Respaldar Monero»**: después de anotarlas te pide tres al azar y, cuando acertás, el botón desaparece y no se muestran más. Tu frase de siempre también recupera ese Monero.

## 3.158 — 2026-12-29

- Con **Monero** elegido, cada vez que tocás **Recibir** sale una **dirección nueva** (una subdirección): quien reciba dos direcciones tuyas no puede saber que son de la misma persona. Las anteriores siguen sirviendo y todo llega a la misma billetera.

- Pedir Monero en un chat por primera vez ahora es **inmediato**, aunque la billetera se esté poniendo al día.

- Al **mandar Monero**, antes de confirmar se ve la **dirección completa**, con el principio y el final resaltados para compararla. Mientras se prepara hay una **barra de avance** y el botón se ve apagado; al terminar, un ✓ bien claro. Y se confirma **deslizando**, igual que en las otras redes.

- Mandar Monero ya no se corta si tocás afuera de la ventana, cancelar a mitad de camino no deja trabada la billetera, y si pasan los 5 minutos podés volver a revisar sin empezar de nuevo.

- Cuando **te llega Monero** la app ahora **suena y avisa**, y dice a qué subdirección llegó. Con Monero elegido y la app abierta vuelve a mirar sola cada 2 minutos.

- Si te mandás Monero **a una dirección tuya**, te lo dice antes de confirmar, y en el historial figura con el número de subdirección.

## 3.157 — 2026-12-22

- En **Modo frío** ahora podés firmar el **registro de autoría de MusicLog**: escaneás el QR de la compu y ChatWallet te muestra, sin conexión, cuántos archivos se registran, la huella, la red y el gas máximo antes de firmar. Sigue sin firmar contratos que no sabe leer.

- El QR de una **transacción firmada larga** ahora tiene los cuadraditos más grandes, para que la cámara lo lea más fácil.

## 3.156 — 2026-12-21

- Un contacto que **escaneaste o agregaste a mano y todavía no tiene mensajes** ahora aparece **arriba** en la lista de chats. Antes iba al fondo, debajo de todos, y parecía que no se había guardado.

- Abrir el chat con alguien que **todavía no tiene cuenta de chat** (por ejemplo, porque recién instaló la app y no terminó de conectarse) ya no dice «Todavía no se mudó… tiene que actualizar la app», un aviso que quedó de la mudanza de agosto y confundía. Ahora dice **«Todavía no tiene chat»**, ofrece mandarle una invitación y **se reintenta solo**: cuando la otra persona aparece en la red, el chat se abre sin tocar nada.

## 3.155 — 2026-12-20

- Al mandar un **audio**, ya no desaparece hasta que llega: la burbuja aparece en el acto con una ruedita y «Enviando…», y la reemplaza la definitiva cuando la red la confirma. Si el envío falla, el audio queda en el chat con **Reintentar** o **Descartar**, en vez de perderse.

## 3.154 — 2026-12-16

- **El ojo para ocultar el saldo ahora también está en Balances y en el Historial.** Antes, si tenías el saldo oculto, había que volver a la billetera para verlo. Ahora lo mostrás u ocultás desde ahí mismo, y los ojos de las tres pantallas cambian juntos.

## 3.153 — 2026-12-16

- **Comprobante para compartir, como en las apps de los bancos.** Al terminar un envío se abre el comprobante con **📤 Compartir comprobante**, y lo mandás por WhatsApp, Telegram o lo que uses. También está en la tarjeta del pago en el chat y en cada envío o cobro del Historial. Lleva el monto, los pesos si tenés P2P.me activo, de quién a quién, la fecha y un QR a la transacción: quien lo recibe puede comprobar que el pago es real, porque los datos salen de la red y no se pueden falsificar. Ojo: quien lo reciba puede ver tu dirección y sus movimientos.

## 3.152 — 2026-12-16

- **Enviar tiene botón de escanear** al lado de la dirección del destinatario. Escaneás y volvés a Enviar con la dirección puesta, sin perder el monto que ya habías escrito. Entiende también `nombre.eth` y los QR `ethereum:` que traen el monto.
- **Escanear una dirección suelta desde la pantalla principal ahora te pregunta qué querés hacer: «💸 Enviarle» o «💬 Chatear».** Antes abría un chat directo, y si era la dirección de un exchange o de un contrato el chat decía «todavía no se mudó». Si la dirección no tiene chat de ChatWallet, te lo avisa. El QR de otra ChatWallet y los contactos que ya tenés siguen entrando directo al chat.
- Los QR `ethereum:0x…@8453` (con la red, como los arman muchas billeteras) se leen bien.

## 3.151 — 2026-12-15

- **Cambio / Puente** ya no frena a quien tiene USDC en Base y nada de ETH. Antes decía «Te falta ETH» y no había forma de salir de ahí, ni siquiera para cambiar USDC por ETH. Ahora ofrece cargar el gas igual que el pago de QR: «se cargan 0,0001 ETH por 0,41 USDC (0,37 de costo + 0,04 del servicio)», aparte del monto. El confirmar lo dice, se carga y el cambio sigue solo. Con lo que sobra de la carga alcanza para varias transacciones más.

## 3.150 — 2026-12-15

- Pagar un QR con P2P.me teniendo sólo USDC en Base ya no se traba por falta de ETH para el gas. Si te falta, la ficha del pago lo dice y ofrece cargarlo: «se cargan 0,0001 ETH por 0,41 USDC (0,37 de costo + 0,04 del servicio)». Se suma al total que confirmás, se firma una sola vez y el pago sigue solo. El ETH llega en la misma transacción en que se cobra el USDC: si una de las dos cosas falla, no pasa ninguna. Alcanza para unos cuatro pagos. Si el relayer no tiene ETH para vender, el aviso de siempre: «Falta ETH».

## 3.149 — 2026-12-15

- Con **P2P.me activo**, el pago lleva su **equivalente en pesos** hasta el final: lo ves en la
  confirmación antes de deslizar, y la tarjeta del pago en el chat (la tuya y la de quien recibe)
  dice «≈ $ 20.000 ARS · dólar P2P.me $ 1.500 · al enviar». Si escribiste el monto en pesos, va
  exactamente lo que escribiste.

## 3.148 — 2026-12-15

- Con **P2P.me activo**, al enviar ves debajo del monto cuánto es en **pesos** (al dólar de
  P2P.me, el mismo de Balances), y con **⇅** podés escribir el monto directamente en pesos: abajo
  queda cuánto USDC (o ETH) sale de verdad. Sin red usa la última cotización y dice de cuándo es.

## 3.147 — 2026-12-15

- Quien escanea el QR de una ChatWallet en un Android sin la app vuelve a entrar **directo**:
  se crea su cuenta y se abre el chat, sin el cartel de «Descargar la app / Ya la tengo / Seguir
  en el navegador». La app se le sugiere en la franja de arriba, sin frenarlo.
- En Chrome (y en otros navegadores que lo permitan) aparece arriba un **ícono para instalar
  ChatWallet** como app en la pantalla de inicio. Ya instalada, no se muestra.
- En pantallas angostas, los botones del encabezado ya no se cortan: se achica el nombre.

## 3.146 — 2026-12-13

- Al abrir desde el celular un link para suscribirte, vincular o pagar, ChatWallet ya no te
  pide «esperá unos segundos e intentá de nuevo»: espera a que el chat termine de conectar y
  sigue sola.

## 3.145 — 2026-12-13

- «Pasar a otra red» ahora se llama **Cambio / Puente**, que dice mejor lo que hace: cambiar de
  moneda y mover entre redes.
## 3.144 — 2026-12-13

- **Historial nuevo** en las redes EVM: cada movimiento con un ícono de qué fue (enviado, recibido,
  permiso, contrato, cambio, puente), el monto con el ícono del token y su valor en tu moneda, y
  la contraparte con su avatar si es un contacto, el nombre si es una app conocida (P2P.me, Circle
  CCTP, Uniswap, Across) o un dibujito propio de esa dirección. Agrupado por día, y en el teléfono
  en dos líneas, sin que se corten los montos.
- Ahora aparecen los permisos y las órdenes de P2P.me, que antes no se veían, y las transacciones
  que mueven más de una cosa.
- Los tokens que no pediste y las direcciones que imitan a un contacto van a **Ocultas**. La
  dirección trucha avisa a quién se parece: es la estafa del envenenamiento de direcciones.
- Sin conexión se ve lo último que se leyó, con la hora de la lectura.
- Arreglado un agujero de seguridad: el nombre de un token basura podía meter código en la app al
  abrir el Historial.
## 3.143 — 2026-12-13

- **Archivos**: tu lista ahora vive en el nodo y la ves en cualquier dispositivo. Antes quedaba
  guardada solo en el teléfono donde subiste cada archivo: en otro, o después de borrar los datos,
  el plan contaba espacio usado sin mostrar nada. El nodo la guarda sin saber de quién es: bajo
  una llave derivada de la tuya, con nombres y tipos cifrados en tu teléfono.
- Tocás un archivo y se abre en la app: fotos, video, audio y texto (y PDF en la compu). Los
  privados se descifran ahí mismo, sin tener que guardarlos primero.
- **✕ despinea y te devuelve el espacio** del plan. Si otra persona subió el mismo archivo, para
  ella sigue guardado.
- **+ CID** suma a tu lista un archivo que ya está en el nodo, con el CID o el link. Si parte de
  lo usado no aparece en la lista, la pestaña lo dice y te sugiere esta opción.

## 3.142 — 2026-12-12

- **Pagar un QR con USDC ahora termina en una pantalla de «¡Pagado!» que no deja dudas.** Un
  tilde verde grande y animado, el monto en pesos, el comercio, el número de orden y los
  comprobantes en Basescan (la orden, el pago y la comisión), todo en una sola pantalla. Antes
  el aviso de pago era una línea chica al pie de la ficha.
- **Arreglado: después de pagar ya no aparece en rojo «te faltan…».** La ficha volvía a
  comparar tu saldo nuevo con el mismo monto, como si fueras a pagar otra vez. Si tenías justo
  lo que costaba, parecía que el pago había fallado.

## 3.141 — 2026-12-09

- **La radio sin internet ahora también anda con nodos Meshtastic.** En el Modo frío, en
  📡 Radio sin internet, está el botón **Conectar nodo Meshtastic**. Tus mensajes viajan
  cifrados igual que siempre, pero además los repiten los nodos de la red comunitaria, así que
  pueden llegar mucho más lejos que de un dongle a otro. Las apps de Meshtastic de los demás no
  los muestran. Si el nodo tiene la radio silenciada, la app te avisa.

## 3.140 — 2026-12-09

- **Panel de la radio en `chatwallet.org/radio`.** Desde Chrome o Edge (compu o Android) te
  conectás por Bluetooth a tu dongle Meshtastic y ves qué oye: nodos, señal, saltos, por qué
  repetidor llega cada cosa y un **mapa** con los nodos que publican su posición. Podés silenciar
  la radio, cambiar perfil, región, potencia y rol, reiniciarlo o apagarlo, y probar si lo que
  mandás llega: un mensaje al canal público con acuse, o la ruta hasta un nodo con la señal de
  cada tramo. No pasa por ningún servidor: todo queda entre el navegador y el dongle.

## 3.139 — 2026-12-08

- **Archivar chats.** En el **+** de un chat o grupo, «📦 Archivar chat» lo saca de la lista sin
  borrar nada. Los archivados quedan en «📦 Archivados», al pie de la lista, y vuelven solos si te
  escriben. Para devolver uno antes, abrilo y tocá «Desarchivar» en el mismo menú.
- **Salir de un grupo ahora te saca de verdad.** Si no eras quien lo administraba, la app lo sacaba
  de tu lista pero seguías siendo miembro y los demás no se enteraban. Ahora pide la baja y el grupo
  te da de baja.
- **Las herramientas (`chatwallet.org/tools`) se visten con los colores de ChatWallet**, en
  claro y en oscuro, con el gato ninja arriba. Y ahora se llega desde la app: tocá **CHATWALLET**
  arriba y está el botón **Herramientas**, junto a Novedades.

## 3.138 — 2026-12-05

- **«USDC on Ethereum» aparece en «Elegí la red».** Venía de fábrica desde la 3.134, pero si usás
  favoritas el selector muestra sólo esas, y la red nueva había entrado sin estrella: quedaba
  escondida. Ahora las redes nuevas de fábrica entran con estrella, y lo que te llega por «Pasar a
  otra red» deja visible la red de destino.

## 3.137 — 2026-12-05

- **En «Pasar a otra red» ya podés escribir lo que querés que te llegue.** Por ejemplo, para recibir
  10 USDC a cambio de ETH, escribís 10 abajo y la app calcula cuánto ETH sale, contando las
  comisiones: llega lo pedido o apenas más, nunca menos. El aviso de abajo sobraba y ya no está.

## 3.136 — 2026-12-05

- **«Pasar a otra red» ya no confunde con el recuadro de abajo.** Sin monto mostraba «Poné cuánto
  querés pasar.» en un recuadro que parecía un campo para escribir, y no lo era. Ahora indica que el
  monto va arriba, en «SALE DE», y al tocarlo te lleva ahí y abre el teclado.

## 3.135 — 2026-12-05

- **Los nombres .eth nuevos ya se reconocen.** Desde fines de octubre ENS funciona con su versión 2 y
  los nombres registrados desde entonces daban «no existe o venció». Ahora se encuentran, y un
  nombre vencido y vuelto a registrar lleva a su dueño actual, nunca al anterior.

## 3.134 — 2026-12-05

- **Ethereum ya viene en la lista de redes**, con su USDC. Si la habías agregado a mano, no
  aparece repetida: tu fila se reemplaza en el mismo lugar.
- **«Pasar USDC a otra red» ahora es «Pasar a otra red», y también mueve ETH.** Arriba elegís
  de dónde sale y abajo adónde llega, con una flecha en el medio (tocala para invertir). La app
  elige el camino sola y te lo muestra:
  - ETH de Ethereum a Base: por el **puente oficial de Base**, sin terceros y sin comisión
    (tarda 1 a 3 minutos).
  - ETH de vuelta a Ethereum o entre Base y Arbitrum: por **Across**, en segundos.
  - USDC entre redes: por **Circle**, como hasta ahora y sin comisión.
- **Cambiar USDC por ETH (y al revés)**, en la misma red con Uniswap o de una red a otra con
  Across. Útil cuando tenés USDC y te falta ETH para el gas.
- Los caminos de terceros (Across y Uniswap) cobran una **comisión de ChatWallet del 0,25 %**,
  siempre a la vista en el resumen antes de confirmar. Si el costo total supera el 10 % de lo
  que pasás, te avisa en amarillo.

## 3.133 — 2026-12-03

- **Explorador Ğ1 con cara nueva.** Los colores de ChatWallet (violeta en oscuro, claro como la app), letra de terminal, el gato ninja arriba y un botón ☀/☾ para elegir tema claro u oscuro; se acuerda de tu elección.

## 3.132 — 2026-12-02

- **Entrar sin red y sin vincular nada antes, si la compu tiene cámara.** Al escanear el QR de
  ingreso, ChatWallet ofrece «📷 Entrar con la cámara de la compu»: firma ahí mismo, sin red, y te
  muestra un QR con tu firma para que lo lea la cámara de la compu. Sirve una sola vez. El código
  de 8 sigue estando para compus sin cámara (ese sí pide vincular una vez).
## 3.131 — 2026-12-02

- **Si escaneás el QR de «Entrar con ChatWallet» estando en Modo frío,** ahora te dice que
  uses «Entrar con código». Antes decía que el chat «todavía no estaba listo», como si fuera a
  arreglarse solo esperando.
## 3.130 — 2026-12-02

- **En la app de Android, el modo avión ahora sí ofrece el Modo frío.** La app no se enteraba
  de que se había quedado sin red, así que la franja «¿Pasar a Modo frío?» nunca aparecía.
## 3.129 — 2026-12-02

- **Entrar a una app con un código, con el teléfono sin red.** En una página que lo ofrezca
  (la primera es Soberano Mail) vinculás ChatWallet una vez, con red. Después la compu te muestra
  un QR; lo escaneás con ChatWallet en Modo frío o en modo avión y te da un código de 8 letras y
  números para tipear ahí. La clave no sale del teléfono, y el código sirve una sola vez.
## 3.128 — 2026-12-02

- **Guía paso a paso para crear tu token** en `chatwallet.org/tools/token`: un panel al costado
  (abajo en el teléfono) marca lo hecho, dice qué falta y te lleva ahí.
- **Sin conexión, la app te ofrece el Modo frío.** Si te quedás sin red más de unos segundos
  (modo avión, sin señal), aparece una franja arriba con «Activar». No se prende sola: cuando
  vuelve la red, la franja se va. Y al prender el Modo frío con el teléfono todavía conectado,
  te aconseja ponerlo en modo avión.

## 3.127 — 2026-11-30

- **Crear tu propio token firmando con ChatWallet.** En `chatwallet.org/tools/token` elegís
  ChatWallet, escaneás el QR y aprobás. Cuando una página pide crear un contrato, la app ahora
  lo dice; y si es el Token soberano, muestra su nombre, el suministro y quién lo recibe.
- **Tema oscuro en las herramientas** (`chatwallet.org/tools`): siguen el tema de tu sistema y
  un botón lo cambia.

## 3.126 — 2026-11-29

- **Tocar el aviso de un cobro en junas abre el chat con quien te pagó**, si tiene
  ChatWallet, aunque todavía no esté en tu agenda: alcanza con que haya vinculado su cuenta
  Ğ1. Si no tiene ChatWallet, el aviso te lo dice.

## 3.125 — 2026-11-28

- **Cuando te pagan en junas, ChatWallet suena.** Un pago Ğ1 hecho desde Ğecko, Cesium² o
  escaneando tu QR no pasaba por el chat, y la app no se enteraba: no sonaba y el saldo no
  cambiaba hasta recargar. Ahora suena, vibra y avisa **💰 Recibiste 2,00 Ğ1**, de quién y con
  qué comentario, y el saldo se actualiza solo. Con la red Ğ1 en pantalla (cuando mostrás tu
  QR para cobrar) se entera en unos 20 segundos; en otra red, dentro de los 2 minutos. Si te
  pagaron con la app cerrada, el aviso sale al abrirla.

## 3.124 — 2026-11-25

- **El encabezado de la agenda quedó más simple:** solo **+ Grupo** (ahora con texto, el ícono
  solo no se entendía) y añadir contacto. En pantallas chicas el botón de añadir contacto
  quedaba cortado. El 📡 ya no se repite en la agenda (sigue en la pantalla principal en Modo
  frío y en el **+** del chat), y guardar o cargar la agenda en un archivo pasó a
  **Configuración → Llevar contactos a otro dispositivo**, junto al QR.

## 3.123 — 2026-11-25

- **El QR de la billetera es más liviano.** El enlace de invitación ahora lleva solo tu clave
  pública (tu dirección se calcula a partir de ella), así que pasó de ~150 a ~100 caracteres:
  el QR tiene menos cuadraditos (49×49 en vez de 57×57), más grandes y fáciles de escanear.
  Las versiones de la app anteriores a la 3.116 no lo leen con su escáner: conviene actualizar.

## 3.122 — 2026-11-25

- **El QR de la billetera ya no sale cortado en pantallas chicas.** En teléfonos con la pantalla
  agrandada o la letra grande (un S9, por ejemplo) le faltaban las esquinas de arriba y no se
  podía escanear. Ahora el QR se ajusta al lugar que queda y se ve siempre entero.
- **El saldo entra en un renglón:** el monto grande y el ticker (USDC, ETH…) más chico al lado.
  El ticker nunca se corta: si es largo, pasa entero al renglón de abajo.
- **Modo frío: el chat vuelve a tener el campo de texto ancho.** El botón 📡 del chat por radio
  ocupaba lugar al lado del campo; ahora «Radio sin internet» está dentro del menú **+**.

## 3.121 — 2026-11-25

- **La línea 🤝 ya no inventa cómo empezó un contacto.** Al reconectar un dispositivo, el chat
  se rearma, y en medio de una conversación de siempre aparecía, por ejemplo, «🤝 Entraste por su
  enlace de invitación». Ahora esa línea sale solo al comienzo de un contacto nuevo.

## 3.120 — 2026-11-25

- **El explorador Ğ1 (`chatwallet.org/g1/`) dice quién lo hace:** «Hecho por Energía Sonora»,
  con enlace a energiasonora.org (antes decía ChatWallet).

## 3.119 — 2026-11-25

- **El aviso de dispositivo dado de baja sale una sola vez.** Con un chat abierto aparecía
  repetido (arriba y en el chat, con el mismo botón). Ahora queda solo el de arriba.

## 3.118 — 2026-11-25

- **Si este dispositivo quedó dado de baja del chat, la app lo dice y lo arregla.** Puede pasar
  (el error de salir del Modo frío, arreglado en la 3.116, dio de baja las dos conexiones de un
  teléfono). El dispositivo no recibía ni mandaba nada y la app no lo decía: el chat ofrecía
  «Reabrir», que no sirve en ese caso. Ahora aparece un aviso arriba con **Reconectar este
  dispositivo**, que lo vuelve a sumar al chat y trae tu historial del respaldo.

## 3.117 — 2026-11-25

- **La lista de chats ya no se desordena por avisos internos.** Cuando alguien suma o cambia
  un dispositivo, la red manda un aviso a cada conversación. La app lo tomaba como un mensaje:
  ponía `{"initiatedByInboxId":…` como vista previa, lo subía en la lista, lo contaba como no
  leído, sonaba y hasta podía devolver un contacto que habías borrado. Ahora esos avisos no
  cuentan, y al abrir la app los chats que quedaron así vuelven a mostrar su último mensaje de
  verdad, en el orden que corresponde.

## 3.116 — 2026-11-25

- **Navegar con el dedo: izquierda avanza, derecha vuelve.** En un chat, deslizar a la derecha
  (en cualquier parte, también sobre un mensaje) te devuelve a la agenda: el chat se corre con
  el dedo y deja ver la agenda debajo. Para responder un mensaje se lo desliza a la izquierda.
  Con la agenda abierta, deslizar a la izquierda reabre el último chat que tuviste abierto, que
  lleva una raya de color en la lista. Desde el inicio, dos veces a la izquierda te deja en ese
  chat, y desde el chat, dos veces a la derecha te lleva al inicio.
- **La flecha ← del chat y el botón atrás de Android van a la agenda.** La flecha intentaba
  abrirla, pero el mismo toque la volvía a cerrar y terminabas en el inicio. Ahora la flecha, el
  botón atrás y el gesto te llevan al mismo lugar.
- **Salir del Modo frío ya no rehace los chats.** Al volver a conectarte, la app abría el chat
  por segunda vez sin cerrar el primero: no podía usar tu base guardada, armaba una nueva,
  avisaba que «el navegador borró los chats», rearmaba la lista desde el respaldo (en otro
  orden) y daba de baja la conexión anterior. Ahora, al apagar el Modo frío, la app se
  recarga y retoma tus chats tal como estaban.
- **📡 en la pantalla principal.** En Modo frío aparece la radio al lado del chat, con su
  estado a la vista: punto gris sin dongle, ámbar mientras lo busca, verde enlazado, y un
  número con cuántos ChatWallet con dongle se oyen cerca. Tocándolo se conecta o se ve quién está.
- **Modo frío sin trabas.** La confirmación y la pantalla de bienvenida salen solo la primera
  vez; esa pantalla se cierra sola, junto con Configuración, y te deja en el inicio. Las
  siguientes veces el interruptor prende directo. «¿Qué es esto?» ya no lleva a una página
  inexistente: la explicación se despliega ahí mismo, también sin internet.

## 3.115 — 2026-11-24

- **Explorador Ğ1 propio, en `chatwallet.org/g1/`.** «Ver en el explorador de bloques» ya no
  abre polkadot.js (pensado para programadores y difícil en el celu): abre una página en
  castellano que muestra el bloque en llano (quién pagó a quién, cuánto, la comisión y el
  comentario) y lo **comprueba contra un nodo de la red Ğ1**. Tocá una dirección y ves esa
  cuenta: su saldo leído de la cadena, su identidad Ğ1 y sus movimientos, cada uno con link a
  su bloque. También se puede buscar un bloque o una dirección.
- **Chat por radio, sin internet.** Con un dongle FlyLog conectado por Bluetooth, en Modo
  frío aparece 📡 en Contactos: ves quién está cerca con su ChatWallet y le escribís. El
  mensaje viaja por radio de dongle a dongle (LoRa, kilómetros en campo abierto), cifrado con
  tu billetera: sin internet, sin señal de celular y sin servidor. Cuando llega ves ✓✓; si
  no llega, se reintenta solo. Los textos largos salen en varias partes.

## 3.114 — 2026-11-24

- **Las fotos del chat se abren a pantalla completa.** Tocá una foto y se ve grande, con
  **Guardar** arriba; el botón atrás la cierra sin salir del chat.
- **Abrir lo que guardaste.** Al guardar una foto o un archivo del chat, el aviso dice
  «tocá para abrir»: en la app lo abre con la aplicación que elijas (el visor de PDF, la
  galería…), y en la web en una pestaña nueva.
## 3.113 — 2026-11-24

- **Adjuntar archivos en el chat.** En el **+** del chat hay un botón nuevo, **Adjuntar**.
  El archivo viaja dentro del mensaje, cifrado de punta a punta como un texto: no pasa por
  ningún servidor. Antes de mandarlo ves una vista previa; las fotos van comprimidas (como en
  Telegram) y podés destildar **Comprimir imagen** para mandar el original. Por ahora entran
  archivos de hasta 900 KB. Quien lo recibe ve la foto en la burbuja, o toca el nombre del
  archivo para guardarlo.
- **Tu seudónimo Ğ1 es tu link.** Si tenés identidad Ğ1, el botón de compartir manda
  `chatwallet.org/@TuNombre` en vez de la dirección g1 larga. Al abrir `chatwallet.org/@nombre`
  se busca primero ese seudónimo Ğ1 (sin importar mayúsculas) y se ve su tarjeta; los nombres
  `.eth` siguen andando escritos completos, y un nombre sin identidad Ğ1 se sigue probando como `.eth`.

## 3.112 — 2026-11-21

- **«Publicar e invitar con Ğ1» ya funciona.** En la 3.111 fallaba con «cuentaExiste is not
  a function»: la app había salido con una versión vieja de la parte que habla con la cadena Ğ1.

## 3.111 — 2026-11-19

- **La lista de chats se abre con el dedo.** Deslizá hacia la izquierda desde cualquier parte
  y la barra te sigue mientras movés el dedo; hacia la derecha se cierra igual. En el teléfono
  ya no tapa toda la pantalla: queda a la vista un borde de lo que estabas mirando. Deslizar
  un mensaje para responderlo ya no abre la barra por error.
- **Invitar con tu cuenta Ğ1.** Si tenés Ğ1 activa, el botón de compartir manda un enlace
  `chatwallet.org/@g1…` que abre tu tarjeta Ğ1. La primera vez te ofrece publicar el vínculo
  entre tu cuenta Ğ1 y tu ChatWallet; si elegís «Ahora no», no te lo vuelve a preguntar.

## 3.110 — 2026-11-17

- **ChatWallet dice con claridad que se entrega sin garantías.** Al crear o restaurar la
  billetera aparece un aviso corto: es software libre y experimental, y tus 12 palabras son tu
  cuenta, que nadie puede recuperar por vos. En Configuración, «Licencia MIT · sin garantías»
  muestra el aviso completo, con el texto legal original.
- Las invitaciones por QR o por link ahora toman la dirección de la clave pública que traen, y
  descartan la clave si no coincide con la dirección.

## 3.109 — 2026-11-16

- **Ver tus 12 palabras ya funciona con letra grande.** Si en tu teléfono tenés la letra o la
  pantalla agrandadas, la ventana de las palabras se pasaba del alto de la pantalla: no se podía
  bajar y los botones de abajo («Ya las anoté», «Comprobar») quedaban fuera de alcance. Ahora la
  ventana se desliza. Además, si dos columnas no entran, las palabras se muestran en una sola, y
  ninguna queda cortada a la mitad.

## 3.108 — 2026-11-15

- La página de inicio ahora dice con todas las letras que en ChatWallet se paga en **junas (Ğ1)**, por QR o desde el chat, con la frase de Ğecko o Cesium².

## 3.107 — 2026-11-13

- **El saldo de USDC, más claro.** Los dólares digitales (USDC, USDT, DAI) se muestran con dos
  decimales y la coma de siempre: «5,98 USDC» en vez de «5.981234 USDC». Se corta hacia abajo, así
  nunca ves más de lo que tenés. Y debajo ya no se repite «≈ US$ 5,98».
- **Si tenés activado el pago de QR por P2P.me**, con USDC en Base elegido aparece **🇦🇷 P2P** junto
  a la red y, debajo del saldo, cuántos pesos te da P2P.me por ese USDC. Al tocar la insignia ves la
  cotización, de cuándo es y que podés pagar QR de comercios de Argentina.
- En chatwallet.org, junto al libro, ahora se puede **donar en Monero**: la dirección con su QR,
  un botón para copiarla y otro que abre tu billetera.

## 3.106 — 2026-11-12

- La primera pantalla de chatwallet.org se rediseñó: el título más grande, los sellos «Sin…»
  más marcados y el gato que medita dentro de un anillo de pincel con el logo. El gato ninja
  bajó a «Custodiá».
- El gato que medita ahora respira más lento: abre los ojos, hace una pausa y los vuelve a
  cerrar, sin el salto que tenía al empezar de nuevo.
- El pie de chatwallet.org quedó en una sola línea: Manifiesto, Whitepaper, GitHub, ETHGlobal y
  Energía Sonora.

## 3.105 — 2026-11-11

- **Nueva portada en chatwallet.org.** Ahora cuenta todo lo que hace la app: chat cifrado, pagos en el mismo chat, **ETH**, dólares digitales, **Ğ1** y **Monero** (cada una con su logo), firma sin internet y tus llaves bajo tu control. La acompaña la **Flor de la Vida**: crece un círculo por sección y florece entera al final. Tiene tema claro y oscuro (sigue al de tu teléfono, o lo cambiás con el sol/luna de arriba, igual que en la app) y está en castellano, inglés y francés.
- **El lema, más claro:** «Sin KYC. Sin número. Sin registro. Sin intermediario.» Antes decía «sin teléfono» y «sin cuenta», que se podía entender como que no hacía falta un celular o que no tenías cuenta; lo que no hay es número de teléfono ni registro.

## 3.104 — 2026-11-06

- **La comisión de ChatWallet ya no se cobra sola.** El botón de confirmar el pago de QR dice el monto exacto («Confirmar $ 20.000: 12,17 USDC + 0,06 de ChatWallet») y el mensaje final muestra lo que se cobró. Si cerraste la app antes de que el pago terminara, al volver la app te pregunta si querés pagar la comisión; si decís «Ahora no», no te lo vuelve a preguntar.
- **Si un comerciante no paga, la app ya no hace nada por su cuenta.** El protocolo devuelve tu USDC solo; si después de una hora sigue retenido, la app te ofrece un botón para recuperarlo.

## 3.103 — 2026-11-05

- **Pagar el QR de un comercio argentino con USDC, ya para todos (experimental).** Escaneás el QR de un comercio (el de Mercado Pago o cualquiera de Transferencias 3.0) y un comerciante de la red P2P.me le paga en pesos; vos pagás con USDC en Base. La primera vez, un aviso te muestra la cotización, las comisiones, el límite (300 USDC por pago, sin registro) y qué pasa si algo falla.
- **Si el pago falla, tu USDC vuelve entero.** Si nadie toma la orden o la frenás, no se mueve nada; si el comerciante cancela o no paga, la orden vence y el USDC vuelve. Ahora ChatWallet revisa sola cómo terminó cada pago, aunque hayas cerrado la app, y te avisa.
- **ChatWallet cobra un 0,5 % por pago de QR, solo cuando el pago se completa.** Está a la vista en la ficha antes de pagar, junto a la comisión del protocolo.

## 3.102 — 2026-11-05

- **La tarjeta del DID de un contacto ya no muestra tus certificaciones Ğ1.** Si antes habías mirado tu propio DID, en el de otro quedaba tu «1 de 5 certificaciones». Ahora ese paso aparece solo en tu tarjeta.

## 3.101 — 2026-11-05

- **Enviar Ğ1 se confirma deslizando, como en las demás redes.** Antes era un botón, y además la dirección de quien recibe se salía de la ventana. Ahora el resumen muestra la dirección completa en su propio recuadro, cortada para que entre, y para enviar deslizás hasta el final. Si lo soltás a mitad de camino, vuelve y no se manda nada.
- **Link al explorador de bloques en cada pago Ğ1.** Al terminar un envío, en la tarjeta del pago del chat y en el detalle del historial aparece "Ver en el explorador de bloques", que abre ese bloque para comprobar la transferencia por tu cuenta. Antes solo se veía el número de bloque.

## 3.100 — 2026-11-05

- **Tu identidad Ğ1 ahora está en tu DID.** Confirmar el seudónimo, ver tus certificaciones y pedir la membresía se hace desde tu tarjeta del DID, que es donde está tu identidad. Ahí también ves tu cuenta Ğ1 y si sos miembro. En la billetera Ğ1 sigue el aviso del paso que te falta, y al tocarlo te lleva a tu DID.

## 3.99 — 2026-11-05

- **Ya podés confirmar tu identidad Ğ1 desde ChatWallet.** Si un miembro de la Ğ1 creó tu identidad, en la red Ğ1 de la billetera aparece un botón con el paso que te falta y los días que te quedan. Primero elegís tu seudónimo: la app te avisa si no es válido o si ya lo tiene otra persona, y antes de firmar te recuerda que es público y no se puede cambiar. Después ves cuántas de las 5 certificaciones tenés, quiénes te certificaron y tu cuenta para pasársela a quien te vaya a certificar. Con las 5, pedís la membresía desde el mismo lugar (se reservan 10 Ğ1 mientras la red lo evalúa).
- **Sello Ğ1 en tus contactos.** Cualquiera puede ponerse el alias que quiera, incluso el de otra persona. Si un contacto tiene identidad Ğ1, ahora al lado de su nombre (en la lista de chats y arriba en el chat) aparece **✦ Ğ1** y su seudónimo Ğ1, que es único y no se puede copiar ni cambiar. Si su alias coincide con ese seudónimo, se muestra solo el sello y su nombre deja de marcarse como sin confirmar; si se puso otro alias, el sello deja ver cómo se llama en la Ğ1. Al confirmar tu propia identidad, la app te sugiere el seudónimo a partir de tu alias.
- **Se fue "Reservar alias" del perfil.** Al escribir tu alias, la app consultaba un registro de prueba que no servía para nada y mostraba "Nombre disponible" y un botón para reservarlo que no funcionaba. Tu alias se guarda igual que siempre; ahora, mientras lo escribís, no se manda a ningún servidor. El nombre que nadie puede copiar es tu seudónimo Ğ1.
- **"Últ. vez" ya no queda atrasado.** El encabezado del chat a veces decía "Últ. vez hace 7 días" de alguien que había estado conectado hacía un rato, sobre todo justo después de que cerraba la app. Ahora cualquier mensaje de la otra persona actualiza cuándo la viste por última vez.
- **En la computadora la app ya no se pone en pantalla completa al tocar algo.** Eso queda solo para teléfonos y tablets.

## 3.98 — 2026-11-02

- **En la web también, tu clave queda guardada bajo llave.** Si usás ChatWallet en el navegador (o la instalaste como app desde el navegador), la clave de tu billetera y tu llave Ğ1 ahora se guardan cifradas con una llave que el navegador guarda aparte y que ninguna página puede leer, ni siquiera ChatWallet: solo puede usarla para abrir lo tuyo. Así, un programa que revise los datos del navegador buscando claves de billeteras ya no la encuentra escrita tal cual. Esto se activa cuando ya anotaste tus 12 palabras (o si restauraste tu billetera): si el navegador llegara a borrar esa llave, la recuperás con tus palabras. Mientras no las hayas anotado, todo queda como antes, para que nunca pierdas tu billetera por eso. No cambia nada en cómo usás la app ni se pide PIN.

## 3.97 — 2026-11-02

- **En la app de Android, tu clave queda guardada bajo llave.** Hasta ahora la clave de tu billetera se guardaba tal cual dentro de los datos de la app. Ahora se guarda cifrada con una llave que vive en el chip de seguridad del teléfono y no se puede sacar de ahí: aunque alguien copiara los datos de ChatWallet, sin tu teléfono no le sirven de nada. Lo mismo vale para tu llave Ğ1 y para tus 12 palabras mientras no las hayas comprobado. No tenés que hacer nada ni se te pide PIN ni huella: al abrir esta versión, la app guarda todo bajo llave sola, y se usa igual que antes. El candado pasa a ser el bloqueo de pantalla de tu teléfono: si no tenés uno puesto, la app te avisa para que pongas un PIN, un patrón o tu huella en los Ajustes del teléfono. Si algún día la llave del teléfono se perdiera, la billetera se recupera como siempre, con tus 12 palabras.

## 3.96 — 2026-10-30

- **La app ya no le avisa a Google ni a otros sitios cada vez que la abrís.** Los estilos, las letras y las librerías que dibujan y leen los QR venían de servidores ajenos (Google Fonts, Tailwind, unpkg, cdnjs, jsdelivr) cada vez que abrías ChatWallet, la página principal o la del libro. Así Google y esos sitios se enteraban de tu IP en cada visita, y además podían meter código en la misma página donde están tus llaves si los comprometían. Ahora todo viaja dentro de la app. Además abre más rápido y, en Android, se ve igual aunque arranque sin conexión, que es justamente lo que hace falta para usarla como billetera fría. Por fuera se ve igual que antes.

## 3.95 — 2026-10-30

- **Tus 12 palabras ya no quedan guardadas en el teléfono.** Cuando comprobás que las anotaste (la app te pregunta una palabra al azar), se borran de este dispositivo. La app no las necesita para funcionar: tu billetera, Ğ1, Monero y el respaldo de tus chats siguen andando igual. Así, si alguien llegara a leer los datos de la app, no se lleva tus palabras, que abren todo lo que hayas creado con ellas, también fuera de ChatWallet. Tu papel pasa a ser la única copia: guardalo bien. Si ya habías hecho el respaldo antes, aparece una franja que te pide comprobarlas una vez para poder borrarlas.
- **En la app de Android, tus datos no salen del teléfono.** Android ya no copia los datos de ChatWallet al respaldo de Google ni al pasarlos a un teléfono nuevo (Smart Switch, cable o wifi). Para cambiar de teléfono, se restaura con tus 12 palabras.

## 3.94 — 2026-10-29

- **Entrar a una app es un solo paso.** Antes, entrar con ChatWallet a una app como Soberano Mail pedía dos aprobaciones: primero «Conectar» y después firmar. Ahora, si la app lo soporta, aparece una sola pantalla, **«Entrar en …»**, con el texto que vas a firmar, y con **Entrar** quedás adentro. Las apps que todavía no lo soportan siguen con los dos pasos.
- **Un aviso para no caer en páginas falsas.** Arriba de la pantalla de conectar o entrar, un cartel te recuerda que compruebes que el sitio que aparece sea el mismo donde estás entrando. Ese nombre lo declara la propia página, y una página falsa puede mostrarte el QR de la verdadera.

## 3.93 — 2026-10-29

- **Pagar Ğ1 desde el chat.** En un chat, **Enviar** ahora ofrece **Ğ1 (junas)** debajo de las otras redes. Se abre «Enviar Ğ1» con la cuenta de tu contacto ya puesta: no hace falta pedírsela ni copiarla. Si tenés Ğ1 elegida como red, va directo. Al terminar queda en el chat una tarjeta con el monto y el bloque. Del otro lado dice «Te mandaron…», y la app de quien cobra lo busca en la red Ğ1 antes de marcarlo «✓ Verificado».
- **Pedir Ğ1 por el chat.** En **Solicitar pago** podés elegir Ğ1. A tu contacto le llega una tarjeta con **Pagar con Ğ1**, que abre el envío con tu cuenta y el monto.
- **Tus contactos conocen tu cuenta Ğ1, y nadie más.** Si activaste Ğ1, tu cuenta Ğ1 viaja dentro de tu perfil, cifrada, solo a la gente con la que chateás. Va firmada con las dos llaves (la de tu billetera y la de Ğ1), así nadie puede hacer pasar otra cuenta por la tuya. No se publica nada en la cadena Ğ1. Para pagarle Ğ1 a alguien desde el chat, esa persona también tiene que tener esta versión y haber activado Ğ1; mientras tanto, la opción aparece apagada y explica por qué.

## 3.92 — 2026-10-26

- **Historial de Ğ1.** En **Historial**, al elegir Ğ1 ves tus movimientos con fecha, monto, con quién y el **comentario** de cada transferencia. Los comentarios de Ğ1 viajan en la cadena junto con la transferencia, a la vista de todos, como en Ğecko y Cesium. Si la otra cuenta está en tu agenda se ve su nombre; si es miembro de la red de confianza, su seudónimo. Tocando un movimiento ves la cuenta completa y el bloque. **Ver más** trae los anteriores.
- **Historial de Monero, armado en tu teléfono.** Al elegir Monero en **Historial** ves tus cobros y envíos, sin consultar a nadie: sale de la misma billetera que se pone al día en tu dispositivo. En los cobros dice **quién te pagó**, porque cada contacto te paga a su propia subdirección (la que le diste al pedirle por el chat). En los envíos ves a quién, la comisión y la clave de la transacción, que sirve de prueba de pago. Aparece después de la próxima puesta al día de Monero.
- **«Pasar USDC a otra red» se muestra solo con USDC.** En la billetera, el botón aparece cuando tenés elegido USDC en una red que lo permite (o si tenés una transferencia en marcha). Con otra moneda ya no ocupa lugar.

## 3.91 — 2026-10-26

- **Enviar Ğ1 ya no te pide la frase de sorpresa.** Si tu billetera vino de la web a la app con «Llevar tu cuenta a la app», ahora viaja también la llave de tu cuenta Ğ1, y enviar Ğ1 anda sin pedir nada. Si la restauraste hace un tiempo (antes de que existiera enviar Ğ1), la app te la pide una sola vez al enviar. El cartel ahora dice **Firmar con Ğ1** y explica por qué: la cuenta Ğ1 sale de tus 12 palabras, no de la clave de tu billetera. La frase no se guarda; queda solo la llave Ğ1 y no se vuelve a pedir.
- Al borrar la cuenta del navegador después de pasarla a la app, se borra también la llave Ğ1.

## 3.90 — 2026-10-26

- **Copia de seguridad más clara.** Ahora te muestra solo tus 12 palabras, grandes y numeradas, para que las anotes en orden. La clave privada ya no aparece al lado (quedó en "Opciones avanzadas", por si la necesitás para otra app). Al terminar te pregunta una palabra al azar ("¿cuál es la número 7?") para confirmar que quedó bien anotada.
- **Avisos más amables.** El cartel rojo que pedía respaldar pasó a ser una franja tranquila que te invita a anotar tus palabras, y los avisos de instalar la app tienen el mismo estilo.
- **Si te invitaron, entrás directo al chat.** En Android ya no aparece el cartel de pantalla completa ofreciendo la app antes de empezar: la app se sugiere en una franja arriba, sin frenarte.

## 3.89 — 2026-10-24

- **Pasar USDC a otra red.** Hay un botón nuevo, **⇄ Pasar USDC a otra red**, en la billetera y en Balances. Elegís desde qué red y hacia cuál (Ethereum, Base, Arbitrum, OP Mainnet o Polygon) y cuánto. Usa el sistema de Circle (CCTP): quema el USDC en una red y lo emite en la otra, 1 a 1, a tu misma dirección. No pasa por pools ni por intermediarios que lo custodien. La **rápida** tarda segundos y cobra una comisión mínima (0,013 %). La **estándar** tarda de 15 a 20 minutos y no cobra comisión. Al llegar, tu app lo recibe con tu llave, y para eso necesitás un poco del gas de la red de destino. Si no tenés, elegí **Lo entrega Circle**: Circle lo emite por vos y cobra en USDC (hacia Ethereum, cerca de 1 USDC). Antes de confirmar ves cuánto sale, cuánto llega, las comisiones y el gas. Si cerrás la app en el medio, la transferencia sigue sola al volver a abrirla. Si la red de destino no estaba en tu lista, se agrega sola para que veas tu USDC.

## 3.86 — 2026-10-23

- **Actualizar la app es más corto.** En Android 12 o más nuevo la actualización se instala sin el diálogo «¿Deseas actualizar esta app?». La app se cierra sola y avisa con una notificación cuando terminó. Antes de descargar aparece un atajo a Play Protect, y si algo falla te dice qué pasó y ofrece reintentar o usar el instalador de siempre.
- **En teléfonos con Android 15 la pantalla ya no queda debajo de los botones del sistema.** Antes la barra de navegación (◁ ○ |||) se dibujaba encima de la barra de escribir del chat y de la barra de abajo. En teléfonos con letra grande o pantalla angosta, además, el botón de enviar y el del micrófono quedaban fuera de la pantalla.

## 3.85 — 2026-10-22

- **«Olvidar billetera» ahora olvida de verdad.** Antes, al olvidar una billetera y crear otra en el mismo navegador, la nueva heredaba el nombre de la vieja y veía mezclados sus chats, y a veces salía el aviso falso de «este navegador borró los chats». Ahora olvidar borra de este navegador los chats, contactos, perfil y demás datos de esa billetera, y la cuenta nueva arranca limpia. La app instalada (PWA) del mismo navegador comparte la billetera: si la olvidás o cambiás de cuenta en una ventana, la otra se entera y se actualiza, en vez de seguir con la anterior. El chat sigue funcionando en una sola ventana a la vez; si está abierto en otra, ahora el aviso menciona también la app instalada.

## 3.84 — 2026-10-22

- **Monero en el chat.** En **Solicitar pago** ahora podés pedir **Monero (XMR)**. Tu app genera una dirección distinta para cada contacto, así nadie puede unir lo que cobrás de unos y otros. Del otro lado llega una tarjeta «Te pidieron Monero» con **Pagar con Monero**, que abre el envío ya completo. Después de pagar, la app de quien paga deja en el chat la prueba del pago, y la tuya la verifica en la cadena: primero «⏳ En camino» y después «✓ Verificado: llegaron X XMR». Comprueba también que el pago haya ido a una dirección **tuya**: nadie puede mostrarte el pago que le hizo a otro como si fuera para vos.

## 3.83 — 2026-10-22

- **Ya podés mandar Monero.** Con Monero elegido, **Enviar** abre «Mandar Monero». Pegás la dirección (o escaneás un QR de Monero, que llena dirección y monto) y ponés cuánto, o tocás **Todo**. Con **Revisar**, la billetera se pone al día y arma la transacción en tu teléfono, sin mandarla todavía. Ves cuánto mandás, a quién, la comisión de la red y el total; recién con **Mandar** sale. Si algo no da, te dice por qué: la dirección no es válida, no alcanza contando la comisión, o la plata todavía espera confirmaciones (Monero la deja gastar a los ~20 minutos). Cada envío queda anotado en tu teléfono con su clave de transacción, que sirve para probar el pago más adelante.

## 3.82 — 2026-10-22

- **Monero (XMR), primer paso: recibir y ver tu saldo.** En el selector de redes, debajo de Ğ1, ahora está **Monero (XMR)**. Tu cuenta de Monero sale de tu misma frase: si restaurás ChatWallet, la recuperás también. Todo pasa en tu teléfono: la billetera baja los bloques de un nodo y busca tus pagos con tu llave de lectura, que nunca sale del dispositivo. Ves tu saldo, tu dirección y tu QR para cobrar, y lo que todavía espera confirmaciones. En **Mis 25 palabras** tenés tu cuenta en el formato estándar de Monero, para abrirla también en Feather, Cake Wallet o Monerujo. En **Ajustes de Monero** podés elegir el nodo (también uno propio) y ponerlo al día **solo con wifi**: cada día sin abrir Monero son unos 28 MB. Para no gastar batería ni datos, se pone al día solo mientras lo estás mirando, nunca en segundo plano. **Mandar** Monero llega en la próxima versión.

## 3.81 — 2026-10-22

- **Vistos: ahora sabés si leyeron tu mensaje.** Cada mensaje que mandás lleva un tilde gris (✓) cuando sale, y pasa a dos tildes celestes (✓✓) cuando la otra persona abre el chat y lo ve, como en WhatsApp. El aviso viaja cifrado como cualquier mensaje. Antes había siempre dos tildes grises que no querían decir nada. Si no querés que sepan cuándo leíste, apagá **Configuración → Confirmaciones de lectura**; igual que en WhatsApp, entonces tampoco ves las de los demás. Por ahora solo en chats de a dos.

## 3.80 — 2026-10-22

- **Mensajes de voz.** Con el campo de texto vacío, el botón de enviar pasa a ser un micrófono: lo tocás, hablás y lo mandás (o lo descartás con el tachito). Hasta 2 minutos por mensaje. El audio viaja cifrado de punta a punta dentro del mismo mensaje, como un texto: no se sube a ningún servidor. Del otro lado se ve con su duración y su onda, se escucha ahí mismo y se puede acelerar a 1,5× o 2×. También se pueden reenviar. Quien te escuche tiene que tener esta versión o una más nueva: en las anteriores el audio no se ve bien. En la app de Android, la primera vez te pide permiso para usar el micrófono.

## 3.79 — 2026-10-19

- **La ficha de la versión ahora se abre con animación.** Al tocar la pestaña «CHATWALLET» del costado, la ficha sale de la pestaña, se despliega y su contenido entra en cascada. Al cerrarla se pliega y vuelve a la pestaña. **Novedades** también sube con una animación. Si en tu teléfono pediste reducir el movimiento, las fichas se abren sin animación, como antes.

## 3.78 — 2026-10-19

- **Las apps en las que firmás ya no se mezclan con tus contactos.** Cada vez que entrabas con ChatWallet a una app (Soberano Mail, StealthPay, el panel, la tienda del libro) aparecía un "contacto" más en tus chats, con un nombre hexadecimal. Ahora las apps se listan aparte: al final de la lista de chats hay una sola fila («🔗 N apps conectadas») que lleva a **Configuración → Apps conectadas**. Ahí ves cada app con su nombre, cuándo la usaste por última vez y el botón para desconectarla. Las que ya tenías mezcladas salen solas de tus chats la próxima vez que abras la app; tus contactos reales no se tocan.
- **Al vincular, ChatWallet te dice quién dice ser la app.** Las apps nuevas se presentan con su nombre y su sitio, por ejemplo «Panel de uso» desde uso.chatwallet.org, y avisan si son de un solo uso o si quedan conectadas. Lo declara la propia app y no está verificado, así que se muestra como tal. Lo que firmás y lo que pagás se sigue mostrando entero antes de aprobar.
- **Las sesiones de un solo uso se cierran solas.** Cuando una app termina, por ejemplo después de firmar para entrar, le avisa a ChatWallet y deja de figurar como conectada. Las que quedan sin uso se archivan solas: a las 24 horas las de un solo uso, a los 30 días las demás. «Desconectar» ahora también le avisa a la app.
- **Protocolo abierto: CW Connect.** El mecanismo con el que una página web le pide firmas a ChatWallet por XMTP quedó escrito como especificación pública (`cw-connect/SPEC.md` en el repositorio de ChatWallet), con una implementación de referencia y vectores de prueba, para que cualquier sitio pueda sumar «Entrar con ChatWallet». Las apps viejas siguen funcionando igual.

## 3.77 — 2026-10-14

- **El aviso de «este dispositivo quedó fuera de la conversación» ahora queda fijo arriba del chat.** Antes aparecía arriba de todo de los mensajes y en un chat largo quedaba escondido, junto con el botón que lo arregla («Reconectar este dispositivo» o «Reabrir el chat»). También aparece si el problema salta recién al enviar un mensaje.

## 3.76 — 2026-10-14

- **Las invitaciones a grupos ahora se aceptan o se rechazan.** Cuando alguien te agrega a un grupo, aparece en tu lista marcado como «Invitación». Al abrirlo podés **Aceptar** o **Rechazar**. Hasta que decidas, sus mensajes no suenan ni te notifican y no podés escribir. Si lo rechazás, sale de tu lista y no vuelve con los mensajes siguientes. La decisión vale para todos tus dispositivos. Los grupos que ya tenías y los que creás vos no cambian.
- **Si salís de un grupo y te vuelven a invitar, te llega la invitación.** Antes, después de tocar «Salir del grupo», el grupo quedaba oculto para siempre aunque un administrador te agregara de nuevo.

## 3.75 — 2026-10-14

- **Los chats grupales ya no se quedan en «El chat no está listo».** Si abrías un grupo con ChatWallet abierta también en otra pestaña o ventana, el grupo mostraba un error sin explicación y, al cerrar la otra, no cargaba nunca. Ahora dice que el chat está abierto en otra ventana, y cuando la cerrás el grupo carga solo, igual que los chats de a dos. «Reintentar» también vuelve a abrir el grupo.

## 3.74 — 2026-10-13

- **Agregar una red ya no depende de una lista vieja.** Al poner el Chain ID, la app consulta la
  lista pública de redes al día (la misma que muestra chainlist.org), así que encuentra redes
  nuevas como Arc. Sin conexión sigue usando la copia incluida, que ahora se renueva con cada
  versión.
- Al autocompletar, la app prueba los nodos de esa red y te deja el oficial de la red si responde
  rápido (si no, el más veloz), con los demás de repuesto. Antes ponía el primero de la lista, aunque estuviera caído.
- Si el RPC que vas a guardar pertenece a otra red, la app te avisa y no lo guarda.

## 3.73 — 2026-10-11

- El enlace del libro ahora muestra la tapa cuando lo compartís en redes.

## 3.72 — 2026-10-10

- **Pago de QR en prueba: la ficha ahora dice exactamente lo que sale.** El total incluye la
  comisión fija del protocolo para pagos chicos, y el botón y los avisos repiten ese mismo número.
- Cuando el pago está activado, el aviso de arriba de la ficha pasa a verde.
- Si la red tropieza justo al enviarle el QR al comerciante, la app reintenta sola.

## 3.71 — 2026-10-10

- **En prueba: pagar el QR de un comercio argentino con USDC.** Un comerciante de la red P2P.me
  le paga al comercio en pesos y cobra tus USDC en Base. Todavía está apagado mientras lo
  probamos con pagos reales; cuando esté listo lo vas a ver en la ficha que se abre al escanear
  el QR.
- **Se terminó el aviso repetido de «este navegador borró los chats guardados».** No era el
  navegador: pasaba al tener ChatWallet abierta dos veces a la vez (dos pestañas, o una
  pestaña y la app instalada). La segunda arrancaba el chat por su cuenta y dejaba a la primera
  fuera de sus conversaciones. Ahora el chat funciona en una sola ventana a la vez: la otra te
  avisa, y arranca sola cuando cerrás la primera.
- Si un dispositivo ya había quedado dado de baja del chat por ese problema, el aviso del chat
  trae un botón **«Reconectar este dispositivo»** que lo vuelve a sumar y recupera tu respaldo.

## 3.70 — 2026-10-10

- **Un chat que no puede sincronizar ya no esconde tus mensajes.** Antes, si la sincronización
  fallaba, la pantalla quedaba en «No se pudieron cargar los mensajes» aunque los mensajes
  estuvieran guardados en el dispositivo. Ahora se muestran igual, con un aviso arriba.
- Si el motivo es que **este dispositivo quedó fuera de la conversación**, la app lo dice en
  vez de ofrecer un «Reintentar» que no podía arreglarlo, y te deja intentar reabrir el chat.
  Si el dispositivo fue dado de baja desde otro de los tuyos, también te lo avisa.

## 3.69 — 2026-10-10

- **Si usabas ChatWallet en el navegador, ahora podés pasar tu cuenta a la app.** En la app
  recién instalada, tocá «¿Ya la usabas en el navegador? Traer mi cuenta». Se abre el
  navegador, confirmás ahí y la app queda con la misma cuenta: la misma dirección, los mismos
  fondos, contactos y chats. Tu frase no pasa por ningún servidor: viaja cifrada de una app a
  la otra, dentro del mismo celular. Al terminar, el navegador te ofrece borrar la cuenta de
  ahí.
- **En Android, la app se ofrece antes de crear la cuenta.** Si entrás desde el navegador
  del celular, antes de crear tu billetera te proponemos instalar la app, que te avisa de
  mensajes y pagos aunque la cierres. Si llegaste por una invitación, después de instalarla
  tocás «Ya la tengo» y la invitación se abre en la app. También podés seguir en el navegador,
  como antes.
- Con la app recién instalada, abrir una invitación ya no intenta crear la billetera antes de
  que la app termine de arrancar.

## 3.68 — 2026-10-09

- **La ficha del QR de pago argentino se rehízo** (la que aparece al escanear el QR de un
  comercio):
  - Arriba de todo dice si se puede pagar desde ChatWallet. Todavía no se puede: te muestra
    cuánto sería en USDC y si te alcanza. Antes eso estaba en la última línea, tapado por el
    teclado.
  - Dice **con qué se pagaría (USDC en la red Base)** y **cuánto USDC tenés ahí**. Si no te
    alcanza, te dice cuánto te falta.
  - En **tema claro** ahora se lee: las cajas eran grises con letra gris encima.
  - Al tipear el monto, el título ya no se va para arriba de la pantalla.

## 3.67 — 2026-10-09

- Se fue la línea **"SmartWallet: 0.00 CWLT"** de debajo del saldo. Mostraba un token que
  todavía nadie puede tener y hacía consultas de red de más en cada refresco.
- La app ya no intenta conectarse a un servicio de desarrollo en **tu propia computadora o
  teléfono** (`localhost`) al abrir la billetera. Fallaba siempre y no tenía por qué pasar.

## 3.66 — 2026-10-09

- **Balances ahora muestra todas tus redes**, no sólo 6 favoritas. Arriba va lo que tiene
  saldo, de lo que más vale a lo que menos. Las redes en cero, las testnets y las que no
  respondieron quedan plegadas abajo. Abre al instante con los últimos saldos conocidos y
  se actualiza solo.
- Con el **ojo** de cada fila ocultás una red o un token de Balances: deja de sumar al total
  y pasa a **Ocultas**, desde donde lo volvés a mostrar.
- Las **favoritas (★) ya no tienen tope**: vuelven a servir sólo para ordenar el selector de redes.
- **Arreglo: la app ya no se recarga sola mientras la usás.** Cuando la red del chat andaba
  lenta, la app creía que el chat se había colgado y recargaba la página entera, a veces
  varias veces seguidas. Ahora distingue un chat lento de uno trabado. Si de verdad no
  responde, te avisa con un botón para recargar en vez de hacerlo de golpe.

## 3.65 — 2026-10-08

- Al **vincular una dApp** (MusicLog, Soberano Mail…) ahora le llega tu perfil: tu alias y tu
  avatar, firmados con tu wallet. Así la dApp muestra tu foto en vez de un círculo de colores.
  El aviso de vincular lo dice antes de que aceptes.

## 3.64 — 2026-10-08

- **Nueva pestaña Balances** (en el lugar de Docs). Muestra cuánto tenés **en total** sumando
  tus redes favoritas (hasta 6), cuánto hay en cada una y qué porcentaje del total es, con lo
  que más vale arriba. Tocar una red te lleva a la billetera con esa red elegida. Si todavía no
  marcaste favoritas, muestra las redes principales.
- **Elegí en qué moneda ver tus saldos**: dólares, euros, pesos, ETH o BTC (por defecto,
  dólares). Se cambia arriba en Balances o en **Configuración**, y debajo del saldo de la
  billetera aparece lo que vale (por ejemplo, *≈ US$ 12,40*). Los precios se leen de la cadena:
  oráculos de Chainlink y, para el peso, el dólar al que se vende USDC en P2P.me. Sin conexión
  se muestran los últimos, con su antigüedad.
- Ahora podés marcar **hasta 6 redes favoritas** (★).
- La pestaña **Docs**, que no hacía nada, ya no aparece en la barra de abajo.

## 3.63 — 2026-10-08

- **Recortar tu foto de perfil.** Al elegir la imagen de tu DID se abre un recortador:
  arrastrás para mover, pellizcás o usás la barra para acercar, y lo que queda dentro del
  círculo es lo que ven los demás. Antes la foto se cortaba sola al centro y la cara podía
  quedar afuera.

## 3.62 — 2026-10-07

- **Entrar con ChatWallet desde otra web abierta en la misma computadora** (por ejemplo,
  Soberano Mail → "Abrir ChatWallet aquí") ya no falla con "El chat todavía no está listo". La
  app espera a que el chat conecte ("Conectando el chat para vincular…") y te muestra el
  pedido sola. Si el chat no llega a conectar, recargar la página reintenta el pedido.
- Se arregló un **"No se pudo conectar: synced 1 messages…"** que a veces cortaba la
  vinculación con una web o un pedido de pago aunque todo estuviera bien.

## 3.61 — 2026-09-30

- **Fijar mensajes 📌.** Mantené apretado un mensaje y tocá 📌: queda fijado **para los dos**
  (o para todo el grupo), en una barra arriba del chat. Tocar la barra te lleva al mensaje; si
  hay varios fijados, cada toque pasa al siguiente. La ✕ lo desfija, y lo puede desfijar
  cualquiera del chat.
- **Quitar una reacción ahora funciona de verdad.** Antes el emoji volvía a aparecer solo y la
  otra persona lo seguía viendo.
- Las **reacciones que te llegaban con la app cerrada** ahora aparecen al abrirla; antes se
  perdían.

## 3.60 — 2026-09-30

- **Arreglo importante: un error al abrir la app ya no borra tu billetera.** Si algo fallaba
  al arrancar, la app borraba la wallet guardada y te pedía crear o restaurar una. Quien no
  había anotado su frase la perdía, con sus fondos. Ahora la wallet queda guardada y la app
  te dice qué falló.
- Si el chat no logra arrancar, ahora ves **el motivo en pantalla** (antes decía "ver
  consola", imposible en un teléfono) y un botón **Reintentar** que lo vuelve a intentar sin
  recargar la página.
- Si abrís un link de ChatWallet **adentro de Instagram, Facebook, TikTok u otra app**, te
  avisa antes de crear la billetera: ahí el chat puede no funcionar y la wallet quedaría
  encerrada en esa app. En Android te ofrece **Abrir en Chrome**; en iPhone, cómo pasarlo a
  Safari.

## 3.59 — 2026-09-28

- **Nombres `.eth`.** En **Enviar** y al agregar un contacto podés escribir `vitalik.eth`
  (o un `.base.eth`) en vez de la dirección: debajo ves a qué dirección apunta antes de
  confirmar, y lo que se firma es esa dirección. Un nombre **vencido** no se acepta, aunque
  todavía guarde la dirección de su dueño anterior.
- **Tu link para que te escriban: `chatwallet.org/@tunombre.eth`.** Abre ChatWallet (la web
  o la app) directo en un chat con vos. También sirve con una dirección: `chatwallet.org/@0x…`.
- Los contactos con nombre `.eth` lo muestran en la lista de chats, sin la marca de "sin
  confirmar": ese nombre está verificado en la cadena.
- **Arreglo de seguridad:** el nombre que alguien se pone en su perfil y el último mensaje que
  te manda ya no se interpretan como código en la lista de chats. Un contacto podía hacer
  correr código en tu app escribiéndose un nombre armado a propósito.

## 3.58 — 2026-09-28

- Al escanear el QR de un comercio argentino que **no trae monto** (el que se pega en el
  mostrador de cualquier kiosco), ahora podés **poner cuánto pagás** y la ficha te dice al
  instante **cuántos USDC son**. Acepta el monto como lo escribís: `5.000`, `5.000,50` o `5000`.
- El spread de la cotización se muestra con coma (`2,5 %`).

## 3.57 — 2026-09-27

- **Ya podés enviar Ğ1.** Con la red Ğ1 elegida, **Enviar** abre el envío: pegás la cuenta
  `g1…` (o un pedido de pago de Ğecko) o elegís un contacto que tenga Ğ1, y antes de firmar
  ves quién es en la red de confianza. Si tenés dividendo universal por cobrar, se cobra en
  la misma operación, como hace Ğecko. El comentario es opcional y queda público en la
  cadena.
- Al escanear un QR de Ğ1 aparece **Pagar en Ğ1**, con el monto y el comentario del pedido
  ya cargados.
- El saldo Ğ1 ahora se lee **directo de la cadena**. Antes salía de un índice que a veces
  mostraba menos de lo que tenías.

## 3.56 — 2026-09-27

- Al escanear el QR de una cuenta **Ğ1**, antes de agregarla ves su identidad en la red de
  confianza: si es miembro o en qué punto está (esperando certificaciones, membresía vencida,
  revocada), cuántas certificaciones tiene y hasta cuándo vale. Si esa persona vinculó su
  chat, un botón la **agrega a tu agenda** con su seudónimo Ğ1, y desde ahí chatean y le
  pagás en cualquier red como a cualquier contacto. Si no lo vinculó, podés mandarle tu
  invitación.

## 3.55 — 2026-09-27

- El escáner ahora **reconoce los QR de Ğ1**: la cuenta sola, los pedidos de pago de Ğecko
  (con monto y comentario) y las claves viejas de Duniter v1. Te muestra quién es, si es
  miembro de la red de confianza, cuánto te pide y, si esa persona vinculó su chat, un botón
  para **abrir el chat**. Pagar en Ğ1 llega en la próxima versión: por ahora podés copiar la
  cuenta.

## 3.54 — 2026-09-27

- Llegó la **Ğ1 (junas)**, la moneda libre. Está al final del selector de redes, debajo de
  las demás. Al elegirla ves tu saldo en Ğ1, el **dividendo universal** que tenés por
  cobrar y, si sos miembro de la red de confianza, tu identidad con un ✦. **Recibir** y el
  QR muestran tu cuenta `g1…`, para que te paguen desde Ğecko o Cesium². Enviar Ğ1 llega
  en la próxima versión.
- Tu cuenta Ğ1 sale de tu **misma frase semilla**, y es la misma que ves en Ğecko o
  Cesium². Si ya sos miembro de la Ğ1, restaurá ChatWallet con la frase de tu billetera Ğ1 y
  tenés tu cuenta y, además, chat. La frase no se guarda: solo tu dirección Ğ1.
- **Restaurar con frase** ahora acepta frases en español, francés, italiano y portugués,
  con o sin tildes. Ojo: la misma frase en otro idioma abre otra identidad de chat, así que
  usá siempre la misma, en el mismo idioma.
- En la tarjeta de un contacto aparece **✦ Ser vivo · miembro Ğ1**, con su seudónimo, sus
  certificaciones y hasta cuándo es miembro, si esa persona vinculó su dirección con su
  cuenta Ğ1 en Ius Naturalis.

## 3.53 — 2026-09-24

- Al compartir **chatwallet.org** en X, WhatsApp, Telegram o cualquier red, el link ahora se ve
  con una tarjeta grande: el gato, *La wallet soberana* y los cinco "sin". Antes salía el link
  pelado, sin imagen.

## 3.52 — 2026-09-24

- **La página de inicio (chatwallet.org) se renovó.** Arriba dice qué es ChatWallet: *la wallet
  soberana — sin KYC, sin SIM, sin teléfono, sin cuenta, sin intermediario*. Enseguida, un celular
  animado muestra el uso de todos los días: escaneás el QR de alguien, chatean y le mandás cripto
  desde el mismo chat. Después, lo que hace la app en tarjetas, y al final el libro *Cripto para
  Soberanos* con su tapa nueva, que es el que financia el proyecto.
- Arreglos de la página de inicio: los dos botones de instalar ahora miden lo mismo, el selector
  de idioma ya no se encima con el nombre en el celular, y la lista del pie de página no muestra
  más viñetas sueltas contra el borde.

## 3.51 — 2026-09-21

- En el APK, los botones de **enviar** y **recibir** —los de la pantalla principal y los del chat—
  ahora **vibran** con un toque corto al apretarlos, para que se sienta que la app tomó el toque
  cuando se trata de plata.

## 3.50 — 2026-09-21

- El aviso de **“Tenés 1 mensaje nuevo de …”** que aparece al abrir la app ahora se puede tocar:
  abre ese chat. Si los mensajes son de varias personas, abre la lista de chats. Antes avisaba y
  no hacía nada al tocarlo.

## 3.49 — 2026-09-21

- **Tus contactos se ven aunque el chat no conecte.** La agenda está guardada en tu dispositivo,
  pero la app la leía recién cuando la red de mensajes terminaba de arrancar: si eso fallaba
  —el puntito rojo junto al botón de chats— la lista aparecía vacía y parecía que se habían
  borrado. No se habían borrado. Ahora se leen apenas abre la wallet.
- Si alguna vez la agenda no se puede descifrar, **ya no se borra**. Antes, en ese caso, la app la
  eliminaba y decía que “se resetearon”. Ahora guarda una copia intacta y te avisa que no se
  borró nada.

## 3.48 — 2026-09-21

- **Arreglo de seguridad importante.** La tarjeta de un pago o de un pedido de pago en el chat
  mostraba sin filtrar datos que escribe la otra persona —el monto, el nombre de la red, el
  explorador—. Alguien que te escribiera podía armar un mensaje que ejecutara código dentro de
  tu wallet. Ahora todo lo que viene del otro lado se muestra como texto, y un link de
  explorador sólo aparece si es una dirección web común. **Actualizá todos tus dispositivos.**
- **Solicitar pago** ahora te deja elegir **qué token** pedís, en vez de pedir siempre en la red
  que tengas activa. Y del otro lado se lee bien: antes, pedir 10 USDC podía llegar como
  *“Te solicitaron 10 ETH”*, y el botón Pagar abría el envío en la red que estuviera activa.
  Ahora el pedido dice qué token es, Pagar abre el envío ya en ese token, y si no lo tenés en tu
  lista te ofrece agregarlo primero. La dirección del nodo que viaja con el pedido nunca lleva tu
  clave de API.

## 3.47 — 2026-09-21

- Los dos botones de plata del chat **dicen qué hacen**: la flecha de siempre, ahora con una
  moneda. Violeta con la flecha hacia arriba, **pagarle** a quien estás chateando; gris con la
  flecha hacia abajo, **pedirle** plata. La moneda lleva un rombo y no un signo de ningún país.

## 3.46 — 2026-09-21

- Cambiar a una red cuyo **nodo no contesta** dejaba el saldo en *Cargando…* para siempre (pasó
  al pasar a Ethereum mainnet). Ahora la app espera 12 segundos y no más, **prueba sola los otros
  nodos** de esa red —y si la red no tenía de repuesto, se los busca en el diccionario de cadenas—,
  y se queda con el que anda. Si no anda ninguno, lo dice: el saldo muestra *Sin respuesta* y sale
  un aviso que, tocado, te lleva a cambiar el nodo en **Administrar redes**.

## 3.45 — 2026-09-21

- En el APK, el **botón atrás del celular** ahora cierra la ventana que está adelante, de a una
  por vez. Con varias encimadas —Configuración → Administrar redes → Añadir nueva red— cerraba
  una de atrás: en pantalla no cambiaba nada y parecía que el botón no funcionaba.

## 3.44 — 2026-09-21

- En la barra de contactos angosta, la etiqueta gris con la dirección **se le subía encima a la
  hora** y el renglón quedaba ilegible. Esa etiqueta nunca cedía espacio: ahora, cuando la barra
  es angosta, directamente no se dibuja —quedan el nombre y la hora, que es lo que se lee— y
  vuelve sola al ensanchar la ventana. La dirección completa sigue a un toque, en el avatar.

## 3.43 — 2026-09-20

- El renglón que ya había quedado con `{"cw":4,"t":"res"…}` guardado **se limpia solo** al
  abrir la app: la 3.42 evitó que volviera a pasar, pero el que estaba escrito seguía ahí
  hasta que llegara otro mensaje. Se reemplaza por el último mensaje de verdad que haya en tu
  historial local; si no hay ninguno, el renglón queda sin vista previa.

## 3.42 — 2026-09-20

- Si le pusiste un **apodo** a alguien y esa persona no declaró ningún nombre en su perfil, ahora
  se ve tu apodo —arriba del chat y en la barra lateral— en vez de su dirección `0x8990…1d80`.
  El nombre que declara el otro sigue mandando cuando existe (cualquiera puede llamarse como
  quiera, y por eso se marca); el tuyo, en cambio, no lo puede falsificar nadie.
- La lista de contactos mostraba de vez en cuando un renglón con `{"cw":4,"t":"res"…}` en crudo y
  encima le robaba el lugar a la última conversación de verdad. Era la app leyendo **su propio**
  mensaje de sincronía: se filtraba el de los demás, pero no el propio.

## 3.41 — 2026-09-20

- El **"En línea"** del chat dejó de mentir. Nadie puede avisar de forma confiable que cerró la
  app —cerrar la ventana no deja tiempo de mandar nada por la red—, así que el estado se
  quedaba pegado: una wallet cerrada hacía horas seguía figurando en línea del otro lado. Ahora
  "en línea" es un permiso que **vence a los 10 minutos** si no se renueva, y mientras estás
  mirando el chat tu app lo renueva sola. Al salir del chat, esconder la app o cerrarla, se avisa
  —y si el aviso no llega, el estado vence igual y pasa a decir cuándo fue la última vez.

## 3.40 — 2026-09-20

- El aviso de **"Reenviado a …"** ahora se puede tocar y abre el chat de quien lo recibió.
  Reenviar no te mueve del chat donde estás —eso sigue igual—, pero después casi siempre
  querés ver cómo quedó allá, y había que ir a buscarlo a mano en la lista.

## 3.39 — 2026-09-20

- **Reenviar un mensaje** —mantenés apretado y tocás la flecha— no hacía absolutamente nada
  desde que se agregó, en la 3.25. Eran dos fallas encimadas: la pantalla para elegir a quién
  reenviar se rompía antes de abrirse, y por debajo el pedido de conversación se colgaba sin
  devolver ni un error. Ahora abre la lista de contactos, manda el mensaje y te avisa a quién
  se lo mandaste, sin sacarte del chat donde estabas.
- Las **respuestas que te llegaban no se guardaban** en el historial local: un detalle del formato
  las hacía fallar al archivarlas, y de paso se llevaba puesto al resto de los mensajes del mismo
  lote. Como no quedaban guardadas, tampoco entraban en el respaldo ni en la sincronía entre las
  dos puntas: al cambiar de dispositivo, esas respuestas no aparecían.

## 3.38 — 2026-09-20

- El renglón de conexión del chat —**En línea**, **Desconectado** y el *Últ. vez*— nunca
  había pasado por las traducciones: se veía en castellano aunque tuvieras la app en inglés o
  en francés. Ahora está en los tres idiomas, con el lapso donde corresponde en cada lengua
  (*hace 11 días*, *Last seen 11 days ago*, *Vu il y a 11 jours*), y cambia al instante si
  cambiás de idioma con un chat abierto.

## 3.37 — 2026-09-20

- En el chat, el **"Últ. vez"** dejó de contarse siempre en minutos. Decía cosas como
  *hace 15945 min*, que no las lee nadie: ahora sube de unidad a medida que pasa el tiempo
  —minutos, horas, días, meses, años— y el número siempre queda chico.

## 3.36 — 2026-09-20

- **Novedades ya no te interrumpe**: al estrenar una versión sale una notificación, y la pantalla
  se abre sólo si la tocás. Antes se abría sola apenas entrabas, tapando la app para algo que no
  pediste. Sigue estando en el modal de la marca y en Configuración.
- Cada dispositivo mantiene **una sola identidad de mensajería**: cuando el navegador borra la base,
  la identidad que murió con ella se da de baja sola en vez de quedar ocupando lugar. XMTP permite
  10 por wallet y al llegar a 10 el chat deja de arrancar; así el contador no sube nunca.
- El botón **Revocar instalaciones antiguas** de Configuración estaba mirando la red de desarrollo
  desde la mudanza de agosto: no revocaba nada. Ahora trabaja sobre la red real.

## 3.35 — 2026-09-20

- Los dos lados de un chat ahora **se ponen de acuerdo solos**. Al abrir una conversación, cada
  teléfono le manda al otro un resumen mínimo de lo que tiene —por día, cuántos mensajes y una
  huella, unos cientos de bytes— y el que tiene de más completa lo que falta. No pasa por ningún
  servidor: el que reenvía es el que escribió esos mensajes, y sólo puede reenviar los suyos.
  Vuelven con su fecha original, en su lugar del hilo, sin repetirse y sin figurar como nuevos.
  Si te borraron la base, la app pide el historial faltante a todos tus contactos apenas arranca.

- ChatWallet le pide al navegador que **no borre** sus datos. Sin ese pedido, cuando al disco le
  falta espacio el navegador tira el almacenamiento del sitio sin avisar: se va la base del chat,
  la app estrena identidad de mensajería y **todo lo que te escribieron mientras estaba cerrada
  queda ilegible para siempre**. Pasó de verdad en una Mac con el disco lleno: seis identidades
  nuevas en tres semanas y mensajes que nunca aparecieron, sin una sola advertencia.
- Y si ese borrado igual ocurre, ahora la app **lo detecta y lo dice**: restaura lo que haya en tu
  respaldo y te avisa que puede faltar lo que te mandaron con la app cerrada, para que pidas que
  te lo reenvíen. Antes parecía, simplemente, que nadie te había escrito.
- El chat avisa cuando vas por **8 de las 10 identidades** que permite la red de mensajes. Al
  llegar a 10 deja de arrancar, y cada borrado de base gasta una.

## 3.34 — 2026-09-18

- Los pedidos de firma de una dApp (como StealthPay) **ya no se pierden** cuando la conexión
  con la red de mensajes se corta un momento. El pedido llegaba y quedaba guardado, pero la
  app no lo mostraba nunca, y la dApp esperaba tres minutos hasta rendirse. Ahora ChatWallet
  revisa cada pocos segundos si quedó algún pedido sin atender y lo muestra.

## 3.33 — 2026-09-18

- En el APK, el celular **ahora sí vibra** cuando algo pide tu firma, y también al leer un QR,
  deslizar para responder o abrir las reacciones. La vibración que se había agregado en la 3.30
  no llegaba nunca al motor: Android la bloqueaba si no habías tocado la pantalla antes, y un
  pedido de firma llega justamente sin que toques nada. Ahora vibra por la vía nativa del
  teléfono. El pedido de firma son de verdad **dos pulsos**, como estaba pensado: antes salía
  uno solo.

## 3.32 — 2026-09-18

- La **lista de contactos** también dejó de mostrar los mensajes del puente en crudo: se le
  había arreglado al chat pero no a la vista previa, que se dibuja por otro lado.
- Cuando una dApp pide una transacción que llama a un contrato, ChatWallet **la simula antes
  de que la firmes** y te dice qué pasaría: cuánto sale y cuánto entra de cada saldo tuyo, qué
  **permisos** le estarías dando a otro contrato (incluidos los sin límite), o si la
  transacción **va a fallar** y solo perderías la comisión. Antes, lo que ChatWallet no sabía
  leer se firmaba a ciegas. Es una simulación y no una garantía, y la pantalla lo avisa. En
  las redes cuyo nodo no permite simular, también lo avisa.

## 3.31 — 2026-09-09

- Los pedidos que manda una dApp ahora se distinguen de un vistazo: **vincular** es azul,
  **firmar** violeta y **mover dinero** ámbar, cada uno con su ícono y su etiqueta. Antes los
  tres eran la misma tarjeta violeta y sólo se diferenciaban leyendo el texto.

## 3.30 — 2026-09-09

- El sitio dejó de pasar por un intermediario: ahora lo entrega Cloudflare directamente. En
  agosto una persona en Costa Rica se comió un error del intermediario y nunca llegó a abrir
  la app; ese eslabón ya no existe.
- El celular **vibra** cuando algo pide tu firma: una dApp, un pago del libro, una transacción
  fría o un envío. Son dos pulsos, distintos del toque del escáner. Antes el APK no vibraba
  nunca — le faltaba el permiso, así que tampoco vibraba al escanear un QR ni al deslizar
  para responder.
- Los mensajes que la app intercambia con las dApps ya no se ven como bloques de código en el
  chat: ahora dicen en una línea qué pasó («Una dApp pidió tu firma»), en tu idioma.

## 3.29 — 2026-09-09

- Vincular una dApp (como Ius Naturalis o StealthPay) ya no depende de la cámara: en **Escanear**
  hay un botón **Pegar código** que acepta lo mismo que un QR — el link de vinculación, un pago,
  una transacción fría o una agenda de contactos.
- Si la dApp está abierta en **este mismo dispositivo**, su botón «Abrir en chatWallet» ahora
  trae el pedido directo a la app, sin sacarle una foto a la pantalla de al lado.

## 3.28 — 2026-09-08

- Se corrigió un texto que decía que el proyecto no tiene token: **sí lo tiene** (CWLT) y hubo
  una preventa. Lo que es cierto, y se puede verificar en la cadena, es que no entró ningún
  fondo de inversión.
- El saldo de CWLT que mostraba la app era el de una red de prueba. Ahora muestra el real.

## 3.27 — 2026-09-07

- **Novedades**: la app ahora cuenta qué cambió en cada versión. Está en el modal de la
  marca y en Configuración, y se abre sola una vez cuando estrenás una versión nueva.
- Al buscar actualizaciones, además del número se puede ver qué trae la versión nueva.

## 3.26 — 2026-09-04

- Se puede gastar USDC desde direcciones privadas que no tienen gas: la transacción la
  transmite el relayer.

## 3.25 — 2026-09-04

- En el chat: copiar y reenviar mensajes, editar los emojis de las reacciones, y la cita
  de las respuestas se ve mejor.

## 3.24 — 2026-09-03

- Se puede pagar desde las direcciones privadas eligiendo qué moneda usar.
- El relayer transmite autorizaciones firmadas sin funcionar como surtidor: resuelve todo
  en una sola transacción atómica, tiene límite de tasa, y avisa si tiene gas **antes** de
  que alguien firme.

## 3.23 — 2026-09-03

- Escáner de anuncios stealth y saldo de la StealthWallet.

## 3.22 — 2026-09-02

- Los pagos stealth se envían siguiendo el spec, y el aviso viaja por el chat.

## 3.21 — 2026-09-02

- Stealth quedó alineado con el spec público, y se ocultó lo que todavía no puede cumplir.

## 3.20 — 2026-09-01

- El QR de "Recibir" salía en blanco, y stealth pedía "conectá tu wallet" con la wallet ya
  conectada.
- Los App Links de Android habían quedado con la huella vieja después de la mudanza.

## 3.19 — 2026-09-01

- El panel de modo frío hablaba sólo español; ahora sigue tu idioma.
- El aviso de la mudanza en el puente también se traduce.

## 3.18 — 2026-09-01

- El modo frío se mudó a Configuración, y las claves tienen su propia sección.

## 3.17 — 2026-09-01

- La pantalla de la billetera entra entera, sin tapar el saldo.

## 3.16 — 2026-09-01

- La etiqueta del apodo va sin posesivo: el alias lo elige el otro, no vos.

## 3.15 — 2026-09-01

- "Tu alias" se leía como si el alias fuera propio.

## 3.14 — 2026-09-01

- El selector de red entra sin scroll, y tu tarjeta se ve antes de editarla.

## 3.13 — 2026-09-01

- Elegir red pasó a ser una pantalla propia, y respeta el tema claro/oscuro.

## 3.12 — 2026-09-01

- Cambiar de tema ya no tira un cartel.

## 3.11 — 2026-09-01

- En tema claro había botones cortados y letra negra sobre fondo índigo.

## 3.10 — 2026-09-01

- Estrenar un contacto deja un solo renglón en el chat, y en tu idioma.

## 3.09 — 2026-09-01

- El aviso de "te escanearon el QR" no le salía justo a quien estrenaba la app.

## 3.08 — 2026-08-31

- A quien llega por un link de invitación ya no se lo recibe con advertencias.

## 3.07 — 2026-08-29

- En la lista de chats se marca el nombre que no confirmaste vos: el apodo lo elige el
  otro y se puede suplantar.

## 3.06 — 2026-08-29

- "Buy Token" no llevaba a ningún lado. No hay token: apoyar el proyecto es comprar el
  libro.

## 3.05 — 2026-08-29

- El buscador de actualizaciones decía "al día v3.1", una versión que no existe.
- Se puede copiar la dirección de un toque.

## 3.04 — 2026-08-28

- Después de tocar "descargar el APK", la app explica qué va a pasar.

## 3.03 — 2026-08-28

- El botón del APK se veía en escalera.

## 3.02 — 2026-08-28

- Instalar el APK también se puede desde Configuración, no sólo desde el banner.

## 3.01 — 2026-08-28

- En Android, la web ofrece el APK en lugar de la PWA: con el navegador cerrado la PWA no
  recibe avisos.

## 3.00 — 2026-08-27

- **Red XMTP de producción.** Los chats dejaron de vivir en la red de desarrollo.
- **Firma propia de EnergíaSonora.** La app dejó de estar firmada con una llave de debug.
  Android no deja cambiar la firma de una app instalada: hubo que desinstalar y reinstalar.
- El respaldo de chats subió sólo lo nuevo, no el historial entero.
- Los videos de la landing se sirven desde el nodo IPFS soberano.
