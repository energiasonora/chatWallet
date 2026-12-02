# CW Ingreso v1 — entrar con un código desde el Modo frío

Estado: v1 en producción (2/12/2026), con la firma directa del §11. Primera app: Soberano Mail (`mail.energiasonora.org`).
Referencia: [`cw-ingreso.mjs`](cw-ingreso.mjs) · vectores: [`vectores-ingreso.json`](vectores-ingreso.json)
(`node cw-connect/test/verificar-ingreso.mjs`).

Las palabras DEBE, NO DEBE y PUEDE tienen el sentido normativo de siempre.

## 1. Intención

Entrar a una app (Soberano Mail, RHM, el panel…) con la identidad de ChatWallet **sin que el
teléfono tenga red**. La computadora sí tiene red y muestra un QR; ChatWallet en Modo frío lo
escanea y muestra un código de 8 caracteres; la persona lo tipea en la computadora. Funciona
como un TOTP, pero la llave sale de la clave de la billetera y el código va atado al desafío de
esa sesión, no al reloj (el teléfono en modo avión puede tener la hora corrida).

Un código no puede llevar una firma (una firma EVM tiene 130 caracteres). Por eso hay **dos pasos**:

1. **Vínculo**, una sola vez y con red: la billetera firma un texto fijo y de esa firma sale una
   llave compartida con la app.
2. **Ingreso**, las veces que haga falta y sin red: código = HMAC(llave, desafío).

## 2. Roles

- **App**: la página que se abre en la computadora (con red) y su servidor.
- **Billetera**: ChatWallet. Para el vínculo necesita red (va por CW Connect); para el ingreso, no.

## 3. El texto del vínculo

```
ChatWallet · ingreso sin red (CWI1)
Sitio: mail.energiasonora.org
Cuenta: 0x70997970c51812dc3a010c7d01b50e0d17dc79c8
Sal: 7QK3M9XA2BZD0F4H
Firmá esto sólo en mail.energiasonora.org: le da a ese sitio la llave de tus códigos de ingreso.
```

- Cinco líneas separadas por `\n`, sin `\n` final, exactamente en ese orden y con esos rótulos.
- `Sitio`: el host de la app, en minúsculas, sin puerto (mismas reglas que `app` en SPEC §3).
- `Cuenta`: la dirección EVM de la persona, en minúsculas.
- `Sal`: entre 16 y 64 caracteres Crockford base32 (`0-9 A-H J K M N P-T V-Z`), elegidos al azar
  **por el servidor**, distintos en cada vínculo y que el servidor NO DEBE publicar (§8.2).

La app pide la firma por CW Connect con el parámetro `login` (SPEC §3.2), con `app` igual a `Sitio`.

## 4. La llave

`llave = SHA-256(firma)`, donde `firma` son los 65 bytes de la firma EIP-191 (`personal_sign`)
del texto del §3. ECDSA con nonce determinista (RFC 6979, lo que hacen ethers v6, viem y noble)
da siempre la misma firma para el mismo texto y la misma clave: la billetera **no guarda la
llave**, la vuelve a calcular firmando el mismo texto cuando la necesita.

La app:
1. verifica la firma contra `Cuenta` (y que `Cuenta` sea la de la sesión abierta),
2. verifica que `Sitio` sea el suyo y que `Sal` sea una que ella emitió para esa sesión y no usó,
3. guarda `llave` asociada a la cuenta. Un vínculo nuevo de la misma cuenta reemplaza al anterior.

## 5. El QR del ingreso

```
CWI1|mail.energiasonora.org|4Y8N2KQZ7MBT1XWC
```

`CWI1|<sitio>|<desafío>`. El desafío: 16 a 64 caracteres Crockford base32 al azar, de un solo uso,
emitido por el servidor y con vencimiento (se recomiendan 5 minutos). La app PUEDE mostrar el
mismo texto debajo del QR.

## 6. El código

```
mac    = HMAC-SHA256(llave, "CWI1|" + sitio + "|" + desafío)
código = los primeros 40 bits de mac, de a 5 bits, en Crockford base32 → 8 caracteres
```

Se muestra en dos grupos (`K7M2 9QXA`). Al recibirlo, la app pasa a mayúsculas, saca espacios y
guiones, y lee `O` como `0` e `I`/`L` como `1` (`normalizarCodigo`).

## 7. La app al recibir un código

1. El desafío existe, no venció y no se usó.
2. Como mucho **5 intentos por desafío**; al quinto fallo el desafío muere.
3. Calcula el código con la llave de cada cuenta vinculada a ese sitio y lo compara en tiempo
   constante. Exactamente una coincidencia = sesión para esa cuenta; ninguna o más de una = error.
   (40 bits: con 1000 cuentas, la chance de que un código al azar caiga en alguna es 1 en 10⁹.)
4. Marca el desafío como usado tanto si entra como si no.

## 8. La billetera

### 8.1 Al vincular

- Reconoce el texto por su forma exacta (`leerTextoVinculo`). DEBE mostrar una pantalla propia,
  distinta de un login común: «Vincular ingreso sin red con **sitio**» y que eso le da al sitio
  la llave de los códigos, con el aviso de dominio de SPEC §7.6.
- DEBE rechazar el vínculo si `Sitio` no es igual al `app` declarado o si `Cuenta` no es la suya.
- Al aprobar, guarda `{sitio, sal, cuenta}` (la sal no es secreta para ella: sin la clave no sirve).
- Por la vía común (`personal_sign`) NO DEBE firmar nada que parezca un vínculo
  (`pareceVinculo`): esa firma es una llave, no una firma de un solo uso.

### 8.2 Al escanear `CWI1`

- Busca el vínculo guardado para ese sitio y esa cuenta. Si no lo hay, lo dice («este sitio no
  está vinculado en este teléfono: vinculalo una vez con red») y no muestra nada más.
- Si lo hay, firma el texto del §3 con `{sitio, cuenta, sal}` guardados, saca la llave y muestra el
  código, el sitio en grande y «tipealo sólo en **sitio**».
- No necesita red. Es lo que la hace útil en Modo frío.

## 9. Seguridad

- **Lo que protege la sal.** La firma del vínculo ES la llave. Si la sal fuera pública, una app
  cualquiera conectada por CW Connect podría pedir esa misma firma diciendo ser el sitio (el
  `app` es declarado, SPEC §3.1) y quedarse con la llave para siempre. Con una sal que sólo
  conocen el servidor y el teléfono, una firma robada con otra sal no le sirve a nadie: el servidor
  nunca la registró. Por lo mismo la billetera no firma vínculos por la vía común (§8.1).
- **Phishing en vivo.** Igual que con cualquier TOTP: una página falsa puede mostrar el QR del sitio
  verdadero y pedir el código. Sirve para una sesión, no para quedarse con la llave. Por eso la
  billetera muestra el sitio en grande junto al código.
- **Si roban la base del servidor** se llevan llaves que sólo sirven para entrar a ese mismo
  servidor. No permiten firmar nada ni mover fondos.
- **Revocar**: la app borra la llave. Volver a vincular (otra sal) da otra llave.
- La billetera nunca exporta la clave ni la llave: lo único que sale del teléfono es el código.

## 10. Compatibilidad

Una billetera que no conoce CWI1 trata el vínculo como un `login` común (SPEC §3.2) y lo firma
igual, pero sin la pantalla propia y sin guardar el vínculo: ese teléfono no va a poder dar
códigos. La billetera que sí lo conoce lo anuncia en el `connect` con `"ingreso": 1` (SPEC §5.1).
La app DEBE descartar el vínculo (no guardar la llave) si el `connect` no trae `ingreso >= 1`, y
pedirle a la persona que actualice ChatWallet. La sal queda gastada y la firma no sirve para nada.

## 11. Firma directa, sin vínculo (QR de vuelta)

Si la computadora tiene cámara, no hace falta el vínculo: la firma vuelve por un QR.

1. La app muestra el mismo QR del §5 (`CWI1|sitio|desafío`).
2. La billetera, sin red, muestra el sitio y PIDE confirmación («Entrar a **sitio**»). Si la persona
   acepta, firma con EIP-191 este texto (4 líneas, sin `\n` final):

   ```
   ChatWallet · entrar sin red (CWI1)
   Sitio: mail.energiasonora.org
   Desafío: 4Y8N2KQZ7MBT1XWC
   Firmá esto sólo para entrar a mail.energiasonora.org.
   ```

3. La billetera muestra `CWI1F|<cuenta en minúsculas>|<firma: 130 hex sin 0x>` (179 caracteres).
4. La app lo lee con la cámara y manda `{desafío, cuenta, firma}` al servidor, que verifica:
   desafío vigente y sin usar (cuenta como intento, §7), firma de `cuenta` sobre ese texto con
   **su** sitio, y que la cuenta exista. Marca el desafío como usado.

Es una firma de un solo uso atada al desafío y al sitio: robarla no sirve para entrar otra vez. El
riesgo de phishing en vivo es el mismo del §9, por eso la billetera pide confirmar mostrando el sitio.
La billetera PUEDE ofrecer las dos salidas juntas: el código (si hay vínculo) y el QR de la firma.
