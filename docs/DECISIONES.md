# Registro de decisiones

| Fecha | Decisión | Por qué |
|---|---|---|
| 2026-10-27 | Construir software propio en lugar de asociarse con Orbe 360 | Control total del código, la marca, los clientes y los ingresos |
| 2026-10-27 | Nombre del producto: Mozari | Corto, fácil de decir en español e inglés, sin coincidencias de software encontradas |
| 2026-10-27 | Plataforma web (no app de escritorio) | Funciona en cualquier sistema, sin comisiones de tiendas, arreglos llegan a todos al instante |
| 2026-10-27 | Marzipano como motor del visor | Gratuito, uso comercial permitido, soporta multirresolución |
| 2026-10-27 | Cloudflare R2 para almacenamiento | No cobra por tráfico; un tour viral no genera facturas sorpresa |
| 2026-10-27 | Cada tour publicado guarda su versión | Evitar que actualizaciones rompan tours existentes (problema común en 3DVista) |
| 2026-10-27 | Tiler propio en Python (OpenCV) que convierte la esfera en cubo multirresolución | Control total del proceso; es la pieza que después correrá en el servidor al subir una esfera |
| 2026-10-27 | Cara del cubo de 2^n o 3·2^n px, cada nivel el doble del anterior | Regla de Marzipano; una esfera de 149 MP queda en cara de 6144 px sin perder detalle |
| 2026-10-27 | Tiles de 512 px en producción | Carga rápida: solo baja lo que se ve. La demo usa tiles grandes solo para caber en el artifact |
| 2026-10-27 | Identidad aplicada desde la Guía visual de marca: verde lima #D5FF40, negro #0B0B0B, Poppins | Interfaz con la marca desde la base; todo sale de `marca/tokens.css` |
| 2026-10-27 | Isotipo vectorizado a SVG (`marca/vectores/`) | Los PNG oficiales venían recortados y descentrados; el SVG escala sin perder calidad |
| 2026-10-27 | Tipografía única: Poppins (se descarta Gilroy) | Gratuita, ya incluida vía Google Fonts y sin problemas de licencia |
| 2026-10-27 | Hotspot por defecto: círculo lima con animación de respiración hecha en CSS; acepta un APNG propio en el campo `icono` | Funciona sin archivos extra y pesa 0 KB; cuando lleguen los APNG solo se cambia el icono |
| 2026-10-27 | Hotspots guardados en `proyecto.json` como yaw/pitch en radianes + escena destino | Formato simple que después pasa tal cual a la base de datos |
| 2026-10-27 | Editor: tocar la esfera pone un hotspot; arrastrar sigue moviendo la vista | Mismo gesto en compu y celular, sin modos confusos |
| 2026-10-27 | Hotspots, polígonos y textos como capas por escena con orden tipo Photoshop | Todo convive en una ventana y se ordena igual |
| 2026-10-27 | Proyección propia esfera → pantalla, verificada contra Marzipano | Los polígonos quedan exactos desde cualquier ángulo |
| 2026-10-27 | El software se organiza en ventanas: Proyecto, Panoramas (Lista, Mapa, Editor), luego Skin y Publicar. El tour solo se abre completo con "Vista previa" | Separar el editor de lo que ve el cliente, como 3DVista/Kuula |
| 2026-10-27 | Ventana Proyecto: nombre, thumbnail, escena inicial, Little Planet al iniciar, música de fondo (volumen, repetir) | Lo que define el arranque y la identidad del tour |
| 2026-10-27 | Little Planet generado al cortar la esfera (`herramientas/planeta.py`, estereográfica desde el cenit) | Marzipano no lo trae; una imagen ligera por escena alcanza para la intro y para las miniaturas del mapa |
| 2026-10-27 | Mapa de nodos tipo Obsidian en Panoramas con revisión de ruta: inicio, escenas fuera de la ruta, sin salida, sueltas y más de 4 hotspots | Amar enseña a diseñar rutas; el mapa da conciencia de qué está conectado con qué |
| 2026-10-28 | Navegación en dos niveles como 3DVista: ventanas arriba (Mis Tours, Proyecto, Panoramas, Media, Skin, Publicar) y subpestañas debajo | El orden de 3DVista funciona una vez aprendido; aquí con nombres más claros y menos pestañas (Fotos, Videos, Planos y Audios juntos en Media) |
| 2026-10-28 | Se quita el efecto Little Planet al iniciar el tour | Se veía raro; el tour abre directo en el panorama inicial. Las imágenes Little Planet se siguen usando en el mapa de nodos |
| 2026-10-28 | Piloto automático por panorama: punto 1 = donde inicia la esfera; luego puntos con tiempo de viaje y pausa; al terminar repite, pasa a otro panorama o se queda quieto; si el usuario toma el control, retoma después de N segundos | Guía la mirada del cliente y permite tours que avanzan solos |
| 2026-10-28 | Skin configurable por tour: logo (Mozari o del cliente) y su posición, nombre, color de acento, color y opacidad de paneles, esquinas, menú de panoramas (miniaturas o pastillas, abajo o a la izquierda) y botones (pantalla completa, música, zoom, aviso de piloto) | Cada tour se adapta al manual de identidad del cliente sin tocar código |
| 2026-10-28 | Un solo skin con dos acomodos: 16:9 y 9:16. La vista previa elige el acomodo según la pantalla (vertical = 9:16, menú abajo para el pulgar) | Menos trabajo para el operador y consistencia entre compu y celular |
| 2026-10-28 | Skin con 4 plantillas base diseñadas (Cine, Desarrollo, Dock, Brújula) que luego se personalizan: logo, colores, opacidad, esquinas, botón de contacto y elementos | El primer skin era demasiado básico y genérico; cada plantilla tiene su propia estructura y uso (premium, venta, app, terrenos) |
| 2026-10-28 | Al fijar el inicio del piloto automático se toma una foto de esa vista y se usa como miniatura del panorama en Lista y en los menús del skin | La miniatura siempre muestra lo que el operador eligió ver primero |
| 2026-10-28 | Plantilla Desarrollo: menú de panoramas solo con texto grande y número, sin miniaturas | Se lee como menú de sitio de desarrollo, más limpio |
| 2026-10-28 | Pantalla de arranque con logo Mozari y crédito "Created by R360 Team"; el crédito también aparece al pie de Mis Tours y en la vista móvil | Firma de autoría de R360 Team en el software |
| 2026-10-28 | Crédito R360 Team rehecho en SVG (`marca/vectores/created-by-r360-team.svg`) con "Created" bien escrito | Los PNG originales dicen "Creted"; el SVG escala sin perder calidad y toma el color de la interfaz |
| 2026-10-28 | Skins del tour con colores neutros por defecto (acento blanco, panel negro translúcido, sin logo); el lima queda solo para el software | Los tours son para cualquier cliente y público; la marca Mozari no debe teñir sus interfaces |
| 2026-10-28 | Los hotspots toman el color de acento del skin | Todo el tour se ve de una sola pieza con la marca del cliente |
| 2026-10-28 | Lotificación por "Terreno": puntos de referencia del suelo marcados en dos esferas (mínimo 4) y una homografía del plano del suelo lleva cada lote a las demás esferas | El suelo visto desde un dron es un plano; con 4+ puntos la conversión es exacta. Se dibuja una vez y queda en todas |
| 2026-10-28 | Capas con "Aplicar a todas las esferas": polígonos y textos vinculados se actualizan en todas al editarlos en cualquiera; borrar uno los borra en todas | Un lote es el mismo en todas las vistas |
| 2026-10-28 | Precisión visible por punto y descarte automático del punto que no coincide (con 6 o más puntos) | Un clic mal puesto no debe torcer todos los lotes |
| 2026-10-28 | Detección automática de puntos con `herramientas/terreno.py` (vista cenital + SIFT + homografía robusta); la demo Central/Frontal se calibró así y coincide con el navegador a 0.001° | Base para el botón "Detectar puntos" cuando exista el servidor |
| 2026-10-28 | Textos y hotspots "Fijos en la esfera (3D)" por defecto: perspectiva real, crecen al acercarse, se pueden inclinar, girar, rotar en diagonal y estirar; asas sobre la esfera para rotar, escalar y estirar | Se ven como parte del lugar, no flotando frente a la cámara; un hotspot inclinado queda acostado en el piso |
| 2026-10-28 | Toda capa (polígono, texto, hotspot) puede tener acción al clic: ir a panorama, abrir enlace, página en ventana o imagen en ventana | Un lote puede abrir su ficha o render; las ventanas del tour usan colores neutros |
| 2026-10-28 | Al dibujar o ajustar puntos: mira visible y lupa ×3 con detalle real de la esfera | Precisión en esquinas de lotes |
| 2026-10-28 | Deshacer y rehacer con Cmd/Ctrl + Z y Cmd/Ctrl + Shift + Z; cada gesto es un paso | Nadie trabaja sin deshacer |
| 2026-10-28 | Piloto: bloque "Vista de inicio" con encuadre de celular 9:16 y selector del panorama donde empieza el tour | Elegir el inicio pensando en cómo se verá en el teléfono |
| 2026-10-28 | En Capas y Piloto, tira vertical de panoramas a la izquierda: clic para ir, arrastrar a la esfera para conectar | Navegar sin salir del editor; conectar es un gesto, no un formulario |
| 2026-10-28 | Conexión por arrastre crea hotspot de ida donde se suelta y de regreso atrás (yaw + 180°; exacto en esferas del mismo terreno), enlazados como par | Ida y vuelta en un solo paso, como se enseña en las rutas |
| 2026-10-28 | "Al llegar: ver de frente": la vista de llegada se calcula del hotspot de regreso (su yaw + 180°) y conserva la inclinación y zoom de inicio de la esfera; también lo usa el piloto al pasar al siguiente panorama | Se siente que caminas hacia adelante; si se acomoda el regreso, el frente se corrige solo |
| 2026-10-28 | Doble clic en un hotspot dentro del editor entra al panorama destino con su vista de llegada | Probar la ruta sin abrir la vista previa |
| 2026-10-28 | Textos aplicados a varias esferas quedan siempre de frente por defecto | Su giro en 3D cambia con cada punto de vista |
| 2026-10-28 | Nuevo tipo de capa "Lote" (polígono lotificado): número, manzana, superficie, precio, medidas por lado con frente marcado y estado | Así se lotifica en la práctica; deja de llamarse "polígono" |
| 2026-10-28 | Estados Disponible / Apartado / Vendido con colores editables por proyecto; el lote toma el color de su estado | El cliente ve de un vistazo qué está libre |
| 2026-10-28 | El estado, la superficie y el precio son del lote, no de la esfera: se sincronizan por número y manzana (o por vínculo de terreno) en todas las esferas y fichas | Se cambia una vez y queda bien en todo el tour |
| 2026-10-28 | Rótulos sobre la esfera: número y manzana al centro, superficie abajo y medida de cada lado sobre su borde; se ajustan al tamaño del lote y se ocultan si no caben | Legibles de cerca y de lejos sin tapar la imagen |
| 2026-10-28 | Botón Lote con numeración automática (cada lote sigue al anterior en su manzana) | Lotificar rápido, lote tras lote |
| 2026-10-28 | Panoramas → Lotes: tabla con todos los lotes, conteo por estado, % vendido, edición de superficie, precio y estado | Actualizar disponibilidad cada semana sin buscar esfera por esfera |
| 2026-10-28 | Acción "Ficha del lote" (por defecto en lotes): ventana con estado, superficie, frente, lados, precio y botón de contacto del skin; sin precio ni botón si está vendido | Lo que el comprador necesita para decidir |
| 2026-10-28 | Rótulo del lote "Planchado en el lote" por defecto: número, manzana, superficie y medidas se pintan sobre el suelo con la perspectiva real (homografía del piso → matrix3d); opción "Siempre de frente" | El texto no sigue a la cámara: se ve impreso en el terreno |
| 2026-10-28 | Orientación fija por esfera y por lote: legible y nunca en espejo; cerca del dron sigue el frente de la vista de inicio, lejos apunta hacia afuera | Todos los rótulos de una vista se leen igual |
| 2026-10-28 | Control de tamaño y giro del rótulo, rollover opcional por lote y colores de estado editables desde el panel del lote | Control total del diseño de la lotificación |
| 2026-10-28 | Medidas dentro del lote, abajo de su borde, separadas del trazo | Se leen sin que el borde las tape |
| 2026-10-28 | Ventanas del tour (ficha, imagen, página) centradas y medidas contra su contenedor (container queries), no contra la ventana del navegador | Se ven bien en 16:9, 9:16 y dentro del marco del editor de skin |
| 2026-10-28 | Borrar panoramas desde Lista con confirmación en la tarjeta; se quitan sus capas, los hotspots que llevan a él y referencias (piloto, terreno, inicio); se puede deshacer; no reaparece aunque venga en el archivo del proyecto | Limpiar el tour sin romper conexiones |
| 2026-10-28 | Rótulos y medidas de lotes en una capa propia encima de todos los rellenos (y debajo de textos y hotspots) | El relleno de un lote vecino ya no tapa las medidas |
| 2026-10-28 | Modo presentación en Proyecto → Presentación: si nadie toca el tour durante el tiempo elegido (10 s a 5 min, 1 min por defecto), pasa solo a la siguiente esfera; al final vuelve a la primera o se queda | Pantallas en salas de venta y ferias |
| 2026-10-28 | Cada esfera decide: "Pasa a la siguiente", "Se queda aquí" o "Se salta"; el orden se cambia con flechas y es el mismo orden de Panoramas | Detener la presentación en la esfera clave sin apagarla |
| 2026-10-28 | La presentación espera a que termine el piloto automático de la esfera y llega "de frente" si hay hotspot entre las dos; no corre en el editor de skin | Que no corte recorridos ni brinque raro |
| 2026-10-28 | Medidas de lote en blanco y seminegrita con sombra fina; se corrigió un choque de nombres de estilo que las pintaba grises (parecían debajo del relleno) | Se leen sobre cualquier color y opacidad de relleno |
| 2026-10-28 | Nube en Cloudflare con dos Workers sobre un mismo R2: `mozari-estudio` (privado, detrás de Cloudflare Access) y `mozari-tours` (público, solo lectura) | Separar lo que se edita de lo que ve el público; el público no puede escribir nada |
| 2026-10-28 | El estudio exige token válido de Cloudflare Access (firma, AUD, vencimiento, emisor); sin configuración no deja entrar a nadie | Seguro por defecto |
| 2026-10-28 | "Publicar" copia el borrador a `publicado/<id>/proyecto.json`; el público nunca ve el borrador | Editar sin romper el tour que ya está en manos del cliente |
| 2026-10-28 | Despliegue automático conectando el repo de GitHub a Cloudflare (Workers Builds); cada Push origin publica | Sin comandos ni pasos manuales |
| 2026-10-28 | En línea en Cloudflare: estudio en mozari-estudio.amarpreciado93.workers.dev (protegido con Access, solo miembros de la cuenta) y tours en mozari-tours.amarpreciado93.workers.dev; ambos se publican solos con cada Push | Mozari ya vive en la nube de R360 |
| 2026-10-28 | Estudio en línea: Mis Tours lista, crea, abre y borra los tours guardados en R2; cada cambio se guarda solo en la nube (aviso "Guardado en la nube" / "Sin conexión, reintentando…") | Trabajar desde cualquier compu sin perder nada |
| 2026-10-28 | Subir esfera desde el navegador: la propia compu corta la foto en piezas multirresolución con la tarjeta de video (WebGL) y las sube de 6 en 6; una de 150 MP tarda ~1.5 min | Sin servidores que procesar ni costos extra |
| 2026-10-28 | Publicar desde el estudio: guarda lo pendiente, congela el tour y da el link para copiar | Un clic para entregar al cliente |
| 2026-10-28 | El tour público usa el mismo programa del estudio en modo "tour" (solo el visor, sin herramientas) | Un solo programa que mantener: lo que se ve en la vista previa es lo que ve el cliente |
| 2026-10-28 | herramientas/construir.py arma estudio/index.html desde el visor | Una sola fuente del programa |
| 2026-10-28 | Las capas (lotes, textos, hotspots) se pintan en el mismo cuadro que la esfera, justo después de que Marzipano dibuja | Antes iban un cuadro atrás y se veían despegadas al girar |
| 2026-10-28 | Rótulo del lote al alejarse: "Lote 3 · Mz B" → "3 · B" → "3", el primero que quepa; las versiones cortas siempre a letra legible | El número del lote nunca se borra y no se enciman |
| 2026-10-28 | El giro del rótulo se aplica después de la orientación automática: gira parejo en sentido del reloj y el programa ya no lo voltea solo | Antes brincaba 180° a medio giro |
| 2026-10-29 | En Capas, la tira de panoramas se reordena arrastrando arriba o abajo; es el orden de Panoramas y de la presentación | Ordenar el recorrido sin salir de Capas |
| 2026-10-29 | Tres estilos nuevos de hotspot con respiración propia: Regresar (flecha que empuja hacia atrás), Puerta (halo que respira) e Información (latido doble) | Distinguir a dónde lleva cada hotspot de un vistazo |
| 2026-10-29 | Panoramas → Masterplan: plano de los lotes visto desde arriba, armado solo con el suelo del terreno; conteo por estado, % vendido, m² vendidos, cambio de estado al tocar y descarga en PNG | Ver y compartir el avance de la venta sin trabajo extra |
| 2026-10-29 | Terreno con lupa ×3 y mira; desde el 5º punto marca "Aquí debería ir" en la otra esfera y gira hacia allá; avisa si un punto cae lejos de lo esperado o muy cerca del horizonte | Puntos más precisos y errores detectados al momento |
| 2026-10-29 | Guía "Cómo lograr un trazo preciso" y límites del terreno (supone suelo plano y horizonte derecho) | Saber cuándo confiar en el trazo |
| 2026-10-29 | En la nube, música, portada, miniaturas, imágenes de acciones y logo se suben como archivos del tour (archivos/…) en vez de ir incrustados en el proyecto | Suenan y se ven en el link publicado; el proyecto pesa KB, no MB |
| 2026-10-29 | Etapa 2 · Cuentas: se entra con Google (proyecto Mozari en Google Cloud); sesión firmada en cookie de 30 días; cada tour pertenece a una cuenta (cuentas/<uid>/tours/<id>) y nadie toca tours ajenos | Vender Mozari como Kuula: cada alumno o cliente con su espacio |
| 2026-10-29 | La página principal es el escaparate para quien no ha entrado y el estudio para quien sí; arriba a la derecha va tu foto y Salir | Una sola dirección para todo |
| 2026-10-29 | Cloudflare Access deja de usarse en el estudio; el dueño (ADMIN) se queda con los tours creados antes de las cuentas | Los usuarios nunca ven Cloudflare |
| 2026-10-29 | Escaparate completo: imagen real de un tour con lotes, cómo funciona en 3 pasos, 6 funciones, sección Masterplan, llamado final; páginas de Aviso de privacidad y Términos | Presentar Mozari como producto y cumplir lo que pide Google para abrir el acceso a todos |
| 2026-10-29 | Escaparate en claro (blanco, gris claro y negro; el verde lima queda solo para el software) con la esfera de Ballestrinque en vivo: paneo lento sobre los lotes, se mueve con el dedo o el mouse | Se siente más confiable y menos genérico; muestra el producto real desde el primer segundo |
| 2026-10-29 | El escaparate vende primero el armador de tours (para casas, hoteles, negocios y desarrollos); la lotificación pasa a una sección oscura de "herramienta exclusiva" | La lotificación es el diferenciador y el motivo del plan alto, no la puerta de entrada |
| 2026-10-29 | Hero con 3 esferas en loop (interior en render, aérea al atardecer y desarrollo con lotes): 15 s cada una, fundido, puntos para elegir y pausa si alguien la mueve | En segundos se ve que sirve para cualquier espacio |
| 2026-10-29 | Planes: Gratis ($0: 1 tour, 5 esferas, 2 GB, marca "Hecho con Mozari"), Pro ($399, lanzamiento $299: tours ilimitados, 20 GB) y Desarrollos ($999, lanzamiento $799: todo Pro + lotificación, 100 GB). Pago anual con 2 meses gratis | Arriba del precio de Kuula por dar más; el lanzamiento premia a los primeros sin verse barato |
| 2026-10-29 | Los límites los pone el servidor: tours, esferas por tour, espacio y lotificación al publicar; la marca de Mozari la agrega el servidor al publicar en plan Gratis | Nadie puede saltarse su plan cambiando la página |
| 2026-10-29 | Panel Cuentas (solo el dueño) en Mis Tours para cambiar el plan de cualquier cuenta | Dar acceso a los alumnos de la beta sin cobrar todavía |
| 2026-10-29 | Cobro con Mercado Pago Checkout Pro por periodo (1 mes o 1 año, no se renueva solo): tarjeta, OXXO o saldo, sin que el cliente necesite cuenta de Mercado Pago | Comisión menor que Stripe y nadie se atora en el pago |
| 2026-10-29 | El plan se activa solo cuando Mercado Pago confirma (aviso al servidor + revisión al regresar); el servidor consulta el pago directo a Mercado Pago y revisa monto y moneda; el mismo pago nunca suma dos veces | Nadie puede fingir un pago |
| 2026-10-29 | Un plan pagado vence; al vencer la cuenta vuelve a Gratis sin borrar sus tours. Pagar el mismo plan vigente suma el tiempo al final. Lo que el dueño asigna a mano no caduca | Claro para el cliente y sin sorpresas |
| 2026-10-29 | "Elegir Pro / Desarrollos" en el escaparate lleva a entrar con Google y abre directo el pago de ese plan | Menos pasos entre ver el precio y pagar |
| 2026-10-29 | Dominio propio mozari.app (Cloudflare): el estudio y el escaparate en mozari.app, los tours publicados en tours.mozari.app. Las direcciones viejas de workers.dev mandan a mozari.app y los links de tours viejos siguen abriendo | Verse profesional y poder abrir la entrada con Google a todos |
| 2026-10-29 | En Capas, la primera esfera de la tira es la de inicio (lleva la marca "Inicio"); arrastrar otra hasta arriba la vuelve la de inicio, y elegir la de inicio en Proyecto la sube al primer lugar | Un solo lugar y una sola regla para el orden y el inicio |
| 2026-10-29 | La tarjeta del tour en Mis Tours usa el thumbnail del proyecto (si no hay, la esfera de inicio) | Reconocer cada tour como lo verá el cliente |
| 2026-10-29 | Hotspot: interruptor "Mostrar nombre" para quitar la etiqueta; la etiqueta es más chica y discreta | La etiqueta tapaba la vista |
| 2026-10-29 | Capas → Ruta: línea abierta sobre la esfera (punteada, guiones o continua), color, grosor, opacidad, flecha al final y movimiento opcional | Marcar caminos y recorridos dentro del terreno o del lugar |
| 2026-10-29 | Mapa: fondo gris con retícula, las esferas conectadas se quedan dentro del recuadro y las sueltas en una fila "Sin conectar" abajo; flechas verdes y más grandes | Más orden y se ve de un vistazo qué ya está conectado |
| 2026-10-29 | Panoramas → Lista: las tarjetas se reordenan arrastrando y muestran su número de aparición; la primera es la de inicio | El mismo orden en Lista, Capas y la presentación |
| 2026-10-29 | Precarga: antes de abrir la Vista previa o el tour publicado se baja la esfera de inicio a buena resolución y una versión ligera de sus vecinas (con % de carga); al navegar, las esferas a las que llevan los hotspots se adelantan en segundo plano | Entrar a cada esfera se ve nítido al instante, sin el paso borroso |
| 2026-10-29 | Media → Fotos: biblioteca del tour (se suben varias a la vez, reducidas a 2400 px; renombrar, quitar y ver en cuántas capas se usan). Nueva acción "Galería de fotos" con flechas y contador, y "Imagen en ventana" puede tomar una foto de la biblioteca | Subir una vez y usar en cualquier capa |
| 2026-10-29 | Media → Videos: links de YouTube (incluye Shorts en vertical) y Vimeo, o MP4 propio de hasta 95 MB con portada automática; nueva acción "Video en ventana". El servidor entrega los archivos por partes (Range) para que el video se adelante y funcione en iPhone | Videos de dron, testimoniales o avance de obra dentro del tour; los largos van por link y no gastan espacio |
| 2026-10-29 | Capas → Manzana (parte 1): se dibuja el frente y el fondo; Mozari la divide en lotes del mismo ancho medido en el suelo, con cortes que bajan derecho al fondo (en las esquinas se abren en abanico). Cantidad con − / +, número de manzana y primer número; los lotes son lotes normales (estado, ficha, masterplan) y siguen a la manzana al moverla | Lotificar una manzana completa (incluso en L) en segundos dentro de la misma esfera |
| 2026-10-29 | Manzana doble: interruptor para lotes por los dos lados; una línea al centro (movible) parte cada corte, cada fila da a su calle y la numeración sigue en U (28→34 y 35→41 de regreso) | Manzanas con lotes por delante y por detrás, como en los planos reales |
| 2026-10-29 | Rótulos de lotes: la versión (completa o corta) se elige por la distancia del lote y el zoom, no por hacia dónde miras, así no cambia al girar; los lotes de una misma manzana leen todos hacia el mismo lado | Antes algunos salían volteados y cambiaban a "6 · 1" al panear |
| 2026-10-29 | Manzana (parte 2): al elegirla se ven sus divisiones; las puntas verdes deslizan cada división por el frente o el fondo, los "+" agregan nodos para doblar una división o la orilla y doble clic en un nodo lo quita. Los lotes vecinos comparten la línea, así que nunca quedan huecos ni encimados | Terrenos chuecos o con pendiente se ajustan a mano en segundos |
| 2026-10-29 | Reportar un error: botón (!) arriba y en el menú de la cuenta; el usuario escribe qué pasó y puede incluir lo que ve en la esfera o una imagen; viajan solos el tour, la sección, el navegador y los últimos errores técnicos. Llega al Panel de dueño → Reportes (Nuevo / Revisando / Resuelto, responder por correo); máximo 15 al día por cuenta | Que Mozari se sienta un aliado y enterarnos de los errores antes de que se vayan |
| 2026-10-29 | Correo de avisos con Email Routing de Cloudflare (mozari.app): cada reporte de error le llega al dueño a su Gmail desde reportes@mozari.app, con "Responder" directo al usuario | Enterarse al momento sin abrir el panel; sin costo |
| 2026-10-29 | Imagen para compartir (og.jpg 1200×630, estilo de la guía de marca: negro, degradado lima, isotipo y una vista real de un tour) y íconos propios (pestaña, iPhone, Android). Cada tour publicado comparte su propio nombre y su portada (o la vista de su esfera de inicio) | Que el link de Mozari y el de cada cliente se vean profesionales en WhatsApp y redes |
| 2026-10-29 | En el celular, la pantalla de Mozari muestra el plan de la cuenta con "Mejorar plan" (abre el pago de Mercado Pago), "Reportar un error" y "Salir"; la tarjeta del tour solo sale si hay un tour abierto | Se puede pagar y gestionar la cuenta desde el teléfono aunque el estudio sea de compu |
| 2026-10-29 | Plan Gratis: marca de agua "HECHO CON MOZARI · mozari.app · plan gratis" en todo el tour publicado y en su Vista previa, más la etiqueta "Hecho con Mozari · Crea el tuyo" (antes la etiqueta quedaba tapada) | El plan gratis es para probar, no para entregar a clientes: para eso hay que pagar |
| 2026-10-29 | Licencias de PAGO ÚNICO con hosting incluido: Pro $990 (10 GB) y Desarrollos $4,990 (50 GB); de Pro a Desarrollos se paga la diferencia ($4,000); +20 GB por $290, también de una vez. Las licencias no vencen. Reemplaza las mensualidades ($299 / $799) | La gente está cansada de suscripciones; pagar una vez se siente mejor aprovechado. Cuesta menos que Kuula o 3DVista en el tiempo y a cada cliente su hosting le cuesta ~$35 al año |
| 2026-10-30 | Paquete de espacio: +10 GB por $390 (antes +20 GB por $290) | Aunque el cliente lo llene, sus 10 años de hosting (~$334) quedan pagados con lo que deja la venta (~$377); a $290 por 20 GB se perdía dinero |
| 2026-10-30 | Nombre de las esferas editable: escribiendo sobre el nombre en Panoramas → Lista o con doble clic en la tira de Capas; los hotspots "Hotspot → nombre" se actualizan solos. Al fijar la vista de inicio en Piloto, la miniatura nueva se ve al momento en la tira y la lista | Ubicar cada esfera por su nombre y su vista real, no por el nombre del archivo |
| 2026-10-30 | Links cortos para compartir: mozari.app/planes (precios), mozari.app/pro y mozari.app/desarrollos (entra con Google y abre el pago) | Mandar por WhatsApp un link directo a conocer o comprar Mozari |
| 2026-10-30 | Selección múltiple en Capas: Shift + clic elige un rango en la lista, Cmd/Ctrl + clic suma o quita (también sobre la esfera). Lo que se cambia se aplica a todas las seleccionadas del mismo tipo (estado, precio, superficie, estilo; no número ni manzana); Eliminar las quita juntas; Esc limpia | Actualizar la venta de muchos lotes de un jalón |
| 2026-10-30 | Mapa (bloque 1 del mini plano vivo): cada esfera lleva su tipo — Aérea 140/100/45/30/15 m, Exterior de piso o Interior con medidas (ancho × largo) — elegido en el panel del Mapa; "Detectar" lo sugiere según hacia dónde mira la vista de inicio; el tipo se ve bajo cada esfera | Base para que el Mapa dibuje el terreno y las plantas mientras se conecta; todo vive en la pestaña Mapa |
| 2026-10-30 | Mapa (bloques 2 y 3 del mini plano vivo): las aéreas conectadas pintan un terreno con curvas de nivel y su círculo de alcance según la altura; al conectarlas los terrenos se funden y crecen con animación; los exteriores de piso quedan dentro del terreno. Los interiores conectados forman una planta: cuartos a escala con sus medidas, puertas entre los que se conectan, y cada esfera dentro de su cuarto | Que se vea el recorrido como un mini masterplan o un plano de piso mientras se conecta, y que las rutas se usen |
| 2026-10-30 | Apariencia del estudio con graduador de oscuro a claro (menú de la foto de perfil): todo el estudio cambia de tono gradualmente y se guarda en ese navegador; el texto sobre lima siempre queda oscuro; el tour de los clientes no cambia | Cada quien trabaja con el nivel de luz que prefiera |
| 2026-10-30 | Apariencia: el texto ya no se mezcla con el fondo; en cada nivel se elige el tono (claro u oscuro) que más contraste da y el texto tenue se deriva de ahí. Etiqueta PUBLICADO legible en cualquier nivel | En los grises medios el texto casi no se leía |
| 2026-10-30 | Mapa: distancia entre esferas (clic en "+ distancia" sobre cada conexión, en metros); el mapa acomoda las esferas a esa escala. El masterplan de la esfera donde están los lotes aparece sobre su terreno, con cada lote en el color de su estado | Más realismo: el mini plano vivo muestra distancias reales y el avance de venta |
| 2026-10-30 | Capas → Punto de interés: callout elegante clavado en un lugar de la esfera (gasolinera, escuela…): punto (anillo, lleno o doble, con latido), línea guía con quiebre (lado, altura, inclinación, tramo recto, continua/guiones/punteada, grosor, color) y etiqueta con dato grande + nombre + detalle; contraste con sombra, caja oscura, caja clara o sin fondo; se traza con animación al aparecer en el tour | Mostrar la cercanía de servicios para vender ubicación |
| 2026-10-30 | Pagos con dos métodos y el cliente elige: Mercado Pago en pesos (México: $990 / $4,990 / $390) o PayPal en dólares (resto del mundo: $59 / $299 / $25, con la comisión de PayPal y el cambio ya sumados para no perder). Se sugiere según el país del cliente (Cloudflare). PayPal: orden con monto en USD → el cliente aprueba → el servidor la captura y verifica monto, moneda y referencia antes de activar | Vender en toda Latinoamérica sin perder dinero |
| 2026-10-29 | Mapa: el terreno sigue la ruta (curvas a lo largo de cada conexión), sin círculos de alcance; rótulo del masterplan arriba de los lotes |
| 2026-10-29 | Lotes: rótulos de una manzana leen todos hacia el mismo lado; tipografía, peso, color y sombra del rótulo; estilo de todos los lotes desde la manzana. Polígono invisible hasta pasar el mouse. Panel de dueño: cuánto pagó cada cuenta y por dónde |
| 2026-10-29 | Mapa: vuelve el terreno topográfico (un cerro por aérea según su altura, círculos de alcance) con puentes más suaves entre esferas; se quita el terreno que seguía la ruta | Con dos esferas el camino se veía como una cápsula, no como topografía |
| 2026-10-30 | Sitio: precios en dólares (Pro $59, Desarrollos $299, +10 GB $25); en México se sigue pudiendo pagar en pesos |
| 2026-10-30 | Sitio: ejemplos de lotificación con capturas reales del estudio (manzana, lotes por estado, mapa con masterplan), en marco con profundidad y etiqueta flotante |
| 2026-10-30 | Plan Gratis: sin marca de agua sobre todo el tour; ahora etiqueta discreta "Hecho con Mozari · Crea el tuyo" y presentación de 2 s al abrir. Lo que se paga es quitarla y los límites | Los alumnos deben poder usarlo y enseñarlo a un cliente sin que estorbe |
| 2026-10-30 | Primera entrada: el Plan Gratis lleva a crear el primer tour (licencias como botón secundario); en el cel, tarjeta "Mozari se usa en computadora" con botón para mandarse el link |
| 2026-10-30 | Panel de dueño: links de un solo uso (regalo al 100% o descuento) con vigencia y nota; el alumno entra con su link y activa o paga con descuento. Cortesía al asignar plan a mano. Pausar cuenta: no entra al estudio y sus tours dejan de verse, sin borrar nada |
| 2026-10-30 | Tour en celular: hasta 2048 px por cara, caché de piezas de vistas anteriores 8 (antes 512 piezas de 1024 px = el navegador cerraba la página), sin precarga en alta; piezas que fallan se reintentan en 1.5 s. Servidor de tours: piezas en caché de Cloudflare y reintento si R2 falla (salía un 503 y la foto se veía cortada) |
| 2026-10-30 | Etiqueta BETA junto al logo en el estudio (abre Reportar un error), en el celular y en el sitio; no va en los tours publicados |
| 2026-10-30 | Tour en celular: los rótulos de lotes van en SVG (los planchados usan una capa 3D por texto y con muchos lotes cerca de la cámara el celular se quedaba sin memoria: "No se puede abrir esta página"). En compu, un rótulo planchado que se estira más de 3 pantallas se oculta |
| 2026-10-30 | Celular: pellizcar y doble toque hacen zoom en la esfera, no en la página (viewport sin zoom, touch-action none en el visor, gestos de iOS bloqueados). Proyecto: descripción del tour; el link compartido muestra nombre, descripción y thumbnail (al volver a Publicar) |
| 2026-10-30 | Cambio de esfera: la nueva se muestra hasta que se ve nítida (queda la imagen anterior con indicador si tarda y luego se funde; máx. 10 s). La pantalla de carga del tour se quita cuando la primera esfera ya está nítida. Aplica al tour, la vista previa y el editor |
| 2026-10-30 | Rótulos de lotes: siempre el nombre completo a escala del lote; ya no cambian a versiones cortas ("2 · 1", "2") ni crecen al alejarse |
| 2026-10-30 | Lotes: plantilla de Excel (CSV con los lotes dibujados) e importar .xlsx/.xls/.csv por manzana y número (superficie, precio y estado; celdas vacías no borran). Publicar: revisión que avisa lotes sin precio (excepto vendidos) o sin m², sin bloquear |
| 2026-10-30 | Varios lotes seleccionados: se cambia la manzana a todos (si salen de una manzana, se cambia la manzana completa) y «Numerar desde» les pone números seguidos en su orden |
| 2026-10-30 | Lotes: moneda de los precios por tour (MXN por defecto; USD, COP, CLP, PEN, ARS, GTQ, CRC, DOP, BOB, UYU, EUR). Se ve como "$350,000 MXN" en la ficha, el masterplan y la tabla |
| 2026-10-30 | Navegación fluida: al tocar un hotspot la vista avanza hacia él (0.4 s) mientras la siguiente esfera se baja, y al llegar se abre suave; la espera máxima por nitidez baja a 0.65 s y sin indicador de carga (lo que falta se afina ya navegando). Precarga del mismo nivel que pide el visor (alto real de pantalla) y prioridad a la esfera del hotspot al pasar el mouse |
| 2026-10-30 | Nombres por tour: cómo se dice lote (Lote, Solar, Predio, Sitio, Terreno, Parcela o libre), manzana (Manzana, Bloque, Sección o libre) y su abreviatura; por defecto "Lote 12 · M3" (ya no "Mz"). Aplica a rótulos, ficha, masterplan, tablas y plantilla de Excel |
| 2026-10-30 | Transición por hotspot: movimiento continuo hacia adelante. La imagen anterior sigue acercándose y se desvanece con un leve desenfoque; la nueva entra un poco más abierta y se acerca. Los botones del tour ya no parpadean durante el cambio |
| 2026-10-30 | Versión de prueba: todos los planes usan todas las herramientas (incluida la lotificación) y pueden publicar; lo que el plan no cubre sale con mosaico «Versión de prueba · Hecho con Mozari» en todo el tour y en la vista previa (Gratis siempre; Pro si el tour tiene lotes). Publicar avisa antes y ofrece el plan que la quita | Así se prueba todo como software de prueba y no se puede entregar a un cliente sin pagar |
| 2026-10-30 | Transición en compu como Kuula/3DVista: avanza hacia el hotspot, espera máx. 0.45 s a que la siguiente esté en caché y las dos esferas se funden en vivo (WebGL, sin foto congelada) mientras la nueva se acerca; los hotspots nuevos aparecen suave. En celular se queda la transición anterior |
| 2026-10-30 | Celular: los rótulos planchados vuelven, dibujados en SVG con una transformación plana ajustada al lote (sin capas 3D, casi sin memoria). Antes en celular salían de frente |
| 2026-10-30 | Zoom en celular: el límite de acercamiento (1 pixel de foto por pixel real de pantalla) casi no dejaba hacer zoom en pantallas 3x; ahora se puede acercar ~2x más (mín. ~40° en celular), como Kuula/3DVista |
| 2026-10-31 | Panel de dueño: conteo de usuarios (total, nuevos hoy, esta semana, por plan) y número de usuario según el orden de registro (#1 el primero), lista del más nuevo al más viejo con fecha de alta |
| 2026-10-31 | Descargar tour (.zip) para subirlo al hosting propio: solo Pro y Desarrollos (Gratis no ve la opción y el servidor lo bloquea; Pro con lotes pide Desarrollos). El zip se arma en la compu del usuario (fflate, sin comprimir) con la última versión publicada, sus esferas, archivos y un LEEME; los links a Mozari de un tour descargado van a mozari.app |
| 2026-10-31 | Laboratorio: las funciones nuevas primero solo las ve el dueño (etiqueta LAB). En el panel de dueño cada una se pone en Solo yo / Probadores (lista de correos) / Todos, sin volver a subir nada. Se guarda en R2 config/laboratorio.json; /api/yo regresa la lista "lab" de cada cuenta. Primera: Manzana en isla |
| 2026-10-31 | Laboratorio · Calle curva: cada punto de la orilla de una manzana puede guardar su manija en el suelo [yaw, pitch, hx, hy] (pluma tipo Illustrator); la orilla se vuelve Bézier y los lotes la siguen. Botones Suavizar toda la orilla / Quitar curvas; doble clic en una manija la quita. Laboratorio · Doble manzana desfasada: la fila de atrás puede tener su propio número de lotes (nB) y un desfase (-45% a 45% del ancho de un lote). Se quitó Manzana en isla del catálogo hasta construirla |
| 2026-10-31 | Laboratorio · Creador de fichas (Lotes): ficha del lote con la marca del cliente (logo del Skin u otro, nombre, colores fondo/texto/acento, tipografía), 3 diseños (Clásica, Con ubicación, Banda de color) inspirados en las fichas de El Mirador, Nativa y Vista del Tezal; dibujo del lote desde arriba con el frente abajo, medidas por lado, superficie, manzana, precio, dos textos, mini plano de ubicación y botón de contacto. Se guarda en P().ficha; con «Usar esta ficha en el tour» reemplaza la ficha sencilla. Los lotes de manzana guardan frenteN para orientar su dibujo |
| 2026-10-31 | Laboratorio · Curvas y esquinas: las manijas de curva y sus líneas ahora son rojas (#FF2D55) para no confundirlas con los puntos del polígono. Nuevo: esquinas redondeadas (aro rojo en cada esquina; se jala hacia adentro; quinto valor del punto = radio como fracción del lado más corto, máx. 0.5) y botón «Redondear las 4 esquinas». El arco cuenta como frente o fondo, así el lote de esquina lo incluye |
| 2026-10-31 | Laboratorio · Doble manzana desfasada: los cortes de la fila de atrás también tienen puntos verdes; cada punta corre por la línea del centro o por el fondo (m.cortesAtras = [{m, b}]). Cambiar el desfase, la cantidad de atrás o «Repartir parejo» los vuelve a repartir |
| 2026-10-31 | Novedades: anuncios de herramientas nuevas que cada cuenta ve UNA vez al entrar (se anota en su perfil, novedadesVistas). Ventana estilo liquid glass con video o GIF, puntos, botón que lleva a la herramienta; botón ✦ junto a BETA para volver a verlas. Panel de dueño → Novedades: escribir, subir video (hasta 25 MB), a quién (todos / pagados / gratis), ver como usuario, publicar, cuántos la vieron. En Laboratorio, una función en «Todos» ofrece «Anunciarla a todos». Animación de ejemplo en docs/novedades/ |
| 2026-10-31 | Novedades → «Actualizaciones» para el usuario (Mozari es nuevo; no se dice «novedad»). La etiqueta de arriba es editable por anuncio; por defecto ACTUALIZACIÓN |
| 2026-10-31 | Actualizaciones: con el estudio en tema claro, la ventana es vidrio claro con texto oscuro (en vidrio oscuro no se leía) |
| 2026-11-01 | Marca de agua: «CREADO POR MOZARI · Haz el tuyo en mozari.app» en lugar de «Versión de prueba» (también en Publicar y el escaparate). Nuevo og.jpg con captura del estudio (El Mirador) |
| 2026-11-01 | Manzanas: un número de lote escrito a mano (o con «Numerar desde» en parte de la manzana) se guarda en manzana.numeros y se respeta al volver a repartir; «Primer número» los vuelve a numerar seguidos. Primer comentario de un usuario |
| 2026-11-02 | Reportes de Jonatan: (1) dos manzanas con el mismo número compartían estado: un lote igual en la MISMA esfera ya no se trata como copia (solo en otras esferas) y cada manzana nueva toma un número libre; aviso si hay manzanas repetidas. (2) zoom con la rueda del mouse sobre lotes y polígonos. (3) botón «Editar la manzana completa» desde un lote. (4) «Copiar datos» solo para el dueño |
| 2026-11-02 | Revisión completa (pruebas/revision.js): 20 pruebas de punta a punta contra una copia local (escaparate, tour y esfera, vista previa, lotes, manzanas, números, manzanas repetidas, rueda, curvas, doble/desfase, fichas, publicar en compu y celular, ZIP, panel de dueño, plan Gratis, laboratorio, actualizaciones). REGLA: se corre antes de cada actualización y no se sube nada si algo falla; a cada error reportado se le agrega su prueba |
| 2026-11-02 | Tutoriales guiados: tarjeta de vidrio con foco sobre lo que hay que picar; cada cuenta lo ve una vez (perfil.guiasVistas, POST /api/guias/:clave); botón «?» para repetirlo. Primero: Manzana (mini animación de cómo se dibuja + cómo editarla completa desde la capa). Revisión: 21 de 21 |
| 2026-11-02 | Regla de reportes: primero se reproduce en la copia de prueba; si es mal uso no se toca el código (se responde y va al tutorial); si es error real se arregla con su prueba |
| 2026-11-02 | Tutoriales de primera vez para cada herramienta de Capas (Lote, Polígono, Ruta: antes de dibujar con mini animación; Hotspot, Texto, Punto de interés: después de crearlo) y para la vista Lotes (plantilla, importar Excel con animación, tabla, resumen; con «?» junto al título). Revisión: 21 de 21 |
| 2026-11-02 | Punto de interés: opción «Sigue a la cámara» (como antes) o «Fijo en el entorno 3D» (perspectiva real con la transformación de Marzipano; el contenido va en .pi-cont escalado 2.5x como los textos en 3D). Revisión: 22 de 22 |
| 2026-11-02 | Punto de interés en 3D: inclinar, girar, rotar, ancho, alto y Enderezar (igual que el texto). Revisión: 22 de 22 |
| 2026-11-02 | Laboratorio · Estadísticas: el tour publicado (solo si su dueño tiene la función) manda al salir un resumen anónimo por visita (POST /v/<tour>, sin cookies): duración, celular/tablet/compu, de dónde llegó, esferas (segundos), lotes abiertos y clics a contacto; país/ciudad de Cloudflare. Se guarda en R2 stats/<tour>/<día>/<visita>.json. Publicar → Estadísticas: KPIs, visitas por día, origen, ciudades, esferas y lotes más vistos (7/30/90 días). Hay que volver a publicar los tours para que cuenten. Revisión: 23 de 23 |
| 2026-11-02 | Punto de interés en 3D: se quitan Ancho y Alto (solo Inclinar, Girar, Rotar). Ficha de los lotes (Lab): si el Skin no tiene logo se puede subir ahí mismo, y un segundo logo opcional al pie (inmobiliaria/constructora) en los tres diseños. Prueba nueva en la revisión. | Amar |
| 2026-11-02 | Publicar → Compartir (para todos): link con WhatsApp/Correo, código para insertar el tour en cualquier sitio (16:9, alto fijo o pantalla completa) y QR para impresos (PNG grande y SVG, color, texto y logo del Skin al centro; lleva ?utm_source=qr para contarse aparte en Estadísticas). Prueba nueva: el QR descargado se lee y abre el tour. | Amar |
| 2026-11-02 | Tour: arrastrar encima de un lote gira la esfera (antes lo frenaba); solo un toque sin arrastrar abre la ficha. Los polígonos ya no reciben el dedo; al soltar se busca el lote debajo. Con mouse se conserva el resaltado y la manita. Prueba nueva. | Amar |
| 2026-11-02 | Skin: botón «Limpiar escena» (ojo) en las 4 plantillas: esconde puntos, lotes y textos para ver solo el 360; otro clic los regresa. Encendido por defecto, se apaga en Skin → Botones. Prueba nueva. | Amar |
| 2026-11-02 | Cuentas: máximo 2 dispositivos con sesión abierta (el dueño sin límite). Al entrar en un 3.º, la página /dispositivos muestra los 2 activos (equipo, navegador, ciudad, última vez) para cerrar uno; el cerrado pierde la sesión. Salir libera el lugar. Sesiones en cuentas/<uid>/sesiones.json; las cookies viejas (sin id) siguen valiendo hasta vencer. Prueba nueva. | Amar |
| 2026-11-02 | Respaldos automáticos de los datos (no de las fotos): cuentas, config, cupones, pagos, anuncios y el proyecto (borrador y publicado) de cada tour, en respaldos/<fecha>/. Cada noche (cron cada hora, 3 a. m. MX) y en cuanto arranca una versión nueva (VERSION metadata). Se guardan 30. Panel de dueño → Respaldos (lista y «Respaldar ahora»); restaurar un tour por API (lo de antes queda en restauraciones/). Prueba nueva. | Amar |
| 2026-11-03 | Soporte: el dueño puede leer (solo leer) el proyecto de cualquier tour con GET /api/admin/tours/:id, para reproducir reportes sin pedir archivos. Una cuenta normal recibe 403. Prueba nueva. | Amar |
| 2026-11-03 | Seguridad: la etiqueta LAB solo la ve el dueño (para usuarios, una función liberada es normal). La imagen/video de un anuncio solo se sirve si está publicado para esa cuenta. Revisión: una cuenta normal recibe 403 en todas las rutas del dueño y 404 en tours ajenos. Calle curva sigue en «todos» (decisión de Amar). | Amar |
| 2026-11-03 | Reporte de usuario (DEMO 1, video): con el dron mirando hacia abajo, una manzana que empieza casi debajo de él salía con el fondo volteado (lotes en X, cortes de atrás amontonados). Causa: el sentido del fondo se comparaba con yaw/pitch, que cerca del nadir no sirve. Ahora se compara en el suelo (ambas puntas). «Repartir parejo» endereza las que ya quedaron volteadas. Prueba nueva. | Amar |
| 2026-11-03 | Cloudflare Workers Paid ($5 USD/mes) contratado. Alerta de presupuesto en $10 USD a amarpreciado93@gmail.com (ya existía, auto-creada). Tope de CPU por petición: estudio 2 s, tours 500 ms. Registro de errores (Workers Logs) prendido: estudio 100 %, tours 10 %. Ver doc «Mozari: riesgos antes de crecer». | Amar |
| 2026-11-03 | Librerías dentro de Mozari (estudio/lib: marzipano 0.10.2, d3 7.9.0, fflate 0.8.2, xlsx 0.18.5, qrcode-generator 1.4.4, con sus licencias). Ya no se piden a jsDelivr: estudio, escaparate, tours (tours.js sirve /lib/*) y el .zip descargado (lleva lib/). La revisión bloquea jsDelivr/unpkg/cdnjs para comprobarlo. | Amar |
| 2026-11-03 | Manzanas: los dos lados (de la calle de enfrente a la de atrás) aceptan puntos en medio con «+», para terrenos con relieve. Se guardan en manzana.lados {a, b}; entran a los lotes de la orilla como los nodos de un corte y al contorno de la manzana. Doble clic quita el punto. Prueba nueva. | Amar |
| 2026-11-03 | Link de edición de un tour ajeno (mozari.app/#t=…): en vez de «No se pudo abrir», un aviso claro «Este tour es de otra cuenta», con link al tour publicado y botón a Mis Tours. Prueba nueva. | Amar |
| 2026-11-03 | Manzana doble: la línea del centro se mueve punto por punto (puntos blancos con borde verde en cada corte; manzana.centro[k]); la barra «Línea del centro» la mueve completa y quita los ajustes; doble clic regresa un punto a la barra. En los lados de una doble, los «+» van a 1/4 y 3/4 para no tapar el punto del centro. Prueba ampliada. | Amar |
| 2026-11-03 | Laboratorio · Plano de referencia (solo el dueño por ahora): en Capas, botón que abre una ventanita arriba a la izquierda con el masterplan (PDF o imagen; del PDF se usa la primera página con pdf.js 4.10.38 en /lib). Zoom con rueda, arrastrar para moverse, Ajustar, se agranda desde la esquina. Se guarda en privado/ del tour: el estudio lo lee, el tour publicado y el .zip no. Prueba nueva. | Amar |
| 2026-11-03 | Plano de referencia (Lab): girar de 15 en 15° (↺ ↻; tocar los grados regresa a 0°) sobre el centro de lo que se ve; ventana flotante (se arrastra de su barra, siempre dentro del área de trabajo); pluma ✎ para dibujar sobre el plano (3 colores, deshacer, borrar todo), trazos en coordenadas de la imagen que giran y hacen zoom con ella. Todo en proyecto.referencia {giro, trazos}. Prueba ampliada. | Amar |
| 2026-11-03 | (1) Manzana: al reabrir el tour, sus asas (cortes, +, curvas, esquinas) salen desde el primer clic (la geometría se calcula al elegirla; antes solo hasta mover un punto). (2) Lote sin número ni manzana = área sin venta (reserva ecológica): sin rótulo en la esfera, no abre ficha, no cuenta en Lotes ni masterplan; nota en sus propiedades. Pruebas nuevas. | Amar |
| 2026-11-03 | Rótulos parejos: todos los lotes del panorama usan la misma letra (la que le cabe al 30 % más chico de los lotes); un lote grande ya no agranda su nombre ni sus medidas; uno muy chico la achica solo si no cabe; subirle el tamaño a mano en sus propiedades sí lo agranda. Prueba nueva (31 de 31). | Amar |
| 2026-11-03 | Lotes desde el PDF (Lab «lotes-pdf», junto con Plano de referencia): el PDF original se guarda en privado/; en la ventana del plano, modo «Lotes»: recuadro sobre una manzana → Mozari lee las líneas (o los rellenos) y arma los polígonos cerrados (quita achurados, cotas sueltas y tiras de calle); un toque quita/agrega un lote; nombre de manzana y primer número; «Colocar en la esfera»: se tocan las 4 esquinas marcadas, en orden (en espejo se rechaza), y salen todos los lotes numerados con su frente hacia la calle. Solo formas: área, precio y estado van por Excel. Probado con El Mirador (MZ-3 en escalones: 20 de 20), Ballestrinque y Las Alamedas. revision.js acepta SOLO="nombre" para correr una prueba. 32 de 32. | Amar |
| 2026-11-03 | Tutorial de «Lotes desde el PDF»: 5 tarjetas con animación (subir PDF, recuadro, quitar/agregar con un toque, manzana y primer número, 4 esquinas en la esfera). Sale la primera vez que se prende ▭ Lotes; el botón ? de la barra lo vuelve a mostrar. Prueba ampliada. 32 de 32. | Amar |
| 2026-11-03 | Ctrl/Cmd+Z en Lotes desde el PDF: si lo último fue en la ventana del plano (recuadro o toque a un lote) se deshace ahí (Ctrl+Shift+Z rehace) sin tocar el tour; al poner las esquinas quita la última; justo después de colocar quita los lotes recién puestos (deshacer normal del tour). «Anunciarla a todos» del Laboratorio lleva a Capas para Plano de referencia y Lotes desde el PDF. Prueba ampliada. 32 de 32. | Amar |
| 2026-11-03 | Lotes desde el PDF → «Manzana» (de inicio) o «Lotes sueltos». Manzana del plano (mzPlano): guarda los lotes en coordenadas del plano y puntos de control (4 esquinas + puntos extra en la orilla); cada lote se recalcula: homografía de las 4 esquinas + thin-plate spline de los puntos extra (dobla toda la manzana con suavidad donde el relieve o la perspectiva no cuadran). Jalar una esquina estira todos los lotes; «+» en la orilla agrega un punto; doble clic lo quita; mover la manzana completa la traslada en el suelo; «Soltar los lotes» la quita y deja los lotes sueltos. Sin redondeo automático de esquinas (la forma viene del plano). Tutorial actualizado. Prueba ampliada. 32 de 32. | Amar |
| 2026-11-03 | Manzana del plano con las mismas herramientas de la manzana normal (Lab «Calle curva»): manijas rojas de curva en cada punto (pluma) y aros rojos para redondear las 4 esquinas; botones «Redondear las 4 esquinas» y «Quitar curvas». Se suman a la forma del plano con puntos de apoyo en la orilla (thin-plate spline); con curvas las orillas se parten en tramos cortos. Las esquinas verdes quedan encima de las manijas y el aro se separa de la esquina. Prueba ampliada. 32 de 32. | Amar |
| 2026-11-03 | Manzana del plano: puntos verdes en cada división de la orilla (se deslizan por la calle y cambian el ancho de los lotes, como la manzana normal) y blancos donde se juntan divisiones adentro (libres; se invierte la deformación para llevarlos al plano). Uniones en T: cada vértice que cae sobre la orilla del vecino se agrega al vecino, así la división es una sola línea y no quedan huecos. Los «+» se recorren si caen sobre una división. Prueba ampliada. 32 de 32. | Amar |
| 2026-11-03 | (1) Ruta curva (Lab «Calle curva»): cada punto de la ruta tiene manijas rojas como la pluma de Illustrator; el tramo es una Bézier en el suelo (también en el tour publicado); doble clic o «Quitar curvas» la deja recta. Prueba nueva. (2) Sitio: sección «Funciona con el equipo que ya tienes» (foto 360 equirectangular 2:1 en JPG; cámaras 360, cámaras de mano, drones compactos y profesionales; réflex con PTGui), con las 4 fotos de marca/ en tarjetas claras; marcas solo como ejemplo, sin logos. 33 de 33. | Amar |
| 2026-11-04 | Reporte de Amar (video Loom, El Mirador MZ-3): los puntos verdes de la orilla en la manzana del PDF solo se deslizaban por la calle y no dejaban cuadrar la manzana con la foto. Ahora se mueven libres (como los blancos): se invierte la deformación y se mueve el vértice en el plano; los lotes que lo comparten se mueven juntos. La prueba revisa que el punto salga de la orilla. 33 de 33. | Amar |
| 2026-11-04 | Foto 360 con lotes (Lab «foto360», solo el dueño): en Capas, botón que rearma la esfera como JPG equirectangular 2:1 desde sus piezas (nivel de hasta 3072 por cara, salida de hasta 8192×4096, lo que acepta Facebook), dibuja lotes (color por estado, borde), contorno de manzanas y rótulos planchados en el suelo con la misma letra en toda la lotificación (3×3 muestras por pixel), y agrega XMP GPano para que Facebook y Google Fotos la reconozcan como 360. Probado: la foto rearmada coincide con la original. Prueba ampliada. 33 de 33. | Amar |
| 2026-11-04 | Reporte de Amar (El Mirador MZ-3): (1) faltaban nodos en esquinas que son de un solo lote (orilla en curva, esquinas de la manzana) → ahora todos los vértices de los lotes tienen su punto (verde en la orilla, blanco adentro), todos libres, para el retoque final a mano. (2) Línea en diagonal al mover puntos: el contorno de la manzana se cortaba cuando dos lotes quedaban encimados en un tramo; ahora el contorno se arma con orillas con sentido y cuenta neta (un tramo encimado sigue siendo orilla). Probado con los datos reales de la MZ-3. La prueba revisa que el contorno cubra a sus lotes. 33 de 33. | Amar |
| 2026-11-04 | El tour publicado abre sin esperar la esfera completa en alta ni las vecinas (celular 4G: de 13.7 s a 5.3 s). Prueba nueva. | Amar |
| 2026-11-04 | Todo el Laboratorio pasa a Pro y Desarrollos (modo nuevo «pago»), sin etiqueta LAB; mini tutorial de cada herramienta la primera vez; pantalla de carga con el logo del proyecto en tours de pago (Gratis conserva Mozari). | Amar |
| 2026-11-04 | Foto 360: una figura que rodea al dron ya no deja una línea atravesada (se rellena hasta el nadir); ahora se pegan también textos, rutas, polígonos y puntos de interés (hotspots no). | Amar |
| 2026-11-04 | Celular: resolución ligera por default (hasta 1024 px por cara; tablets siguen en 2048) y nunca se bajan piezas por encima del tope. | Amar |
| 2026-11-04 | Calidad por tour (Proyecto): Máxima / Equilibrada (default para todos) / Ligera. Topes de cara [compu, tablet, cel]: Máxima ∞/2048/2048, Equilibrada 2048/2048/1024, Ligera 1024. El editor siempre en alta. | Amar |
| 2026-11-05 | Sitio, equipo compatible: una sola tarjeta de Cámaras 360 (eran dos del mismo tipo) y la nota de réflex ya no recomienda otro software: «sube tu foto equirectangular». | Amar |
| 2026-11-05 | Skin: leyenda de lotes (color de cada estado y cuántos hay; apagada por default) y crédito propio abajo del tour («Desarrollado por…», con enlace; solo planes de pago). Pedidos de un cliente Desarrollos. | Amar |
| 2026-11-05 | Capas del tour en orden fijo: polígonos y lotes abajo, sus rótulos, y hotspots/textos/puntos de interés arriba, sin importar el orden en que se crearon. Causa: en El Mirador los lotes del PDF quedaron encima de un hotspot animado y un texto 3D; el iPhone le daba a cada lote una capa de pantalla completa y Safari cerraba el tour por falta de memoria. REGLA: nada de pantalla completa encima de algo animado o en 3D. Antes de entregar tours pesados, probarlos en un iPhone real. | Amar |
| 2026-11-05 | Detector de capas pesadas en la revisión: en el tour de celular cuenta lo grande que se pinta encima de algo animado, en 3D, canvas o vidrio (cada una es una capa de pantalla completa en el iPhone). Hoy un tour normal tiene 4; si pasa de 6 no se sube. Con la versión vieja de El Mirador marcaba 16. | Amar |
| 2026-11-05 | Tope de lotes por esfera: aviso desde 300 y máximo 500 (si un cambio pasa de 500 se regresa al estado anterior; un tour viejo que ya pasaba se puede seguir editando). Probado en el iPhone de Amar con el peor caso (hotspots, textos 3D y rótulos): 1,100 aguanta, 1,500 cierra Safari; un iPhone viejo tiene como la mitad de memoria. | Amar |
| 2026-11-05 | Frente del lote: si el usuario lo elige con el botón «Frente», manda en la ficha también en lotes de manzana y ya no se borra al mover la manzana (se guarda lote.frenteManual). Reporte de OBED: un lote de la fila de atrás cuya calle real es otra salía con el frente de lado. | Amar |
| 2026-11-05 | Plano de referencia (PDF): antes de armar los lotes se quitan los textos y las cotas dibujados con líneas (letras SHX de AutoCAD, como «MZA XXX» en Las Alamedas, que mordían los lotes). Se agrupan los trazos por capa, color y grosor; un estilo de trazos chiquitos o una capa de textos/cotas se ignora, pero nunca el estilo principal de los lotes, y si sin ellos salen muchos menos lotes se queda lo de antes. Además cada PDF trae su calificación (Plano bueno / regular / Solo guía) con el porqué, para que el cliente sepa si el problema es su PDF. | Amar |
| 2026-11-05 | Prueba de iPhone para la herramienta del PDF: en la revisión se pone primero un texto en 3D y después se colocan lotes desde el PDF (el caso de El Mirador); en el tour de iPhone los lotes deben quedar abajo y con máximo 6 capas pesadas (sale 4). Sin el arreglo del orden la prueba falla. En el iPhone real de Amar (Safari y Chrome) un tour con 269 lotes del plano de Las Alamedas, hotspot, texto 3D y punto de interés creados antes, aguantó idas y vueltas entre esferas sin cerrarse. | Amar |
| 2026-11-05 | Aviso si se cae: el tour publicado deja una marca en el celular mientras está en pantalla (cada 5 s) y la quita al cerrarse bien; si al volver a abrirlo la marca dice que estaba en pantalla, manda un aviso (POST /c/<tour>) que llega a Panel de dueño → Reportes (y al correo), con el celular, la esfera, los lotes y cuántas veces seguidas. Ir a otra app no avisa. Máximo 20 avisos por tour al día. Manual dentro de Mozari (Laboratorio, nace «Solo yo»): botón del librito arriba, temas de la sección donde estás, buscador, temas del Lab solo si la cuenta los tiene, y «Reportar un error» al final. La ventanita del plano ya se lee con la apariencia clara. | Amar |
| 2026-11-05 | Cupo de cuentas: 300 por ahora (se cambia en Panel de dueño → Cuentas). Al llenarse, una cuenta nueva no se crea: ve «Cupo lleno» (sin decir gratis) con la opción de comprar y queda en la lista de espera (lista-espera/), que se ve y se copia en el Panel. Quien entra para comprar o con un link de regalo pasa siempre; las cuentas que ya existen entran normal. Tarea programada «Reportes de Mozari» (7:41 a. m., hora de México): lee los reportes del correo, separa errores reales, dudas de uso y sugerencias, deja borradores de respuesta y manda un resumen al celular. | Amar |
| 2026-11-05 | Plano de referencia: Mozari lee los textos de verdad del PDF. Dentro de cada lote toma su número («L-15-A», «L-29A» → 29-A, «L-G») y su superficie («S=1,249.49m2»); si todos los lotes elegidos traen número, se usan esos en lugar de numerar en orden. Si el plano trae «MZA XXX» o «Manzana 5» como texto, llena la manzana; si no (Las Alamedas la trae dibujada con líneas), la pide y marca el campo. Al importar el Excel, antes de cambiar nada revisa si las superficies van con los lotes (contra la superficie que ya tienen o, si no tienen, contra su tamaño dibujado en la esfera) y si los números van recorridos (15-A ↔ 24); si algo no cuadra, pregunta. 29-A, 29A y L-29A son el mismo lote. Un PDF sin imágenes con pocas líneas ya no sale «Solo guía». Pasó con el tour de ejemplo de Las Alamedas: la manzana quedó «1» y en el inventario era la 30. | Amar |
| 2026-11-05 | Nombres de los estados de los lotes editables (Panoramas → Lotes → Estados), pedido por OBED desde Perú («Reservado» en vez de «Apartado»). El id del estado no cambia: lotes, filtros y un Excel con el nombre viejo siguen funcionando; un nombre vacío regresa al de siempre. Sale en el tour, la ficha, la leyenda, la tabla y el Excel. Directo para todos (no Laboratorio), como «Cómo se dice». | Amar |
| 2026-11-05 | Tour publicado: la música se pausa al irse a otra app o pestaña y regresa al volver (si el cliente no la silenció); antes seguía sonando de fondo (Amar tuvo que cerrar Chrome en el iPhone para callarla en El Mirador). La música ahora arranca con el primer toque del cliente (los navegadores bloquean que suene sola y Mozari no lo volvía a intentar). Aviso si se cae: la marca vive en la pestaña (sessionStorage) y vale 3 minutos; cerrar la pestaña o la app y abrir el tour después ya no cuenta como caída (falsa alarma de El Mirador). Prueba en el iPhone 17 Pro Max de Amar: El Mirador en Chrome, 3 minutos y 14 cambios de esfera, sin cerrarse. Manual puesto en «Todos». | Amar |
| 2026-11-06 | Laboratorio (Solo yo): manita con la barra espaciadora en las esferas del editor, como en Photoshop: mientras se mantiene, arrastrar gira la esfera aunque el cursor esté sobre un lote o se esté dibujando, y un clic no pone puntos ni selecciona. Modo privado en Publicar → Web: oculta un tour publicado sin borrarlo (pedido de OBED, por ejemplo mientras el cliente paga); el link muestra «Este tour no está disponible por ahora» y Mis Tours dice OCULTO. El zoom con la rueda sobre lotes (reporte de Jonatan Monroy) ya estaba arreglado desde el 2 de noviembre y la revisión lo prueba. Revisión: 55 de 55. |
| 2026-11-06 | Laboratorio (Solo yo), «Interiorismo y departamentos», inspirado en cómo presenta Mondrian Cancún sus departamentos: skin «Interior» (botones redondos, menú por espacios que agrupa «Depto A - Sala» bajo «Depto A», logo arriba a la derecha y el nombre del espacio abajo) y ficha «Técnica» (plano de cada tipo de unidad a la izquierda; número grande, tabla de datos, superficies interior/exterior/total, precio con planes de pago que recalculan al tocarlos, extra tipo paquete de acabados, notas, botón «Recorrido 360» a la esfera del tipo y botón con el estado). Tipos de unidad en Panoramas → Lotes → Ficha; el tipo y la vista de cada unidad se eligen ahí o en Capas. Nombres «Departamento · Torre» y «Unidad · Nivel». Diseño propio, sin su marca. Revisión: 57 de 57. |
| 2026-11-06 | Panel de dueño: cuántos tours se han hecho con Mozari (publicados, de usuarios, tuyos y creados en total). Se cuentan del índice de tours de cada cuenta, en la misma lectura de las cuentas. Revisión: 57 de 57. |
| 2026-11-06 | Panel de dueño con colores para ubicar todo de un vistazo (cada dato, pestaña y plan con su color; NUEVA en las cuentas de hoy; cupo en verde, amarillo al 80 % y rojo lleno). Laboratorio (Solo yo, «Interiorismo»): herramienta Edificio en Capas, como una manzana pero de pie: 4 esquinas de la fachada y se reparte en pisos × departamentos con perspectiva (proyección gnomónica + homografía), numerados por piso (801, 802… o con prefijo, de 1 en 1 o de 2 en 2); arrastrar las esquinas los reacomoda. La revisión detectó que un nombre interno de Edificio pisaba uno de Lotes desde el PDF; se renombró. Revisión: 58 de 58. |
| 2026-11-06 | Descargar tour (.zip): el recuadro «Súbelo a tu propio hosting» sube justo debajo de Publicar y se ve aunque el tour no esté publicado (botón apagado y «Primero publica el tour»); antes solo salía en tours publicados y hasta abajo, y no se encontraba. Prueba nueva: el .zip se descomprime, lo sirve un servidor aparte (como el hosting del cliente) y el tour abre con su esfera, lotes y ficha, sin errores y sin pedirle nada a Mozari. Revisión: 58 de 58 + la de otro hosting. |
| 2026-11-06 | Edificio (Laboratorio): cada unidad ya no dice «Lote»; el edificio elige cómo se llaman (Depto, Departamento, Apartamento, Loft, Penthouse, Oficina, Local, Unidad) y cada una se puede cambiar aparte («Depto 801 · Torre A»). Nodos verdes en cada línea de piso y de división para moverlas (inversa de la homografía), con «Pisos y divisiones parejos». Estilo para todos los departamentos como en la manzana (rótulo, color, borde, rollover) y «Color propio» por departamento o lote, que manda sobre el color del estado. Novedad del .zip publicada para Pro y Desarrollos con su animación. Revisión: 59 de 59. |
| 2026-11-06 | Nomenclatura propia de Mozari: Panoramas → «Lotes» ahora se llama «Fichas técnicas» y «Skin» se llama «Interfaz» (menú, títulos, avisos, Manual dentro de Mozari y el documento del Manual). Por dentro las claves siguen igual (lotes, skin), así que los tours no cambian. Revisión: 59 de 59. |
- 2026-11-06: Aviso de cierre calibrado: solo cuenta si el tour se reabre en menos de 30 s y estaba al frente (cerrar Safari desde el multitarea daba falsas alarmas, MAMAP/El Mirador); el correo dice en cuántos segundos se reabrió. Puntos en 3D casi de lado (piloto mirando al suelo) se ocultan: medían 4,084×8,516 px fuera de pantalla.
- 2026-11-06: Más estados de lote (Laboratorio «estados», pedido de Icaro): «+ Estado» agrega estados propios (id e-…) con color, hasta 8; los propios se quitan con × y sus lotes regresan a Disponible. Los 3 de siempre no se quitan.
- 2026-11-06: País de cada cuenta (Cloudflare) se guarda una vez en su perfil al usar Mozari; Panel de dueño muestra banderas con cuántos usuarios por país y bandera + ciudad en cada cuenta. El listado de cuentas lee perfiles y sesiones en paralelo.
- 2026-11-08: Pago con un tour con lotes: abre con Desarrollos elegido y avisa que con Pro sigue la marca; Pro dice «sin marca en tours sin lotes» (caso Diego).
- 2026-11-08: Esfera en Firefox: si el WebGL entrega la imagen en negro, se lee pixel por pixel (caso Alexis); prueba que imita ese navegador.
- 2026-11-08: Panel de dueño en el celular: el dueño ve su panel completo en mozari.app desde el teléfono (tablas como tarjetas).
- 2026-11-09: El aviso de cierre solo cuenta si la página se recargó sola (así hace Safari al caerse). Abrirla otra vez con su link no es caída (Senderos del Rejón: 2 falsas alarmas con «navigate» a los 4 s).
- 2026-11-09: Lotes desde un KMZ (Laboratorio «kmz»): el plano de referencia acepta KMZ/KML de Google Earth; se dibuja con su medida real (norte arriba), se lee número, manzana (o carpeta) y superficie, y entra al flujo de 4 esquinas; los lotes salen con superficie y medidas de lados reales. El KML se guarda dentro de un JSON privado (no se sirve como XML).
- 2026-11-10: Cuenta de prueba con tours sin límite para practicar (siempre con marca de agua); siguen 5 esferas por tour y 2 GB. Al topar, el aviso explica que pueden borrar algo para seguir practicando o pasar a Pro (los usuarios abandonaban al toparse con 1 tour).
- 2026-11-10: Íconos animados (Laboratorio «iconos»): 56 íconos propios que se mueven (espacios, amenidades, esfera 360, dron, lotes, subir, puntos) para los hotspots, con 3 colores (líneas, acento, fondo); el acento toma la Interfaz del tour (dorado si es blanca).
| 2026-11-10 | Edición limpia (Laboratorio «limpio», nace «Solo yo»): en Capas los botones para agregar se esconden tras «+ Agregar» (se abren solos en una esfera sin capas y se cierran al elegir uno); en Propiedades cada grupo es un renglón y se abre uno a la vez, recordando cuál usabas por tipo de capa. «Ver todo» regresa a la vista de siempre (se recuerda en esa compu). Revisión 68 de 68 | Amar: «que no se sienta invasivo como Photoshop» |
| 2026-11-10 | Correos a los usuarios con Cloudflare Email Service (ya incluido en Workers Paid: 3,000 al mes; Mozari se detiene en 2,800/mes y 300/día, sin cobros extra). Envío activado para mozari.app desde hola@mozari.app. Bienvenida a cuentas nuevas (con foto y los 3 pasos con imágenes; nace apagada, se prende en Panel de dueño → Actualizaciones) y las actualizaciones también por correo, una sola vez, por tandas cada hora, solo a quien no se dio de baja (link firmado /baja). Fotos de marca/ (Pexels y de Amar) reducidas en estudio/correo/. Revisión 69 de 69 | Amar |
| 2026-11-10 | Correo con descuento (campaña) en Panel de dueño → Actualizaciones: «Ya salió Mozari» a una lista de correos pegada y a las cuentas de prueba; a quien ya pagó no. Cada correo lleva su cupón AL- de un solo uso (nota = su correo), creado al mandarlo. Se prepara, el dueño se manda una prueba (link de ejemplo) y la manda con su clic; sale por tandas cada hora dentro de los topes. Baja sin cuenta: correos/baja/<huella>. Revisión 70 de 70 | Amar: 30 % de la beta a exalumnos y usuarios |
| 2026-11-10 | Imagen en 3D (Laboratorio «imagen3d», nace «Solo yo»): en Capas «Imagen 3D» sube un PNG/JPG (plano de CAD, manzanas; hasta 2400 px, PNG si trae transparencia) como capa pegada a la esfera. Crece sin deformarse (proporción fija, solo asas de escala y giro), Inclinar/Girar/Rotar para acostarla en el terreno, opacidad, y acción al hacer clic. Va encima de los polígonos y abajo de rótulos y hotspots; en el tour no tapa los clics si no tiene acción. Revisión 71 de 71 | Amar (video de Loom) |
| 2026-11-10 | «Tours hechos con Mozari» en mozari.app (antes de Planes, con «Tours» en el menú): tarjetas con portada, nombre, lugar y link al tour. Los elige el dueño en Panel de dueño → «Tours en la web» (config/galeria.json, hasta 24, en su orden), solo con permiso del cliente. /galeria.json público (caché 5 min) omite los despublicados, en pausa o privados; sin tours elegidos la sección no aparece. Revisión 72 de 72 | Amar |
- 2026-11-10: /ventas.csv con llave secreta para que el Google Sheets «Ventas de Mozari» se actualice solo con IMPORTDATA (sin correos de clientes, solo un ID corto).
- 2026-11-10: Edición limpia: todo abierto de inicio y cada grupo se cierra con su flechita (se recuerda). Lab «manzanas-esferas»: una manzana pasa con sus lotes a las demás esferas del terreno, botón en Terreno para pasar todas, y Duplicar en manzanas.
- 2026-11-10: Lab «terreno-facil» (Terreno en 3 pasos: 2 menús, esfera que toca tocar en verde, botón verde para pasar manzanas, animación). Lab «carpetas» (manzana como carpeta en Capas). Nombres de lotes: ya no se ocultan al alejar (mínimo 5 px), para todos.
- 2026-11-10: Foto 360 «tal cual»: hotspots, textos, puntos de interés, imágenes 3D y rótulos de lotes se capturan como se ven en el editor (html-to-image, MIT, en /lib) y se pegan en la esfera. Edificios: rótulo «Planchado en la fachada» (homografía de la fachada) y en la foto 360 los departamentos van en la fachada.
- 2026-11-11: Ficha (reporte de OBED, Hualalachi lote 58): las medidas de tramos cortos ya no se enciman; si no caben junto a su lado salen afuera, derechas, con una línea guía al centro de su tramo.
- 2026-11-11: Interiores 1 y 2 de 5 (Lab, nacen «Solo yo»). «planos» (Plano con radar): Media → Planos, el plano de cada piso con sus esferas como puntos; en el tour sale chico en una esquina, el punto de donde estás se ilumina, un cono gira con la vista y tocar otro punto lleva a esa esfera. «narracion» (Narración por espacio): Media → Audios, una voz (MP3/M4A/WAV) y subtítulo por esfera; suena al llegar (o con el primer toque), baja la música, la presentación espera a que termine y una pastilla la pausa o la repite. Revisión 81/81.
- 2026-11-11: Interiores 3, 4 y 5 de 5 (Lab, nacen «Solo yo»). «acabados» (Ficha de acabados): Capas → Acabado, un punto que abre los materiales y muebles de ese lugar (foto, tipo, marca, medida, precio, enlace) con el botón de contacto del tour. «antes-despues»: Panoramas → Antes y después, dos esferas del mismo lugar se comparan jalando una línea (segundo visor recortado y sincronizado, solo mientras se compara); la otra versión no sale en el menú ni en la presentación. «cotas» (Cotas en paredes): Capas → Cota, 2 puntos en el piso dan el largo y piso + arriba la altura, con la altura de la cámara de la esfera (1.5 m de inicio); la medida escrita manda. Revisión 84/84.
- 2026-11-11: Tutoriales de primera vez para las funciones de interiores. «Antes y después» se quitó por completo (Amar no tiene un ejemplo real). Correo de compra (una vez por orden) y reserva de cupo: Cloudflare deja 200 correos al día, así que campañas y novedades paran en 150 al día y mandan 6 por hora, y siempre queda lugar para bienvenida y compra. Pago con tarjeta por Stripe Checkout (tarjeta, Apple Pay, Link; pesos en México y dólares fuera) con webhook firmado. «Disponibilidad desde el celular» (Lab «lotes-movil», solo plan pagado): marcar lotes apartado o vendido desde el teléfono cambia el tour publicado al momento; la compu abierta ya no lo regresa al guardar y avisa. Arreglos: el estudio ya no tiene el margen de 8 px del navegador y la tarjeta del tutorial cabe en el celular. Revisión: 85 de 85.
- 2026-11-11: «Ficha de acabados» se quitó por completo (Amar: se ve repetitiva y confunde); los puntos que la tenían quedan sin acción. «Disponibilidad desde el celular» queda solo para la licencia Desarrollos (y el dueño), aunque el Laboratorio la dé a «Pro y Desarrollos». Novedades: nuevo público «Solo Desarrollos». Laboratorio: todas las funciones probadas pasan a «todos» (también Gratis, que sigue con la marca de agua: así conocen la plataforma antes de comprar); Plano con radar, Narración y Cotas siguen en «Solo yo» hasta que Amar las pruebe. Revisión: 85 de 85.
- 2026-11-11: Manzana (Amar: «los nodos rojos y verdes se enciman, es una moneda al aire»): arriba de la esfera «Lotes» (solo puntos verdes) o «Curvas» (solo manijas rojas; las esquinas quedan como puntitos blancos); entre puntos encimados se agarra el más cercano al cursor, aunque encima quede un lote; en la manzana doble el «+» de cada corte va a ¼ y ¾ para no tapar el punto del centro. Doble con fila de atrás propia: la punta de cada lote del frente en la línea del centro ya se mueve (antes la tapaba el punto blanco del centro, que ahora solo va en los lados). «Copiar y pegar capas» (Lab «Solo yo»): Ctrl/⌘+C y Ctrl/⌘+V entre esferas del mismo tour; la manzana va con sus lotes y datos; se pega enfrente de la cámara, sin ubicarse en el terreno. Tutoriales de ambas. Servidor: los tutoriales vistos guardan los 300 más nuevos (antes, pasando de 100 ya no se guardaba ninguno). Revisión: 86 de 88; las 2 que fallaron eran de la prueba misma (tiempo de subida del logo y en qué esfera quedaba la manzana), ya corregidas y pasan solas.
- 2026-11-11: «Contrata tu tour 360» hasta abajo del sitio: mapa de Latinoamérica con 95 ciudades de la red de operadores (de la hoja COLEGAS, solo ciudad y país), lista de 17 países y la solicitud de cotización (/cotizar, sin cuenta, con trampa para robots y 5 al día por conexión). Al cliente le llega «recibimos tu solicitud», al dueño un aviso con su WhatsApp, y queda en Panel de dueño → Solicitudes de tour (nueva, cotizada, ganada, perdida). Se presenta como «Red de operadores Mozari». Los correos de bienvenida, compra y campaña firman «El equipo de Mozari» (Amar: Mozari como Photoshop, sin persona detrás). Revisión: 89 de 89.
- 2026-11-12: Marca blanca en «Descargar para otro hosting» (reporte de OBED, licencia Desarrollos; Amar: «tiene razón»). El .zip ya no lleva estudio/index.html sino estudio/recorrido.html: la misma página compactada (terser), sin comentarios, sin el manual, con el logo cambiado por un aro neutro y sin ninguna mención a Mozari ni a R360 (herramientas/exportable.mjs, lo corre construir.py). El servidor le pone la carga del proyecto (su nombre y colores, o su logo), quita íconos, theme-color y vista previa, y el proyecto.json va sin marcaMozari. El LEEME del .zip ya no nombra a Mozari. Revisión: 89 de 89 (con prueba de que el .zip no nombra a la plataforma).
- 2026-11-12: Rótulos de lotes: girar uno o varios ya no agranda los demás (reporte de Abraham). El tamaño base se mide con el giro original de cada lote.
- 2026-11-12: Piloto automático en pantallas bajas (reporte de Emanuel): la columna se desplaza entera, «+ Agregar punto» fijo abajo y puntos compactos. Pago: si Mercado Pago falla, el aviso sugiere «Tarjeta» (Stripe) (reporte de Carlos).
- 2026-11-12: Foto 360 con lotes en cuenta de prueba hasta el fin del Buen Fin (17 nov 2026, medianoche CDMX), con marca chiquita «Hecho con Mozari»; desde el 18 abre la compra. Con licencia, sin marca.
- 2026-11-12: Pagos con menos fricción: en México «Tarjeta» (Stripe) va primero y elegida; Mercado Pago recibe nombre del comprador y descripción, y se guarda el motivo de cada rechazo; PayPal que rechaza la tarjeta regresa al cliente a elegir otra; la firma del aviso de Stripe tolera espacios al pegar el secreto. Foto 360: XMP como ExifTool (xpacket, después del JFIF) para que Facebook la reconozca (reporte de Oscar).
- 2026-11-12: Sonido del tour: al abrir se pregunta «Activar sonido / Sin sonido» (con los colores del tour) cuando el navegador no deja sonar solo; «Sin sonido» se respeta. La música y las voces ya no se rinden si el primer toque fue un arrastre (iPhone). Se apaga en Proyecto → Música → Al abrir.
- 2026-11-13: Tipografías: más de 40 (Google, se cargan al usarse, con pesos de respaldo) en textos, rótulos y fichas; subir la propia (TTF/OTF/WOFF, Laboratorio «tipografias», nace Solo yo) que viaja en el proyecto, el tour, el .zip y la foto 360; textos con sombra y contorno (pedido de Oscar). Rótulos de lotes de manzana se orientan con todo su frente (la calle que quiebra dentro del lote ya no los tuerce).
- 2026-11-13: Pruebas nuevas: la foto 360 para Facebook se revisa a fondo (JFIF y luego XMP GPano en su paquete, 2:1, medidas reales, XML válido, ExifTool sin advertencias); la tipografía propia sale en la foto 360 y viaja en el .zip; elegir un lote no mueve los rótulos de los demás. Revisión completa 95/95.
- 2026-11-14: «Cuenta de prueba» en vez de «gratis» en todo (planes, escaparate, celular, avisos), y en celular se explica que se usa en la compu (reporte de José).
- 2026-11-14: Piloto automático: la pantalla ya no se apaga mientras corre (se vuelve a pedir al regresar a la pestaña) y al terminar sale «Repetir recorrido», que lo reinicia con su música y su voz; también con Enter (reporte de Emanuel). Nitidez en celular: las esferas grandes ya no se quedan en el nivel de 768 (se sube al siguiente si no pasa de 1.6 veces el tope) y el fondo se fija en un nivel parejo para que la imagen no se vea partida mientras carga (reportes de OBED y de Amar). El código para insertar pide sonido y pantalla despierta. Revisión completa 97/97, corrida en tramos.
- 2026-11-14: Entrada desde el celular (quien se registra en el celular casi no llega a su primer tour). Desde Instagram, Facebook o TikTok, /entrar pide abrirlo en Safari o Chrome, porque Google no deja entrar desde esos navegadores internos. En la tarjeta del celular: «Mándame el link a mi correo». Recordatorio a las 24 h a quien no ha hecho su primer tour (Panel → Correos, nace apagado). El Panel muestra cada semana cuántos entraron por celular o por compu y cuántos ya hicieron un tour. Botón de contacto: sin enlace ya no sale en el tour publicado. Escaparate más ligero en celular (esferas de 1024 y la sección de lotes carga hasta que se ve). Revisión completa 100/100.
- 2026-11-14: Auditoría de la estética de lo que ve el cliente (Amar: «priorizar la estética del resultado final»). Cuatro funciones de Laboratorio, nacen «Solo yo». «bienvenida» (Proyecto → General): el tour abre con el logo, el nombre y un botón sobre la esfera girando despacio; ese toque enciende la música y arranca el piloto, sin la pregunta de sonido; en modo presentación entra sola a los 12 s; el servidor la quita al publicar si el dueño no tiene la función. «acabado» (lo marca el servidor al publicar): en Cine los velos oscuros van detrás del título, el nombre y el botón de contacto (les caía el z-index de la regla vieja «.previa .arriba / .abajo» y salían grises en el tour publicado), en celular ya salen el botón de contacto y el nombre, y las flechas llevan fondo; en Brújula el nombre de la esfera actual no se repite ni se corta en la orilla y los puntos de la ruta se tocan fácil. «ejemplo»: en un tour sin esferas, «Probar con fotos de ejemplo» sube 2 fotos 360 de muestra por la subida de siempre (pedido de un usuario); las fotos salen del demo de Amar (estudio/ejemplos) y hay que confirmarlas antes de darla a todos. «tours-link»: «Copiar link» y «Abrir» en la tarjeta de cada tour publicado. Revisión completa 104/104.
- 2026-11-15: Landing del desarrollo (Laboratorio «landing», nace Solo yo; pedido de Amar con referencias de Hacienda Santa Catarina, NIINDA y un anuncio de landings para celular). Publicar → Landing: plantilla «Desarrollo con lotes» o «Propiedad o casa»; marca como en su manual (logo para fondos oscuros y para claros, color principal, fondo y acento en HEX, letra de títulos y de textos, también las propias); portada (foto, lugar, título, texto); formas de pago (nombre, meses, ajuste % y enganche mínimo, máximo e inicial); el proyecto (texto, cifras, amenidades, foto); ubicación (texto y link de Google Maps); contacto (WhatsApp, teléfono, correo, primer mensaje) y qué secciones salen. Vista previa en vivo como celular o compu. Sale sola del tour: lotes con su estado y precio, disponibles, precio desde y mensualidad desde, fotos de Media, lugares cercanos (puntos de interés) y el 360, que se carga dentro hasta que lo piden. Al tocar un lote: su ficha, la calculadora y «Apartar este lote», que abre WhatsApp con el lote y la forma de pago escritos. Se publica con el tour en tours.mozari.app/<tour>/landing (estudio/landing.html, una página ligera); el servidor la quita al publicar si el dueño no tiene la función. Revisión completa 105/105.
- 2026-11-15: Landing: fuera el tablero de cuadritos (Amar: «no me gustó lo de los cuadritos… mejor que se vea un master plan»). Ahora la sección de lotes muestra la imagen del plano maestro (tarjeta nueva «Plano maestro» en el editor; se amplía a pantalla completa con dos dedos, rueda o botones), un resumen de disponibles/apartados/vendidos y dos listas, Manzana y Lote (con su estado), que llenan la ficha, la calculadora y el WhatsApp. Plantilla «Propiedad»: solo el plano. Proyecto muestra «Encino Alto» (todo inventado: render 3D, marca, logo y plano) armado en local para enseñar el resultado. Revisión 105/105.
- 2026-11-16: Landing, plantilla «Propiedad o casa» con precio (Amar: «una casa en venta, tour interior y con floorplan en lugar de master plan»). En Publicar → Landing la plantilla Propiedad pide precio, m² de construcción y de terreno, y usa las mismas formas de pago y enganche. La landing muestra el plano de la casa (se amplía con los dedos) junto a una ficha con el precio y la calculadora; el WhatsApp dice «me interesa <casa>, a N mensualidades…». En una casa la ubicación usa la portada (la cara de abajo de la esfera sería el piso). Proyecto muestra «Casa Nogal» (render 3D propio de interiores, marca y plano arquitectónico). Revisión 105/105.
- 2026-11-16: Transiciones inmersivas (Laboratorio «transiciones», nace Solo yo; Amar: «se ve como que se dobla la página… que todo el tour se precargue desde antes»). Causa: en celular se tomaba una foto plana de la vista y se agrandaba encima de la esfera nueva (dos perspectivas a la vez). Ahora, en celular y en compu, la vista gira hacia el punto y avanza, y las dos esferas se funden en vivo con un solo movimiento (la anterior sigue acercándose y la nueva termina de llegar). Antes de abrir, el tour precarga el nivel ligero de todas sus esferas (hasta 24, máximo 25 s) con una foto de portada, el nombre y el avance; con la pantalla de carga de la marca, la foto va detrás de su logo.
- 2026-11-16: Tutorial en video (Laboratorio «tutorial-video», nace Solo yo). Tarjeta «Tutorial paso a paso» en Mis Tours y en Panoramas mientras el tour no tiene esferas; abre el video de Loom (se ve menos informal que YouTube) dentro de Mozari, con aviso de que se grabó antes de las últimas actualizaciones. Revisión 107/107.
- 2026-11-16: Panel de dueño: los tours publicados se separan por el plan de la cuenta (Desarrollos, Pro, Gratis y los tuyos). En Cuentas, el conteo dice cuántos publicó cada plan y al tocarlo abre su lista en «Tours en la web», que ahora tiene un botón por plan con su número. Revisión 107/107.
- 2026-11-16: Portadas del sitio (Amar: «agregar fotos de portada nuevas para que se intercalen», sin quitar las de antes): entre las esferas del inicio salen 3 fotos (cámara 360, operador y dron) que se acercan despacio, y se suman 2 desarrollos con lotes (fotos 360 de Mozari de su carpeta marca/portadas). Las fotos se piden cuando les toca (en celular la versión ligera) y los puntos para elegir pasan arriba a la izquierda (en celular, sobre la esfera) para no encimarse con la tarjeta.
- 2026-11-16: Botón para descargar un PDF (Laboratorio «descarga-pdf», nace Solo yo; pedido de David): Interfaz → Descargar PDF sube el plano, brochure o ficha de venta (hasta 25 MB, archivos/descarga-….pdf) y el tour lo muestra junto al botón de contacto en las 4 plantillas; en celular solo el ícono (con texto en Desarrollo y Brújula). Viaja en el .zip. El servidor lo apaga al publicar si el dueño no tiene la función.
- 2026-11-16: Panel de dueño → Estadísticas (pedido de Amar): visitas de los tours de los usuarios (sin los suyos) en 7/30/90 días, por día, por plan, desde celular, tiempo típico, cuántos tocan contacto, de dónde llegan, países y ciudades, y los tours con más visitas con su detalle (esferas más vistas y origen). Las visitas son exactas (lista de stats/); lo demás sale de una muestra pareja de hasta 300 visitas. Revisión 110/110.
- 2026-11-17: Lanzamiento a todos preparado (Amar: «activar lo que tenemos en laboratorio para todas las cuentas… los de plan gratuito sí van a poder usarlo, pero con marca de agua»; el Laboratorio como pestaña sigue siendo solo del dueño). La landing en cuenta de prueba (o Pro con lotes) sale con la marca de agua y «Hecho con Mozari», igual que su tour; con licencia sale limpia. En el editor se avisa.
- 2026-11-17: Ícono de la pestaña en las licencias (Amar: «que no haya rastros de Mozari en los planes pagados»): Interfaz → Ícono de la pestaña (se recorta cuadrado a 256 px). En el tour y su landing, con licencia, sale el ícono del cliente o uno neutro (esfera de líneas), nunca el de Mozari; viaja en el .zip. En la cuenta de prueba se queda el de Mozari.
- 2026-11-17: Animaciones de uso en los mini tutoriales nuevos (Amar: «recuerda ponerle animaciones de uso a las nuevas funciones»): landing, transiciones, bienvenida, botón de PDF e ícono de la pestaña.
- 2026-11-17: Cotización tentativa en «Contrata tu tour 360» (pedido de Amar): al enviar, si es «Terreno o desarrollo con lotes» (ahora pide cuántos lotes), el cliente ve al instante una cotización membretada Mozari (negro, lima, Poppins) con folio MZ-AAMMDD-XXXX, fecha, sus datos, dron $3,500 + armado $3,000 + $20 por lote, total entre $8,000 y $25,000 + IVA (viáticos aparte), anticipo 50% y contraentrega 50% con sus montos, la invitación a la junta de revisión, valoración y planeación (ahí se confirma el costo final), entrega esta misma semana y vigencia de 7 días. Botón «Seguir con el encargado de producción» (wa.me/524777217228 con folio, nombre, ubicación, lotes y total) y «Guardar como imagen» (PNG dibujado en la página; en celular, compartir). Si no es terreno: sin precio, «te enviamos tu cotización en minutos» y el mismo WhatsApp. Tarifas, tope, anticipo, vigencia y WhatsApp se cambian en Panel de dueño → Solicitudes de tour (config/cotizacion.json). El correo al dueño y al cliente traen la misma cotización. Nunca hay tabla pública de precios. Revisión 111/111.
- 2026-11-17: Norte de la brújula (usuarios del diseño Brújula, por Amar: «que el norte sí apunte hacia el norte… que podamos girar nosotros la brújula y que ahí se quede»). Interfaz → Brújula de orientación → «Norte de la brújula»: se gira con la barra o se mira hacia el norte y se toca «Aquí es el norte»; se guarda en cada esfera (escena.norte, en grados) o en todas con un botón, y el tour publicado cuenta los grados desde ahí. Con su mini tutorial animado.
- 2026-11-17: Laboratorio abierto a todos (pedido de Amar): planos, narración, tipografías, landing, bienvenida, tutorial en video, botón de PDF, transiciones, acabado, fotos de ejemplo, link en Mis Tours y cotas pasaron a «todos» desde el Panel de dueño (la pestaña Laboratorio sigue siendo solo suya; «Disponibilidad desde el celular» sigue para Desarrollos). Aviso al entrar y correo «Nuevo: la landing de tu desarrollo» con imagen y los dos ejemplos (Encino Alto y Casa Nogal); los links del texto de una novedad ya se pueden tocar en el correo y en el aviso. Los correos masivos siguen por tandas (tope diario de Cloudflare), sin pedir aumento. Revisión 113/113.
- 2026-11-17: Ventana «Mejora» (pedido de Amar: «una nueva ventana hasta arriba, junto a Mis Tours, que se llame Mejora… que ahí estén todas las herramientas de edición de las esferas»). Laboratorio «mejora», nace Solo yo, solo compu. Dos herramientas: (1) Ajustes de imagen por esfera (brillo, contraste, saturación, sombras, altas luces, temperatura, detalle) con vista en vivo, «aplicar a todas» y «volver a la original»; (2) Quitar el tripié sobre el piso visto desde arriba, con Corrector puntual y Tampón de clonar (Alt/Option + clic elige de dónde copiar), deshacer/rehacer y antes/después. Sin IA generativa, por decisión de Amar («si va a fallar, mejor tampón y corrector»): el corrector rellena con piso parecido de alrededor, parche por parche y de grueso a fino (tipo PatchMatch); en líneas rectas o dibujos se termina con el tampón. La esfera original nunca se toca: lo editado se guarda aparte (escenas/<id>/ret<N>/ y aj<M>/) y el visor lo pide con el prefijo e<N>-<M>/; el .zip sale ya editado y sin esas carpetas. Aquí irá después el cosedor de esferas de dron.
- 2026-11-17: Ajustes de imagen en vivo, como Lightroom (Amar: «aplicar a la esfera se tarda muchísimo… en Lightroom lo haces muy rápido»). Causa: «Aplicar» rehacía y subía todas las piezas de la esfera (cientos). Ahora solo se guardan los números de las barras en escena.json («ajustes») y la tarjeta de video los pinta al mostrar la esfera, en el estudio, en el tour publicado y en el .zip: «Aplicar» y «Aplicar a todas» quedan al instante y la foto original no se toca. Se hace colando un sombreador propio en el visor (Marzipano) desde el programa, sin tocar la librería: con todo en 0 pinta igual que antes; da lo mismo que la cuenta anterior (diferencia de 0 a 1 nivel; el «detalle» es un enfoque de 4 vecinos). Las esferas que ya traían ajustes horneados (carpeta aj<M>/, de la primera versión) se siguen viendo igual y pasan al modo nuevo la siguiente vez que se guardan. La foto 360 que se descarga lleva los ajustes (misma cuenta, en la compu). Las miniaturas de las listas siguen siendo las de la foto original.
- 2026-11-17: «Borrar objetos» en cualquier parte de la esfera (Amar: «quedó perfecto lo de quitar el tripié, pero se abre solo el piso… poder borrar algo que no esté en el piso»). En Mejora: se gira la esfera hasta dejar al centro lo que estorba y «Borrar algo de esta vista» abre esa parte como foto plana (70° de la esfera, con su nitidez) con las mismas herramientas: corrector puntual y tampón de clonar. Al guardar, solo lo pintado (con orilla suave) se regresa a las caras de la esfera que toca. Para eso los retoques ahora se guardan por cara: escena.json lleva «ret» = { cara: [carpeta, rango de piezas grandes] } y el visor pide e<cara><carpeta>…-<ajuste>/ (ej. ed1f2r2-0/); el piso de la primera versión («retoque: N», link e<N>-…) se sigue sirviendo igual. Cada guardado va a una carpeta nueva ret<N>/ con las piezas que cambiaron de esas caras (y las que esa cara ya traía retocadas), sus niveles chicos y la vista previa; las carpetas que ya nadie usa se borran. «Restaurar original» quita todos los retoques de la esfera y pide confirmar con un segundo clic. Al guardar, Mejora se queda viendo hacia donde estaba. La pestaña Mejora no sale en el celular (es edición de compu y la ventana no cabe). La página del tour descargable (.zip) ya pesa un poco más de 1 MB: se subió el tope de esa prueba a 1.2 MB.

- **18 nov 2026 · Landing: país del WhatsApp.** Reporte de Javier (Colombia): todo número salía con +52. En Contacto ahora se elige el país (México por omisión; «Otro país» = se escribe con su lada; Argentina lleva el 9 de los celulares). La prueba de «Foto 360 en cuenta de prueba» ya no depende del día en que corre.
- **18 nov 2026 · Ubicación en satélite (Laboratorio «ubicacion», nace Solo yo).** Media → Ubicación: se sube el KMZ o KML del desarrollo, se lee en el navegador y se revisa en palabras simples (ubicación, contorno, lotes, lotes sin nombre, calles / áreas verdes / amenidades, líneas sueltas ignoradas). Mensaje claro para archivo vacío, dañado, que no es KMZ, sin coordenadas, de puras líneas o en UTM. Guía «Cómo debe venir tu KMZ» con «Copiar instrucciones para mi ingeniero» y «Mandar por WhatsApp». El plano ya limpio se guarda en `archivos/ubicacion-*.json` (el anterior no se borra: el tour publicado lo sigue usando hasta volver a publicar). El mapa es otra página (`estudio/mapa.html`, con MapLibre GL JS 4.7.1 servido desde `/lib`, licencia BSD): en el estudio va en un marco y publicado vive en `/<tour>/mapa`. Números de lote solo al acercar (lienzo encima del mapa), manzanas a media distancia, el contorno late al mover el mapa, «Cómo llegar» y «Amarrar al satélite» con 1 o 2 puntos (mover, o mover + girar + tamaño). De lejos el dibujo se simplifica (sin orillas de lote) y en pantallas x3 se pinta a x2: probado con 5,000 lotes.
- **Satélite: Esri (ArcGIS Location Platform).** 2 millones de mosaicos gratis al mes, permite uso comercial y la cuenta va SIN forma de pago: si un mes se acaban, el satélite se apaga solo (el plano se sigue viendo sobre fondo oscuro) y nunca cobra. La llave la pega el dueño en Panel de dueño → Laboratorio → Ubicación (se guarda en `config/mapa.json`; al estudio se le da por `api/mapa` y al tour publicado en la página). Se descartaron Google Maps (de pago, sin tope duro) y MapTiler gratis (no permite uso comercial).
- **Revisión del 18 nov (115 pruebas):** 114 pasaron en la corrida completa; «Imagen en 3D» falló por la captura de pantalla de la máquina de pruebas (no por Mozari) y repetida sola pasó.

- **18 nov 2026 · Voz del tour, con guion (Laboratorio «voz-ia», nace Solo yo).** Amar hacía la narración en tres programas (guion en un chat, voz en ElevenLabs, mezcla en un editor). La primera versión hacía una voz por esfera en Media → Audios; Amar: «está súper escondida… debe de estar en Interfaz y que no se reproduzca en cada esfera, que se reproduzca en el tour general». Quedó en Interfaz → «Voz del tour», arriba (justo después de la plantilla): dices de qué quieres hablar (o nada), Mozari escribe el guion (15 s, 30 s o 1 min; hasta 1,200 letras), eliges la voz y queda como la voz de todo el recorrido (`proyecto.vozTour`). Suena cuando el tour empieza (o con el primer toque), NO se corta al cambiar de esfera, una vez por visita y su pastilla queda para volver a oírla; la música baja mientras habla y los subtítulos pasan por frases. También se puede subir un audio propio. Las notas de trabajo (`vozTour.ia`) no se publican. La presentación automática no espera a la voz del tour. Las narraciones por esfera de Media → Audios siguen igual.
- **Con qué:** el guion con la IA de Cloudflare (Workers AI, `env.AI`; gpt-oss-120b y, de respaldo, llama-3.3-70b; un guion gasta unas 30 unidades y las primeras 10,000 del día no cuestan). La voz con ElevenLabs por dentro (`ELEVENLABS_KEY`, secreto del Worker): de 4 a 8 centavos de dólar por 1,000 letras según el modelo. Qué voces y qué modelo se ofrecen lo elige el dueño en Panel de dueño → Laboratorio (`config/voz.json`). Se descartó la voz de Cloudflare (precio parecido y menos natural en español).
- **Sin sorpresas:** letras de voz al mes por plan (Pro 15,000, Desarrollos 40,000, cuenta de prueba 0; unas 900 letras = 1 minuto), tope de todo Mozari de 400,000 letras al mes, y la cuenta de ElevenLabs sin recarga automática (si se acaba el saldo, se pausa y Mozari avisa que por ahora no hay voces).
- **Pruebas:** en desarrollo (`wrangler dev --local`, DEV sin llave) no se llama a ningún proveedor: sale un guion y un tono de prueba. Falta validar con la llave real la lista de voces y modelos de la cuenta y la primera voz generada.
- **18 nov 2026 · Landing en la moneda del tour.** Reporte de Jesús (Perú, Desarrollos): su landing salía con «$» aunque su tour estaba en soles. La landing usa la moneda de Fichas técnicas (S/ soles, US$ dólares, € euros, Q, ₡, Bs; los pesos siguen con $).
- **Revisión del 18 nov (116 pruebas):** 116 de 116.

## 18 nov 2026 · Transición «avance» (como el video de referencia de Amar) y llave de ElevenLabs

- **Transición entre esferas, nueva** (Laboratorio «transiciones», solo yo). Amar mandó un video de otro tour suyo:
  «analiza cuadro por cuadro estas transiciones… se siente súper fluida e inmersiva». Medido en el video (30 cuadros
  por segundo, 5 transiciones): es UN solo movimiento de ~0.8 s; la esfera de salida se acerca acelerando (1× → ~1.5×
  en 0.33 s) hacia el punto tocado, a la altura del horizonte; el fundido dura ~0.17 s y cae cuando más rápido se va;
  la esfera nueva entra más abierta (~0.73×) y llega frenando en ~0.47 s. Antes Mozari giraba primero (470 ms),
  se detenía y fundía despacio (860 ms): 1.33 s y se sentía en dos tiempos.
  Ahora `viajarInmersivo` hace eso mismo en vivo, en compu y celular. Para no esperar al cambio, la esfera siguiente
  entra con su nivel ligero (`precarga.ligera`) y la nitidez llega después.
- **Sin ajustes en Interfaz.** Se había puesto un grupo «Transición entre esferas» (Avance/Fundido y velocidad).
  Amar: «no se necesita que se modifique en la interfaz, solo emular algo similar». Se quitó.
- `window.__transLog` y `window.__transLento` existen solo para la revisión y para grabarla en cámara lenta.
- **Llave de ElevenLabs puesta** (secreto `ELEVENLABS_KEY` del Worker mozari-estudio; la creó y la pegó Amar).
  La llave solo puede: texto a voz, leer voces, modelos y usuario. Tope de la llave: 100,000 créditos por periodo,
  de los 300,000 de su plan Creator (para que Mozari no se coma los créditos de sus videos). Por eso
  `VOZ_TOPE_MES` baja de 400,000 a 90,000: Mozari avisa antes de que la llave se quede sin créditos.
- **Voces en español primero** en «Voces que ofrece Mozari» (primero las de su cuenta, luego las de catálogo, al final
  las de otros idiomas). El nombre sale corto («Eduardo», no «[Suspense] Eduardo - Mexican Spanish») y la descripción
  en español y hablando de la voz («Voz de hombre · mexicana · adulta · casual»); `tonoEs` en nube/voces.js.
- **Respaldo de modelo**: si el modelo elegido no acepta el pedido (400/422), la voz sale con `eleven_multilingual_v2`
  antes de fallarle al usuario. Su cuenta ya trae modelos nuevos (v4, v4 turbo, v3) que no se han probado aquí.
- **Guion más apegado a las notas**: en la prueba real el modelo inventó una frase y enumeró los espacios. Ahora los
  espacios van «solo como contexto» (máximo 8), no se enumeran, y cada dato tiene que estar en las notas.

## 19 nov 2026 · «Sonido del tour» (música y voz en una ventana), voz literal, 2 voces por tour y vista previa en celular

- **Una sola ventana para el sonido** (Laboratorio «voz-ia», solo yo). Amar: «si vas a modificar música y voz, todo
  tiene que vivir en una misma ventana… yo los audios que hago son con música y voz, y quisiera que no tengamos lío
  con eso». Interfaz → «Sonido del tour» abre la ventana con 1) Música (tu canción y su volumen), 2) Voz y
  3) «Escuchar cómo queda» (la música al 20 % mientras la voz habla, igual que en el tour), más «Repetir» y
  «Preguntar al abrir». Para quien tiene la función, Proyecto → Música solo es la puerta a esa misma ventana
  (las cuentas sin la función siguen viendo Música como siempre).
- **La voz lee tal cual.** Amar: «la IA interpreta lo que queremos decir y ya te genera otro guion. Eso está de más…
  que únicamente le des el texto literalmente». Se quitó el guion automático: la ruta `voz/guion`, la prueba del
  panel y la IA de Cloudflare (`ai` en wrangler.jsonc). Solo se conserva decir las abreviaturas («Mz 5» → «manzana 5»).
- **2 voces por tour al mes** (`VOZ_POR_TOUR`), contadas en `cuentas/<uid>/voz.json → tours`. Amar: «una o dos
  posibles intentos de voz por desarrollo, porque van a probar las voces». Las muestras (▶) no gastan. El dueño no
  tiene límite. La tercera responde 429 y la ventana ofrece subir audio propio.
- **Letras por plan**: Pro 5,000 y Desarrollos 12,000 al mes (antes 15,000 y 40,000). Motivo: el plan Creator de
  ElevenLabs de Amar da 100,000 créditos al mes (los 300,000 que se veían eran lo acumulado) y Mozari se detiene en 90,000.
- **Vista previa en celular** (Laboratorio «previa-celular», solo yo; reporte de Emanuel: «en el botón de vista
  previa, que se pueda seleccionar 16:9 y 9:16, para revisar con el audio y todo completo»). Botón con un teléfono
  junto a «Vista previa»: el tour abre dentro de un celular de 390×844 (escalado a la pantalla), con la interfaz
  vertical y todo sonando. Arriba se cambia a «Compu 16:9». Con su mini tutorial.
- **Pendiente conocido**: en iPhone la música no puede bajar de volumen (iOS no deja), así que se pausa mientras
  la voz habla. Se puede resolver con Web Audio; hay que probarlo en un iPhone real antes de subirlo.
- Las pruebas de siempre usan `mz-musica-clasica` para seguir viendo Música en Proyecto.

## 19 nov 2026 · Licencias de alumnos (regalo por 1 año), clases de licencia en el panel, Excel y panel rápido

- **Regalo por 1 año.** Amar: «tengo una generación del curso que le voy a regalar la licencia durante un año».
  En Panel de dueño → Links de regalo hay «La licencia dura: Para siempre | 1 año» (`meses: 12` en el cupón).
  Al canjearlo, la orden va con periodo «anio» y la cuenta queda con `vence` a 12 meses; al vencer vuelve a prueba
  (sus tours no se borran). Si ya tenía otra licencia para siempre (Pro), se guarda en `planAntes` y regresa a ella.
- **De quién es cada regalo.** La nota del link («Alumnos nov 2026») viaja a la orden y al historial de pagos de la
  cuenta (`pagos[].nota`). Los regalos de antes toman la nota de su link la primera vez que el panel los lee.
- **Clases de licencia en Cuentas** (`licenciaDe`): Pagada (pagó una licencia), De regalo (entró con link de regalo),
  Cortesía (el dueño le puso el plan a mano) y De prueba (sin licencia o vencida). Fila de filtros con su número y
  la línea «De regalo: N grupo… No cuentan como venta». Amar: «necesito identificar esas licencias gratuitas para
  que no se sumen en el Excel y no tenga un error de matemática».
- **Descargar Excel** (`excelCuentas`): hoja «Resumen» (cuentas y cobrado por clase de licencia y plan; total) y hoja
  «Cuentas» (una fila por cuenta con su clase, de quién es el regalo, lo pagado en MXN y USD, vence, tours).
- **Panel de dueño rápido.** Con 531 cuentas tardaba 20 s y a veces fallaba («No se pudieron leer las cuentas»):
  leía perfil y sesiones de todas en cada visita, más de 1,000 lecturas (el tope de una petición). Ahora guarda un
  resumen por cuenta en `config/cuentas-panel.json` y solo relee las que cambiaron (por su etag). Si faltan muchas,
  lee 350 por petición y responde `faltan`; el panel vuelve a pedir hasta tenerlas todas.

## 19 nov 2026 · Botón «Regalar» en Cuentas (licencia de regalo a mano, con grupo y vigencia)

- Ya en producción se vio que 5 de las 6 «Cortesía» eran cuentas creadas ese día: alumnos a los que Amar les puso el
  plan a mano. Quedaban para siempre y sin saber de qué curso eran.
- En cada fila de Cuentas hay «Regalar»: abre «Licencia de regalo» con Plan (Desarrollos | Pro), «La licencia dura»
  (1 año desde hoy | Para siempre) y «De quién es» (el curso o grupo; recuerda el último y sugiere los que ya hay).
  `PUT api/admin/cuentas/<uid> { regalo: { plan, meses, nota } }`: pone el plan y su `vence`, quita `cortesia` y deja
  en `pagos` un regalo en cero con su nota, para que el panel y el Excel lo cuenten como «De regalo» y no como venta.
- Si la cuenta ya tenía otra licencia para siempre, se guarda en `planAntes` y la fila dice «vence el… y regresa a Pro».
- Si después el dueño le cambia el plan a mano, vuelve a ser «Cortesía» (la marca `cortesia` manda sobre un regalo anterior).

## 19 nov 2026 · Rótulo corto y grande en los lotes («L09 / M5»)

- Amar, con una foto de referencia de otro tour: «reducir el que diga Lote a nada más que diga L y el número… se ve
  muy tedioso de leer todo porque son letras muy pequeñas. Y así aumentar el tamaño y el centrado del número».
- Laboratorio «rotulo-corto» (solo yo). Panoramas → Fichas técnicas → «Rótulo en la esfera: Completo | Corto y
  grande» (`proyecto.rotuloCorto`, vale para todo el tour; solo se publica si el dueño tiene la función).
- Corto: dos renglones del mismo tamaño, «L09» (inicial de «Lote» + número, con cero adelante del 1 al 9) y «M5»
  (la abreviatura de la manzana). Sin superficie: esa sigue en la ficha. Los deptos de un edificio no cambian.
- Más grande sin tocar la regla de ajuste: el rótulo sigue ocupando el mismo ancho del lote (tamaño 0.6), pero con
  3 letras en vez de 11 la letra sale 2 a 3 veces más grande. Medido en la prueba: de 7.1 a 16.5 px por letra.
- Centrado: el rótulo completo va en el centro del terreno, que por la perspectiva se ve cargado hacia el fondo del
  lote. El corto va en el centro de lo que se VE del lote desde la esfera (el promedio de las direcciones de sus
  esquinas). Medido: de 43.8 px a 4.9 px del centro de la figura.
- Aplica al rótulo planchado (compu), al de celular (SVG), al «siempre de frente» («L09 · M5») y a la foto 360 con lotes.

## 20 nov 2026 · Los anuncios mandan a mozari.app (no a WhatsApp) y se mide qué anuncio deja cuentas y ventas

- Amar: «Siento que las campañas están inútiles… es inútil que te lleve a un WhatsApp si ya pueden ir directo a la
  plataforma. Yo qué les voy a decir en el WhatsApp». «Que directo vayan a la landing page y ahí vean la plataforma».
- Lo que había: campaña «Mozari - Video Jales» de clic a WhatsApp, $1,890 MXN, 610 conversaciones ($3.10 c/u) y
  ninguna forma de saber si alguna terminó en cuenta. Se apagó el 20 nov.
- De 552 cuentas: 232 se crearon en el celular (19 % hizo un tour, 6 pagaron) y 270 en la compu (67 % hizo un tour,
  19 pagaron). El anuncio llega casi siempre al celular, dentro de Instagram o Facebook, donde Google no deja entrar.
- Portada en el celular: en vez de «Entrar con Google» pide solo el correo («Se usa en la compu. ¿A qué correo te
  mandamos el link?»). El campo y el botón se ven sin deslizar (la esfera baja de 50 a 36 % de la pantalla).
  «Entrar con Google» sigue abajo, como link. En la compu la portada no cambia.
- `POST /prospecto` (público): guarda `prospectos/<id>.json` (id = huella del correo) y manda «Tu link para abrir
  Mozari en la compu» con el link `/?p=<id>`. Protecciones, porque es una puerta pública que manda correos: 4 pedidos
  por conexión al día, un correo por dirección cada 24 h, 80 al día en total (más los topes de siempre), campo
  trampa para robots, solo desde la propia página, y respeta a quien se dio de baja. Lo que no cabe en el día sale
  en la siguiente hora con lugar (hasta 3 días).
- Origen: quien llega con `utm_source / utm_medium / utm_campaign / utm_content` o `fbclid`, o desde otra página,
  queda anotado en una cookie propia de 30 días (`mz_origen`). Un link de campaña pisa al anterior; una visita sin
  campaña no pisa a una campaña. Al crear la cuenta se guarda en su perfil (`origen`). Si dejó su correo en el
  celular, la cuenta hereda ese origen por su correo o por el link que abrió (`origen.correo = true`).
- Panel de dueño → Cuentas → «Anuncios y campañas»: por cada campaña, correos que dejaron, cuentas, cuántas hicieron
  tour, cuántas pagaron y cuánto se cobró. «Entraron directo» cuenta las cuentas sin link desde el 20 nov.
- Aviso de privacidad: antes decía «no usamos cookies de publicidad ni de rastreo». Ahora dice la verdad: una cookie
  propia de medición (30 días) que anota de qué anuncio o página llegaste, que no se comparte, y el correo que se
  deja en la portada solo para mandar el link. Fecha del aviso: 20 nov 2026.
- Los links cortos (/planes, /precios) ya no pierden la campaña al redirigir.
- Falta (siguiente bloque): avisarle a Meta cada cuenta creada para que el anuncio se optimice a registros, no a
  clics. Necesita una llave de Meta que pega Amar y otra línea en el aviso de privacidad.

## 20 nov 2026 · Campaña web prendida y lista de correos en el Panel

- Campaña nueva en Meta: «Mozari - Web - Video Jales», tráfico a mozari.app optimizado a visitas a la página, tope
  total $2,000 MXN ($1,000 Latinoamérica + $1,000 California, Arizona, Nuevo México y Texas en español), del 20 al
  25 nov. Mismo video; texto sin WhatsApp y sin precio. Links con `utm_campaign={{campaign.name}}` y
  `utm_content={{ad.name}}`. Cupo de cuentas: de 600 a 1,000 (OK de Amar).
- Amar: «antes yo medía por la gente que me mandaba mensaje, ¿ahora cómo puedo medir que está funcionando?… ¿cuáles
  correos y dónde lo veo?». El Panel solo daba el número de correos por anuncio.
- Panel de dueño → Cuentas → «Anuncios y campañas» → botón «Ver los correos (N)»: la lista de quién dejó su correo
  desde el celular, con fecha, anuncio, país y si ya creó su cuenta. «Copiar correos» los copia todos.
- `GET api/admin/origenes?correos=1` (solo dueño): los 300 más recientes. La dirección y el país van ahora también
  en los datos del archivo del prospecto, para no abrir cada uno; los anteriores se leen uno por uno.
- La lista avisa: «Dejaron su correo solo para recibir el link de Mozari. No los uses para envíos masivos» (es lo
  que dice el aviso de privacidad).
- «BETA» junto al logo se queda igual para todos (decisión de Amar: Mozari sigue en beta). Se descartó cambiarlo
  por la licencia en las cuentas de pago.

## 21 nov 2026 · La campaña web no trae cuentas; la de WhatsApp sí las traía

- A las 19 horas de prendida, «Mozari - Web - Video Jales» llevaba $319 MXN, 424 visitas a la página, 1 correo (de
  Bolivia) y 0 cuentas. Amar: «está medio floja o siento que no tiene el mismo resultado».
- Por país (grupo Latinoamérica, $131): Bolivia $29 y Nicaragua $27 (la mitad de las visitas); México $1.83 y 71
  impresiones. Con objetivo «visitas a la página», Meta se va al clic más barato. Cuentas que han pagado por país:
  MX 7, CO 6, PE 5, HN 2, GT 2, EC 2, AR 2, SV 1, CR 1; Bolivia 0 de 35 cuentas, Nicaragua 0 de 3.
- Corregido con OK de Amar: el grupo «Latinoamerica» pasa a llamarse «México» y solo pauta México (mismo tope de
  $1,000); «EEUU frontera» queda en pausa ($186 gastados, 47 visitas a $3.96, 0 correos). Los 6 borradores viejos
  siguen sin publicar.
- Lo que no se había mirado el 20 nov: cuentas nuevas por día contra el gasto de la campaña de WhatsApp
  («Mozari - Video Jales», 10–20 nov, $1,970, 649 conversaciones). Del 11 al 19 nov entraron 315 cuentas (35 al día)
  con $204 diarios: menos de $10 por cuenta, y 7 de esas cuentas ya pagaron. El 21 nov, sin WhatsApp y con la portada
  del celular pidiendo correo, 0 cuentas hasta las 11 am.
- Causa: desde WhatsApp el link se abre en el navegador del celular y Google deja entrar de un toque. Desde el
  anuncio a la web la página se abre dentro de Facebook o Instagram, donde Google no deja entrar, y hay que
  escribir el correo.
- Con OK de Amar se volvió a prender la campaña de WhatsApp «Mozari - Video Jales (oculto)»: tope total de $2,000 a
  $2,780 (unos $810 nuevos) y su conjunto hasta el 25 nov. Mismo video, texto y países que antes.
- Meta no dejaba publicarla: «Necesitas una cuenta de WhatsApp Business…» (#2923012). El número sí es WhatsApp
  Business y está en el portafolio R360, pero la cuenta de anuncios era personal y no estaba en ese portafolio. Con OK
  de Amar, el portafolio R360 pidió acceso a la cuenta de anuncios (rol «Administrar campañas»; se aprobó solo). La
  cuenta sigue siendo de Amar. Las campañas viejas siguen corriendo sin esto; la regla aplica al volver a publicar.
- Pendiente de Amar: el anuncio y el saludo de WhatsApp dicen «Licencia de un solo pago» y «30% de descuento» (su regla
  dice no poner precio). Se dejó igual porque así funcionaba; se quita si él lo pide.
- Portada en el celular (escaparate): «Entrar con Google» vuelve al frente, a todo lo ancho y sin deslizar; debajo,
  «Mándame el link a mi correo» abre el campo del correo (lo del 20 nov queda como opción). Los demás botones de la
  página vuelven a ir a «Entrar con Google».
- Desde Instagram o Facebook, «Entrar con Google» lleva a /entrar, que pide abrir Mozari en Safari o Chrome. Ese link
  ahora se lleva el anuncio (utm_… y fbclid, tomados de la cookie de la visita) y /entrar, ya en Safari o Chrome, lo
  anota en la cookie de allá antes de ir a Google. Así la cuenta sigue contando para su anuncio en el Panel.

## 21 nov 2026 · Link de disponibilidad para el cliente (para todos; limpio con Desarrollos)

- Amar: «a un tour de terrenos con lotes, poder mandarle algo a mi cliente para que el cliente literalmente pueda tener
  una herramienta donde él solito modifique su disponibilidad».
- Amar: «esta herramienta solo es exclusiva para desarrollos pero que todos puedan usarla con marca de agua si no está
  en desarrollos», y que salga como actualización para todos con su animación de uso.
- Publicar → «Link para tu cliente» (Laboratorio «link-cliente», en un tour con lotes, cualquier licencia): «Crear link»,
  «Copiar», «Mandar por WhatsApp», «Quitar link» y «Lo que cambió tu cliente» (los últimos 5). Mini tutorial la
  primera vez.
- El cliente abre mozari.app/disponibilidad/<link> en su celular o compu, sin cuenta: ve los lotes del tour (resumen
  por estado, filtro por manzana, buscador por número), toca uno y elige Disponible, Apartado, Vendido o los estados
  propios del tour. Cambia el borrador y el tour publicado al momento, igual que «Disponibilidad desde el celular».
  El estudio abierto en la compu no lo regresa y avisa «Tu cliente cambió la disponibilidad».
- Con el link solo se cambia el estado de los lotes de ESE tour: no abre la API del estudio, no acepta cambios desde
  otra página ni estados que no existen, máximo 300 cambios por hora. Crear uno nuevo o quitarlo deja sin efecto el
  anterior al momento. Si se apaga en el Laboratorio, el link queda en pausa (no se borra).
- Con Desarrollos la página del cliente sale limpia. Sin Desarrollos (Pro o cuenta de prueba) lleva la marca de agua
  «Creado por Mozari» en mosaico (no estorba para tocar) y el pie «Creado por Mozari · Haz el tuyo»; en el estudio se
  avisa con el botón «Obtener Desarrollos».
- Nace en el Laboratorio como todo lo nuevo; con el push se pone en «Todos» desde el Panel y sale la actualización con
  su video de uso (crear el link, mandarlo, el cliente marca Vendido, el tour cambia).
- Datos: tours/<id>/cliente.json (el link, para volver a copiarlo), clientes/<huella>.json (índice por SHA-256 del
  link), tours/<id>/cambios-cliente.json (últimos 100 cambios). Al borrar el tour se borra su índice.
- Revisión completa: 118 de 121. Las 3 que fallaron miden tiempos y no tocan esto (tutorial de estadísticas en Pro,
  plano con radar, mapa de 5,000 lotes en el celular); el servidor de pruebas iba más cargado. Repetidas solas: pasaron.

## 22 nov 2026 · «Probar ahora» de la actualización abre el mini tutorial del link para el cliente

- Amar: «yo quiero que reciban una actualización cuando abran Mozari y que les muestres un mini tutorial de cómo
  funciona, que les mandes el link a tus clientes; como siempre con cada nueva actualización».
- Lo que faltaba: «Probar ahora» llevaba a Publicar, pero sin un tour abierto (Mis Tours) no pasaba nada, y en un tour
  sin lotes la caja del link no salía, así que tampoco su mini tutorial.
- Destino nuevo para las actualizaciones: «Publicar → Link para tu cliente (con su mini tutorial)». Con un tour
  abierto lleva a Publicar y muestra el mini tutorial junto al link; sin tour abierto lo muestra al centro y luego
  avisa «Abre un tour con lotes y entra a Publicar → Link para tu cliente». Sale aunque ya se haya visto.
- En Publicar la caja «Link para tu cliente» sale en cualquier tour (con su mini tutorial la primera vez); en uno sin
  lotes dice que funciona en tours con lotes y no deja crear el link.
- La actualización «Tu cliente marca sus lotes vendidos» (publicada el 22 nov con su animación de 13 s) se cambia a
  este destino después del push.
- Revisión completa: 121 de 121.

## 22 nov 2026 · La voz de ElevenLabs no salía: no había voces elegidas

- Amar: «no ha funcionado lo de 11 Labs». Causa: la llave sí servía (el catálogo respondía y el saldo iba en 8,556 de
  300,000), pero en config/voz.json no había ninguna voz elegida; sin voces, «Sonido del tour» decía que las voces no
  estaban disponibles. Nunca se había generado una voz real (pendiente desde el 18 nov).
- Se guardaron 7 voces en español, con el modelo eleven_multilingual_v2: Verónica, Daisy y Maya (mujer, latinas);
  Pablo, Alberto, Eduardo y Enrique (hombre, mexicanas). Se dejaron fuera su voz clonada («Amar Preciado») y «WANDA
  VIRTUAL»: son voces de personas y no se ofrecen a todos sin que él lo diga. Los nombres van solo con el nombre de pila.
- Probado en producción: una voz de 53 letras salió en 2 s (MP3 de 3.8 s) en el borrador Enza (el archivo quedó
  suelto, sin ponerse en el tour) y la ventana «Sonido del tour» ya muestra las 7 voces con su muestra.
- El Laboratorio «voz-ia» sigue en «Solo yo».
- Mismo día, con OK de Amar («todo lo que ya funciona de Eleven Labs ábrelo para todos… con la nueva actualización y su
  mini tutorial»): Laboratorio «voz-ia» pasa a «todos». Las cuentas de prueba ven la ventana y pueden subir su música y
  su propio audio, pero no crean voces (0 letras). Novedad «La música y la voz de tu tour, en una sola ventana»
  (mws47fwp195o, para todos, botón a Interfaz) con video hecho en canvas en el navegador (13.9 s). En iPhone la música
  sigue pausándose mientras habla la voz (pendiente conocido del 19 nov).

## 22 nov 2026 · Voz en inglés y español (Laboratorio «voz-idiomas», nace Solo yo)

- Amar: «que la voz venga en inglés y en español y que en tu interfaz puedas switchar el idioma… vamos a abrirlo
  únicamente para mi laboratorio».
- En «Sonido del tour», la parte de la voz trae «Español | Inglés». Cada idioma tiene su texto, su voz y su audio (se
  puede subir uno propio). La de inglés se guarda en proyecto.vozTour.en con la misma forma que la de español.
- Las voces elegidas en el panel dicen su idioma (config/voz.json → idioma "es" o "en"; las que no lo dicen son de
  español). Hasta 16 voces. Sin la función solo se ofrecen las de español y el servidor no deja crear voz en inglés.
  Una voz de inglés no lee en español ni al revés. El texto en inglés va tal cual (las abreviaturas «Mz»/«Lt» solo
  se cambian en español). Cada idioma cuenta sus 2 voces al mes por tour aparte (<tour>:en).
- En el tour, con las dos voces la pastilla de la voz trae ES | EN. Arranca en el idioma del navegador del visitante
  (inglés si su celular o compu está en inglés) y se recuerda en la pestaña. Al cambiar, la voz vuelve a empezar en el
  otro idioma con su subtítulo. La interfaz del tour (botones, ficha) sigue en español.
- Al publicar, la voz en inglés solo sale si su dueño tiene la función; lo de trabajo (ia) no se publica.
- Mini tutorial «Nuevo: la voz en inglés y español» en Interfaz.
- Pendiente después del push: elegir las voces en inglés en el panel (no antes: sin este código el idioma se perdía
  y saldrían como voces de español para todos).

## 22 nov 2026 · Lotes vendidos sin número ni ficha (Laboratorio «lotes-vendidos», nace Solo yo)

- Amar: «vendí 4 lotes… sigue apareciendo el número del lote 20, manzana 2… Si ya está en rojo, ya no quiero que salgan
  los números… ni la ficha técnica… ya no es clicable… quiero borrar los números pero no puedo… se borra toda la manzana».
- Causa: el rótulo y el clic se apagaban lote por lote (o la manzana entera, que se los quitaba a todos), y el número
  no es una pieza aparte que se pueda borrar.
- Ahora manda el estado: cada estado puede apagar «Muestran su número» (sinNumero: número, superficie y medidas) y
  «Se pueden tocar» (sinToque: ni ficha ni rollover). Vale para todos los lotes en ese estado, también los que se
  marquen después desde el celular o el link del cliente. De inicio ningún estado los apaga (los tours de siempre no
  cambian).
- Dónde: al tocar un lote, en Estado («Todos los lotes Vendido del tour»), y en Fichas técnicas → «Ya vendidos».
- Se aplica en loteDe (el rótulo y el rollover), en el clic del tour y en la Foto 360. Al publicar, sin la función
  los estados se publican sin estas opciones.
- Mini tutorial «Nuevo: lotes vendidos sin número ni ficha» al tocar un lote.

## 22 nov 2026 · Unir manzanas (Laboratorio «manzana-unir», nace Solo yo)

- Amar: «hay una manzana que tiene dobles lotes de enfrente y de atrás, pero en la esquina tiene lotes en vertical…
  hago dos manzanas… y cuando pongo manzana 1 no se fusionan… que las dos tengan la misma propiedad».
- En la manzana: «Unir con otra manzana». La otra queda como su parte 2: toma su número, su rótulo, el estilo de los
  lotes y el contorno, y la numeración sigue (parte 1: 1–11, parte 2: 12–21). Se guarda en manzana.union y
  manzana.parte. Cambiar lotes, «Primer número», el número de manzana, el rótulo, el estilo o el contorno de una
  cambia todas. «Que esta parte vaya primero» y «Separar esta parte». Ya no avisa que hay otra manzana con el mismo
  número si es su parte. En Capas cada parte dice «parte N».
- Solo en la misma esfera. Duplicar una manzana la deja sin unión; al pegar, las copias forman su propia unión.
- Mini tutorial «Nuevo: unir manzanas» en la manzana.

## 22 nov 2026 · Lotes disponibles transparentes (Laboratorio «lotes-vendidos»)

- Amar: «todos los lotes disponibles me gustaría que queden color transparente».
- Cada estado tiene una tercera opción: «Con color» (apagada = sinRelleno: el lote queda transparente, solo con su
  borde; al pasar el mouse se ilumina un poco si tiene rollover). En el panel del lote (Estado) y en Fichas técnicas →
  «Por estado» → «Transparentes». Vale para todos los lotes en ese estado. Sin la función no se publica.
- Voces en inglés elegidas después del push de 23d2db0: Sarah, Matilda y Bella (mujer), Eric, Brian y George (hombre);
  una voz real en inglés salió bien en producción.
- La revisión completa del 23d2db0 se detuvo en 76 pruebas, todas bien (Amar pidió esto antes de que terminara).

## 22 nov 2026 · La narración en el celular va chica y abajo

- Amar, con una captura de Vista del Tezal en su iPhone: «se encima en todo y es demasiado invasiva en su versión
  móvil». La pastilla iba arriba (top 92px) a todo lo ancho y tapaba la leyenda de los lotes, la brújula y «Repetir
  recorrido», con el subtítulo completo en 3 renglones.
- En el celular (.sk--v) ahora va abajo, justo encima de la barra de cada plantilla (150px; en Cine 200px, encima del
  número y el nombre de la esfera), más chica (botón de 30px, letra de 12px) y el subtítulo en 2 renglones como máximo.
- Prueba nueva: en las 5 plantillas, en un iPhone, la narración no tapa ningún botón, texto ni la leyenda y va en la
  mitad de abajo.

## 22 nov 2026 · Interfaz del tour en el celular: nada se encima

- Amar, con otra captura de Vista del Tezal (plantilla Brújula): la narración ya quedó bien abajo, «pero se encima todo
  lo demás»: el botón de música tapaba el nombre, «Repetir recorrido» tapaba la leyenda de los lotes y había un botón
  saliéndose de la pantalla.
- En el celular ya no salen − y + (se acerca con los dedos): libera la fila de botones de arriba.
- Brújula y Dock: el nombre ya no se mete bajo los botones. Brújula: «Repetir recorrido» va a la derecha, bajo la
  brújula. Interior: la fila de botones sube cuando el panel de abajo crece con «Repetir recorrido».
- La narración se acomoda sola justo encima de lo que la plantilla tenga abajo (título, barra, contacto, panel); se
  vuelve a medir cada segundo mientras suena, al cambiar de esfera y al girar el teléfono.
- Prueba nueva (reemplaza la del mediodía): en las 5 plantillas, en un iPhone, con el diseño de Vista del Tezal (logo,
  nombre largo, música, zoom, piloto, leyenda, contacto y narración), ningún botón o texto se encima con otro ni se sale
  de la pantalla.

## 22 nov 2026 · La narración en el celular deja aire arriba de la barra

- Amar: «cuando está activa, los textos tapan la interfaz de los nodos de abajo… súbele un poquito más… tómate tu
  tiempo y hazlo bien. Haz pruebas».
- Causa: la narración se acomodaba solo con lo que ya se veía. Lo que entra con transparencia (la barra al cargar, la
  etiqueta de los puntos de la ruta) no contaba, y fuera de la voz sonando no se volvía a medir.
- Ahora cuenta todo lo que ocupa lugar abajo aunque esté entrando, deja 16 px de aire (antes 10) y se vuelve a medir
  cada 1.2 s mientras la pastilla se ve (también en pausa o ya oída), al cambiar de esfera y al girar el teléfono.
- Prueba ampliada: 5 plantillas × 4 teléfonos (iPhone SE, iPhone 13, iPhone 15 Pro Max, Pixel 7) × antes, durante y
  después de la voz, con 4 esferas y el diseño de Vista del Tezal: nada se encima ni se sale de la pantalla y la
  narración queda al menos 10 px arriba de lo de abajo. Las cosas recortadas por un contenedor con scroll (la fila de
  esferas del Dock) se miden recortadas.
- WhatsApp: con OK de Amar se mandó a quienes escribieron «Hola, quiero info de Mozari» un 30% de descuento en Pro o
  Desarrollos con link personal de un solo uso (vence 29 nov). Se crearon 30 links (nota «WhatsApp «quiero info» 22
  nov»); Amar pidió parar para no saturar y solo se mandó uno (AL-85M2NV). Los otros 29 quedan sin usar y vencen solos.

## 22 nov 2026 · Equipo: trabajar un tour entre varios (Laboratorio «equipo», nace Solo yo)

- Amar: «¿hay forma de poder trabajar en equipo un tour que yo ya estoy trabajando?» y «ese socio no ha pagado su
  licencia: en trabajos compartidos sí puede editar con todas las funciones de mi licencia de Desarrollos, pero no puede
  crear más tours, solo si compra su licencia».
- Proyecto → General → «Equipo»: el dueño invita con su correo (hasta 5). La otra persona entra con su propia cuenta y
  el tour le sale en Mis Tours → «Compartidos contigo» (dice de quién es). Lo edita y publica con la licencia, el espacio
  y el Laboratorio del dueño; no puede borrarlo ni invitar a otros. Puede salir del equipo; el dueño la puede quitar.
- Sus propios tours van con su propia cuenta: en cuenta de prueba salen con marca de agua hasta que compre su licencia.
- Una sola persona edita a la vez: mientras el estudio tiene el tour abierto avisa «estoy editando» cada 25 s (vale
  75 s). Si otra persona del equipo ya lo tiene abierto, sale «Fulano está editando este tour» y solo ve: no se guarda
  nada, y el servidor rechaza sus cambios y su publicación (409). Cuando el otro cierra, se abre solo con sus cambios.
  En un tour sin equipo no cambia nada.
- Servidor: lo de un tour pasó a apiTour(dueño, miembro); tours/<id>/equipo.json, compartidos/<huella del correo>/<id>
  y tours/<id>/editando.json. Borrar el tour lo quita de «Compartidos contigo». Si el dueño pierde la función, su
  equipo deja de entrar.
- No se manda correo de invitación: el estudio le dice al dueño que le avise a esa persona.
- Mini tutorial «Nuevo: trabaja un tour en equipo» en Proyecto → General.
- Pruebas: la nueva de Equipo y 16 más de tours (publicar, descargar, privado, cuenta de prueba, celular, link del
  cliente, Mejora, landing, sonido, lotes); todas bien.

## 22 nov 2026 · Equipo: el estudio abierto sin usarse ya no aparta el tour

- Amar: «no puede publicar cambios mi colega». Causa: el tour se apartaba con solo tener el estudio abierto, aunque
  fuera en otra pestaña o sin tocarlo; mientras tanto el servidor no dejaba guardar ni publicar al colega.
- Ahora solo se aparta mientras de verdad se edita: la pestaña a la vista, alguien la usó en los últimos 3 minutos y no
  está en Mis Tours. Al irse a otra pestaña se suelta al momento; al regresar y tocar algo se vuelve a apartar si nadie
  más lo tiene. Quien solo está viendo pregunta si ya se liberó sin apartarlo ({ mirar: true }).
- Publicar en un tour compartido ya dice «Publicar cambios» y la fecha de la última publicación.
- Prueba de Equipo ampliada: con el dueño editando el socio no publica; con el estudio del dueño en otra pestaña, sí.

## 23 nov 2026 · Rótulos de lotes que se borraban en la compu (reporte de Diego Ponce, Diucas 2027)

- Diego: «se me borran los textos… algunos de una manzana y otros de otra… en celular aparece todo bien, pero en web
  vuelven a desaparecer». Causa: al terminar de cargar una tipografía los rótulos planchados se vuelven a medir; los lotes
  que en ese momento estaban fuera de la vista (atrás de la cámara o muy al horizonte) tenían su texto oculto, medían 0
  y el rótulo se quedaba borrado hasta volver a tocar una propiedad. Solo pasaba en compu (editor y tour publicado).
- Ahora cada rótulo se mide visible aunque esté fuera de la vista, y si la capa todavía no se ve (mide 0 de verdad) no se
  guarda la medida: se vuelve a intentar en un momento. Igual para los departamentos planchados en fachada.
- Prueba nueva: 10 lotes atrás de la cámara con tipografía de Google; al girar, en el tour y en el editor, todos tienen
  su número (antes del arreglo: 0 de 10 en el tour).

## 23 nov 2026 · Equipo sale «Solo Desarrollos» y el colega crea voces con la licencia del dueño

- Amar: «necesito que le des permiso a mi colega de usar los créditos generativos para que cree voces». Causa: crear la
  voz ya corría con la cuenta del dueño, pero la ventana preguntaba las letras con la cuenta del colega (de prueba: 0) y
  le decía que las voces vienen con las licencias. Ahora, en un tour compartido, GET api/voz?tour= responde con la
  licencia y las letras del dueño. Se descuentan al dueño; en sus propios tours el colega usa su propia cuenta.
- Amar: «que ya saques esa función únicamente para Desarrollos, con nueva actualización y con mini tutorial».
  Laboratorio: nuevo modo «Solo Desarrollos» (además de Solo yo, Probadores, Pro y Desarrollos, Todos) y su botón
  «Anunciarla a Desarrollos» (la novedad va con público «desarrollos»). Equipo sale en ese modo; Pro y cuentas de prueba
  no lo ven ni pueden invitar. El mini tutorial «nuevo-equipo» les sale a los de Desarrollos en Proyecto → General.
- Prueba de Equipo ampliada: «Solo Desarrollos» desde el panel; Pro no invita y Desarrollos sí (con su tutorial); el
  colega de prueba crea la voz en el tour compartido con las letras del dueño y se le descuentan al dueño.

## 23 nov 2026 · Número del lote: siglas, solo número, círculo o insignia (Laboratorio «rotulo-estilos»)

- Reporte de Obed (Salinas Calicanto): «necesito mostrar únicamente el número (ej. 2) o usar siglas cortas (ej. L-12)…
  nuevos estilos visuales como diseños circulares o insignias compactas con siglas». Amar: «hazle caso, tiene razón».
- Panoramas → Fichas técnicas → «Rótulo en la esfera»: Texto (Completo «Lote 12 · M3», Siglas «L-12», Solo número
  «12»; «Corto y grande» sigue en su propio Laboratorio) y Estilo (Texto, Círculo, Insignia). Se guarda en
  proyecto.rotuloFormato y proyecto.rotuloEstilo; el servidor los quita al publicar si el dueño no tiene la función.
- Círculo e insignia: de frente a la cámara, en el centro de lo que se ve del lote, del color de su estado (la letra
  negra o blanca, la que se lea mejor sobre ese color); crecen con el lote hasta un tope y al alejarse no se borran
  (mínimo 6 px de letra). Son SVG ligeros, igual en compu y celular (sin capas 3D). También salen en la Foto 360.
  Un lote sin número (o vendido con «sin número») no lleva insignia; los deptos de un edificio conservan su nombre.
- Mini tutorial «nuevo-rotulo-estilos» con animación y video de la actualización (marca/novedades/rotulos.mp4).
- Prueba nueva «Número del lote»: siglas, solo número, círculo (colores por estado y letra oscura en el amarillo),
  insignia, publicado en compu y en celular, regreso a lo de siempre, nace Solo yo y el tutorial a quien se le da.

## 23 nov 2026 · Diseños con nombre para la landing y la ficha (Laboratorio, nacen Solo yo)

- Amar: «plantillas para las landing… muy exitosas visualmente… escoger entre 3 o 4… que las bauticemos. De la misma
  forma las fichas técnicas, unas 4 o 5 versiones… tomarlas de referencia y sobre esas editarlas». «Primero en mi
  Laboratorio».
- Landing («landing-disenos»): Publicar → Landing → «Diseño»: Hacienda (la de siempre: clásica y señorial), Nativa
  (campestre y editorial; portada partida con el texto en el color de fondo y la foto con esquinas suaves, barra
  sólida), Litoral (costa; portada centrada a toda la pantalla, titulares delgados en mayúsculas, esquinas finas) y
  Urbano (moderno; fondo oscuro, titulares grandes y rectos, el acento en las cifras). Cada diseño es una portada,
  unas formas (radios) y una letra; al elegirlo se ponen sus colores y letras en Marca y desde ahí se cambian (los
  logos no se tocan). Se guarda en landing.diseno; el servidor lo quita al publicar si el dueño no tiene la función.
  Si el fondo de la marca es oscuro (Urbano u otro), los textos de la landing se vuelven claros solos.
- La galería de la landing ya no deja una foto suelta al final (en compu, la grande y cuatro; en celular, en pares).
- Ficha («ficha-disenos»): Fichas técnicas → Ficha de los lotes → «Empieza con un diseño»: Mirador (la de siempre),
  Hacienda, Nativa (con la ubicación del lote), Litoral (banda de color) y Urbano (oscura). Cada uno pone su acomodo,
  colores y letra; luego se edita todo. El relleno del lote y su texto central ya se leen en fondos oscuros.
- Mini tutoriales «nuevo-landing-disenos» y «nuevo-ficha-disenos» con su animación. Pruebas nuevas: «Diseños de la
  landing» y «Diseños de la ficha».
- Revisión completa: 129 de 129 (en partes, porque la máquina de pruebas se reinició a la mitad). La landing del
  desarrollo solo falla si se corre sin la prueba del link de disponibilidad antes (su tutorial sale primero).
- Pruebas: FUENTES=<carpeta> sirve las letras de Google desde una carpeta local, para capturas fieles.

## 25 nov 2026 · Superficie bajo el círculo, fichas «Plano» y «Terreno» (reporte de Obed, Desarrollos) y «Día y noche»

- Obed: «al activar la opción de círculo… ya lo esconde el Superficie (m²); debería dar opción si mostrarla o no». Ahora el
  círculo y la insignia llevan abajo la superficie del lote (en el estudio, en el tour publicado, en celular y en la Foto 360).
  En Fichas técnicas → «Rótulo en la esfera», junto al estilo, sale «Con superficie / Sin superficie» (de inicio, con).
  También respeta el interruptor «Superficie» de cada lote en Capas. Va con la función «Número del lote» (Desarrollos).
- Obed mandó una referencia de ficha (blanca, «Lote 45» grande con su estado, el lote sobre cuadrícula con sus cotas,
  una fila Área · Frente · Fondo y el botón a todo lo ancho). Amar: «agrega esa ficha técnica a Mozari, tiene razón».
  Es el sexto diseño de ficha, «Plano» (plantilla «Plano con cuadrícula»): letra Inter, azul marino, frente y fondo
  calculados de las medidas del lote (lotes de 4 lados o de calle; si no se puede, va la manzana), precio y botón.
- Amar mandó un anuncio de terreno (foto grande, sello circular, «Venta por:» y «Superficie:» en una caja): «agrégala
  como plantilla de terreno». Es el séptimo diseño, «Terreno» (plantilla «Foto de terreno»): la foto que se sube en la
  ficha (o la de la esfera del lote, o el dibujo del lote), el nombre del lugar, el sello con el estado, precio y superficie.
- Los dos van dentro de «Diseños de la ficha» (Laboratorio, Solo yo; su mini tutorial ahora dice 7 diseños). Sin la
  función, el servidor publica la ficha con la plantilla Clásica.
- Día y noche (Laboratorio «dia-noche», nace Solo yo). Amar: «hace como un efecto de timelapse… creas una misma esfera en
  la misma posición, pero de noche, de atardecer y así, y va teniendo una transición». No existía en Mozari; se hizo.
  Las otras horas se suben como esferas normales y en Capas (sin nada elegido) → «Día y noche» se agregan a la principal
  (hasta 3), con su nombre y un giro para que empaten (al mover el giro se ven las dos encimadas). En el tour no salen
  como esferas aparte: se pintan encima de la principal con su misma vista y se funden despacio; los lotes y puntos se
  quedan. Arriba sale «Día · Atardecer · Noche» y el botón del paso del día; la primera vez que se llega a esa esfera
  arranca solo (se puede apagar). En celular solo quedan vivas la hora que se ve y la siguiente. Amar pidió que lo usen
  Pro y Desarrollos: se abre con «Pro y Desarrollos» y su Actualización cuando él lo pruebe.
- Pruebas: «Número del lote» revisa la superficie bajo los círculos y el «Sin superficie»; «Diseños de la ficha» revisa
  Plano y Terreno (con foto subida); «Día y noche» revisa el estudio (agregar, ver, girar, paso del día), el tour publicado
  (arranca solo, no salen aparte, el lote se queda, botones), el celular y que sin la función se publique como antes.
- Vendedores. Amar: «un creador de links para la cuenta de… mi vendedora… dale autoridad total». En su panel → Links,
  «También crean links» guarda los correos de sus vendedores (config/vendedores.json). Esas cuentas ven en Mis Tours el
  botón «Links de regalo y descuento» (también en celular) y hacen todo lo de los links: crear de regalo o descuento,
  copiar, apagar y prender. Nada más del panel (cuentas, laboratorio, reportes, vendedores dan 403). Cada link guarda
  quién lo creó y el dueño lo ve («lo creó …»). Quitar el correo le quita el acceso. Prueba nueva «Vendedores».

## 26 nov 2026 · Hotspot de regreso (Laboratorio «hotspot-regreso», nace Solo yo)

- Amar: «en 3DVista… puedes crear un hotspot de retorno… te abre tu imagen equirectangular con un punto en el centro…
  quisiera que este punto también tenga una lupa… que no se parezca, irme por el Liquid Glass». Mandó 3 referencias.
- Al soltar una esfera de la tira sobre la esfera abierta (Capas) sale una ventanita de vidrio líquido (desenfoque y
  brillo) en el punto donde se soltó: los estilos de hotspot (Clásico, Regresar, Puerta, Información; con «iconos», el
  botón de cuadrícula muestra los animados de Esfera, Puntos y Dron) y «Crear hotspot de regreso» (marcado).
- Con regreso: se abre la otra esfera completa en 2:1 (del nivel ligero, con sus ajustes de imagen) en una ventana de
  vidrio. El punto empieza donde ya estaba el regreso o donde lo calcula Mozari (atrás, o exacto en el mismo terreno). Se
  arrastra (o se toca la foto) y sale una lupa de 3.2× con mira; también se mueve con las flechas (Shift, de 10 en 10).
  «Añadir» deja el regreso ahí con el mismo hotspot que la ida. Sin regreso: solo la ida. Esc o Cancelar: no cambia nada.
- Sin la función todo sigue como antes (ida y vuelta sin preguntar). Mini tutorial «Nuevo: hotspot de regreso».
- Prueba nueva «Hotspot de regreso».

## 27 nov 2026 · Rollover en polígonos sin acción (reporte de un usuario) y todas las monedas

- Reporte: «no funciona la función rollover». Su tour tenía un polígono normal (sin lote ni acción) con Rollover. En el
  tour solo se buscaban debajo del mouse los polígonos que abren algo, así que ese nunca se iluminaba. Ahora un polígono
  con Rollover se ilumina al pasar el mouse; en celular, al tocarlo (tocar fuera lo apaga). No pone la mano ni abre nada.
  «Invisible hasta pasar el mouse» aparece solo al pasar encima. Los lotes y los que tienen acción siguen igual.
- Amar: «¿en las monedas se puede usar la de Honduras?… agrega todas las monedas existentes». En Fichas técnicas →
  «Moneda de los precios» están todas las monedas vigentes del mundo (153): primero América Latina (con Honduras,
  Nicaragua, Panamá, Paraguay, Venezuela, Brasil, Cuba), Euro y Canadá; luego las demás por país. El símbolo lo da el
  navegador (L, R$, ¥, £, ₹…); la que no tiene símbolo sale con su clave («AED 4,850,000»). Igual en el tour, las fichas
  y la landing. Al escribir el precio con su símbolo (L 1,000, R$ 1.000, AED 5000) se entiende igual.
- Pruebas: nueva «Rollover en un polígono sin acción» (mouse, «Invisible», celular, que no abra nada); la de la landing
  revisa lempiras, reales, una moneda sin símbolo y que estén todas.
- Revisión completa 27 nov: 129 de 133 a la primera. Tres caían en cadena porque el tour descargado pesa un poco más
  (tope de la prueba de 1.2 a 1.25 MB; sin compactar pasa de 1.4 MB) y porque el mini tutorial del «Link para tu cliente»
  tapaba el botón de Modo privado (las pruebas ahora lo pasan). La cuarta («Anuncios → web», correos) fue de tiempo.
  Las cuatro pasan al volver a correrlas.

## 27 nov 2026 · Promoción de la beta: 30% menos en Pro y Desarrollos hasta el 1 de diciembre

- Amar: «necesitamos meter un anuncio en la página que estamos al 30% de descuento hasta el 1 de diciembre y que
  literalmente cambien los precios de las licencias un 30% más abajo… hicimos una publicidad pero la gente no lo puede
  comprar al 30%». El servidor cobra 30% menos en Pro y Desarrollos (no en el espacio extra) por Mercado Pago, tarjeta
  y PayPal: Pro $693 MXN / $41 USD (antes $990 / $59), Desarrollos $3,493 / $209 (antes $4,990 / $299); subir de Pro a
  Desarrollos también va con 30% menos. Termina sola el 1 de diciembre a las 23:59 (hora de la Ciudad de México).
- Un cupón de descuento no se suma a la promoción: se cobra el precio más barato de los dos. Los links de regalo
  siguen igual. El pago guarda «promo: 30» y el precio de lista.
- mozari.app: barra negra arriba («30% de descuento en Pro y Desarrollos durante la beta, hasta el 1 de diciembre»),
  precios nuevos con el de antes tachado y la nota en pesos. Al pasar la fecha la página regresa sola a los precios.
- En el estudio, el pago muestra el precio de lista tachado y el aviso en verde.
- Pruebas: nueva «Promoción de la beta» (lo que cobra el servidor, el pago en el estudio, el escaparate y que después
  del 1 de diciembre regresa); «Pagar con tarjeta» espera el precio con la promoción mientras dure.

## 27 nov 2026 · Candado en las capas (Laboratorio «candado», nace Solo yo)

- Amar: «necesitamos meter un candado en las capas para que no se muevan por error como en Photoshop y Affinity».
  En Capas, junto al ojo de cada capa sale el candado (sin poner se ve tenue al pasar el mouse; puesto, en verde).
  Una capa con candado se puede elegir y cambiar en Propiedades, pero al arrastrarla en la esfera no se mueve, no
  salen sus esquinas ni sus asas (rotar, escala, curvas, nodos de manzana) y no se borra con la tecla ni con Eliminar;
  avisa «Esta capa tiene candado». El candado de una manzana cuida también sus lotes. Se guarda en el tour
  (bloqueada: true) y no cambia nada en el tour publicado. Mini tutorial «Nuevo: candado en las capas».
- Prueba nueva «Candado en las capas»: sin la función no sale; con candado el polígono no se mueve al arrastrarlo,
  no salen sus esquinas y no se borra con la tecla; sin candado vuelve a moverse.
- Revisión completa: todas las pruebas pasan (se corrió por partes porque la nube se reinició a medias).
  «Anuncios → web» a veces fallaba porque el registro de correos tarda; ahora la prueba espera el segundo correo.

## 27 nov 2026 · Vendedores en el tour (Laboratorio «vendedores-tour», nace Solo yo, únicamente Desarrollos)

- Amar: «tengo 6 vendedores, a cada uno le vamos a hacer publicidad de Meta Ads y queremos ponerle a cada uno su tour
  con sus datos para que atiendan a los leads y cada quien tenga sus leads registrados». Y: «únicamente para el plan de
  Desarrollos». En vez de 6 copias del tour (los lotes se tendrían que cambiar en las 6), un solo tour y un link por
  vendedor: …/<tour>/?v=lucero.
- Publicar → Web → «Vendedores del tour»: nombre, país y WhatsApp de cada uno (hasta 30). El id del link sale de su
  nombre al terminar de escribirlo («lucero», «lucero2» si se repite) y no cambia aunque se corrija el nombre. Cada uno
  con «Copiar» y «Mandárselo» (le manda su link por WhatsApp). Con la landing publicada, sus links pueden abrir la
  landing. Avisa cuando falta publicar.
- En el tour con su link: el botón de contacto dice «Contactar · Lucero» y le escribe a su WhatsApp («Hola Lucero, vi el
  recorrido de …»); las fichas de los lotes también («Hola Lucero, me interesa el Lote 9 · M3 de …»). Sale aunque el
  dueño no haya puesto enlace de contacto. Un vendedor que no existe usa el contacto de siempre.
- El celular recuerda al vendedor 60 días (localStorage por tour): si el cliente vuelve con el link normal, le sigue
  escribiendo al mismo. Un link de otro vendedor lo cambia.
- La landing con ?v= usa el WhatsApp del vendedor («Escríbele a Juan») y abre el recorrido con su link.
- Estadísticas → «Por vendedor»: visitas y cuántos pidieron contacto de cada uno, y el link normal aparte.
- Únicamente Desarrollos: el servidor solo publica los vendedores si la cuenta es Desarrollos (o el dueño), aunque la
  función del Laboratorio se abra a Pro. Se publica solo nombre, país y WhatsApp.
- Prueba nueva «Vendedores en el tour»: tarjeta, links, publicar, tour con cada link, ficha, recuerdo, celular, landing,
  estadísticas, y que en Pro no sale ni se publica. Revisión completa: 136 de 136.

## 27 nov 2026 · Créditos de IA (Laboratorio «creditos-ia», nace Solo yo)

- Amar: «necesito que yo no pague nada nunca, sino que tengan un límite de uso y si quieren usar más, que paguen más».
  Antes de construir más IA (asesor en el tour, reel automático, cielo y dron) se arma cómo se cobra: créditos.
- 1 crédito = 100 letras de voz. Cada licencia trae sus créditos cada mes (las letras que ya tenía: Pro 50, Desarrollos
  120). Quien quiere más compra un paquete de 300 créditos por $299 MXN o 17 USD (Mercado Pago, PayPal o tarjeta),
  que no vence. Cuesta más de lo que cuesta generarlo (300 créditos = 30,000 letras ≈ 7 a 9 USD en ElevenLabs, más
  comisión e IVA), así la IA nunca sale de la bolsa de Mozari. La cuenta de prueba no tiene voces ni compra créditos.
- Los comprados se usan cuando se acaban los del mes o cuando el tour ya creó sus 2 voces del mes; se paga solo lo que
  pasa (una voz que cruza el límite usa lo que queda del mes y el resto en créditos) y se descuentan solo si la voz
  salió bien. Lo comprado no cuenta en el tope de todo Mozari (90,000 letras al mes): lo pagó el usuario. Si se venden
  muchos paquetes, hay que subir el plan de ElevenLabs con lo que entra.
- En «Sonido del tour»: «Créditos de IA: te quedan X de Y este mes y Z comprados», cuánto usa la voz y el botón
  «Comprar créditos». Mini tutorial «Nuevo: créditos de IA» en Interfaz. La compra queda en el Panel de dueño como pago
  «(créditos de IA)» y no cambia el tipo de licencia de la cuenta. Correo de gracias por la compra.
- Prueba nueva «Créditos de IA».

## 27 nov 2026 · Asesor con IA en el tour (Laboratorio «asesor-ia», nace Solo yo)

- Amar: «necesito crear más mejoras con IA, como lo de las voces… eso creo que nos va a posicionar arriba de todos». De
  las tres propuestas eligió el asesor y el reel; después aclaró: «lo más importante es lo del reel, lo del asesor no me
  importa tanto». Queda hecho y en el Laboratorio.
- Interfaz → «Asesor con IA»: se prende, se le pone nombre y «Lo que debe saber» (enganche, mensualidades, ubicación,
  horarios; hasta 2,500 letras). En el tour sale el botón «Pregunta al asesor» y abre un chat (en celular, hoja desde
  abajo). Contesta solo con los lotes del tour (estado, precio, superficie) y lo que escribió el dueño; no inventa
  precios, no habla de la competencia y no usa emojis. Cuando el cliente quiere visitar o apartar, lo pasa al WhatsApp
  del tour (o al del vendedor de su link) con un resumen de lo que quiere.
- Costo: cada conversación usa 1 crédito de IA de la cuenta del dueño del tour (los del mes y luego los comprados). Sin
  créditos, el chat ofrece el WhatsApp. Topes: 16 mensajes por conversación y 20 conversaciones nuevas al día por
  conexión. Pro y Desarrollos; la cuenta de prueba no lo publica.
- Modelo: Claude Haiku (con respaldo al anterior). Falta pegar la llave ANTHROPIC_KEY en el Worker del estudio: hasta
  entonces, en producción el asesor contesta que no pudo y manda al WhatsApp. En la compu de pruebas contesta un asesor
  de prueba sin llamar a nadie.
- En las 5 plantillas en celular el botón no tapa nada (en Cine vertical va junto al de contacto). Mini tutorial «Nuevo:
  asesor con IA en tu tour». Prueba nueva «Asesor con IA».

## 28 nov 2026 · Reel del tour (Laboratorio «reel-tour», nace Solo yo)

- Amar: «lo más importante es lo del reel», «primero hay que dejar el reel súper pulido» y «lo que quiero es que estos
  videos tengan calidad visual para poderse pautar en redes sociales».
- Publicar → «Reel»: se eligen las esferas (hasta 8), el nombre del desarrollo, el texto de arriba y el del final, y si
  lleva la música y la voz del tour. Sale un video vertical 1080 × 1920 para Instagram, Facebook y TikTok. Se hace en la
  compu del usuario: no usa el servidor ni gasta créditos. En la cuenta de prueba lleva la marca «Hecho con Mozari».
- Cómo se ve: abre con el «planeta» de la primera esfera, que se despliega, con el logo y el nombre arriba (ese primer
  cuadro sirve de portada). En cada esfera la cámara empieza en la vista con que abre en el tour y va sola a los grupos
  de lotes, llenando el cuadro con ellos; entre vuelta y vuelta hace una toma abierta al horizonte. Sin lotes, gira
  despacio. Nunca más de ~14° por segundo y sin meter al cuadro el punto ciego del dron. De una esfera a otra, fundido.
  Cierra regresando al planeta, con el logo (o el nombre), el texto final y el link del tour.
- Sonido: la música entra suave, baja mientras habla la voz y se apaga al final. Con voz, el reel dura lo que dura la
  voz más el cierre (hasta 90 s); sin voz, 15, 30 o 45 s. Subtítulos en frases cortas de dos renglones: las pausas de
  la voz marcan dónde acaba cada oración, para que no se adelanten ni se atrasen.
- Cómo se arma: cuadro por cuadro a 30 por segundo con WebCodecs (H.264 y AAC en MP4; Opus donde el navegador no hace
  AAC), así sale parejo aunque la compu sea lenta o la pestaña quede atrás. Cada esfera se arma como foto 2:1 de 8192 con
  sus lotes y rótulos (la misma de «Foto 360 con lotes», ahora en una función aparte) y se pinta 1.5 veces más grande
  para que las orillas salgan limpias. Si a la compu no le cabe, lo intenta sola con fotos a la mitad. Donde no hay
  WebCodecs se graba en tiempo real con MediaRecorder. El empaquetador de MP4 (mp4-muxer, licencia MIT) va en
  /lib/mp4mux.js y solo se carga al crear un reel.
- Probado con los tours reales de Amar en su Mac (M3, Chrome): Vista del Tezal (1 esfera, 159 lotes, voz de 57 s, logo)
  sale de 61 s y 74 MB en 13 segundos; El Mirador (5 esferas, música) de 30 s y 36 MB en 16 segundos. MP4 con AAC.
- El código del reel solo vive en el estudio: el tour descargado para otro hosting (recorrido.html) no lo lleva (marcas
  «solo-estudio» que quita herramientas/exportable.mjs).
- Mini tutorial «Nuevo: el reel de tu tour». Prueba nueva «Reel del tour»: lo crea con dos esferas, lotes, música y voz;
  revisa que sea MP4 vertical con sonido, que se descargue, que también salga grabando en tiempo real, que sin la
  función no aparezca y que con ella salga su mini tutorial.
- Revisión completa (créditos, asesor y reel juntos): 139 de 139.
- 28 nov 2026, ya en producción: Amar vio los dos reels reales («quedó increíble, me encantó») y pidió «publícalo para
  Desarrollos y Pro». «Reel del tour» pasó de Solo yo a Pro y Desarrollos, con su Actualización «Nuevo: el reel de tu
  tour» (video de 19 s hecho con las esferas de ejemplo del sitio) para Pro y Desarrollos; el botón lleva a Publicar →
  Reel. Probado antes en producción con El Mirador: 30 s, 36 MB, MP4, en 18 segundos.

## 28 nov 2026 · Reel del tour: la regla de montaje (siempre hacia el mismo lado)

- Amar: «hay una regla en montaje… si una imagen va hacia la derecha, la que sigue debe ir también hacia la derecha…
  si no, se siente que vas y vienes en tus transiciones… que vaya un poquito hacia enfrente o un poquito hacia atrás y
  ahora sí metes la de la izquierda». Y: «eso de bajar la toma a los lotes está perfecto, vamos a dejar eso».
- Causa: las esferas alternaban el lado del giro (una a la derecha, la siguiente a la izquierda) y dentro de una esfera
  la cámara se iba al grupo de lotes más cercano, de cualquier lado.
- Ahora todo el reel gira hacia el mismo lado, también al pasar de una esfera a otra (el lado se hereda). Solo cambia de
  lado después de una toma neutra: se acerca o se abre sin moverse de lado. Cada esfera con lotes empieza antes de su
  grupo más cercano a la vista de inicio, para llegar a él en el sentido que trae. Entre vuelta y vuelta: toma abierta
  al horizonte (neutra, con el horizonte en el tercio de arriba) y un paneo del paisaje hacia el mismo lado. La curva de
  la cámara ya no rebota: donde no debe moverse de lado, se queda quieta. La cámara sigue bajando a los lotes.
- La prueba «Reel del tour» revisa la regla. Probado con El Mirador (las 5 esferas hacia la derecha) y Vista del Tezal
  (derecha, toma abierta al mar, izquierda, toma neutra, derecha).

## 28 nov 2026 · Reencuadrar y animar (Laboratorio «animar-esfera», nace Solo yo)

- Amar, con su video de referencia: «quiero que hagamos esta herramienta en Mozari, en la herramienta de Mejora… puedes
  hacer zoom out, rotar tu imagen, cambiar las relaciones de aspecto, exportar foto reencuadrada… y lo que más me
  interesa: Animate. Un paneo constante que se convierte en tiny world y se regresa… una línea de tiempo con fotogramas
  clave… y que lo puedas exportar en formato de video para que lo subas a las redes sociales».
- Mejora → «Reencuadrar y animar» → Abrir: la esfera en un cuadro con el formato elegido (9:16, 4:5, 1:1 o 16:9). Se
  arrastra para girarla; con la rueda (o la barra de zoom, o los botones Normal, Abierta y Planeta) se acerca o se
  vuelve planeta. Con o sin «Lotes y rótulos».
- Línea de tiempo (5 a 30 s) con fotogramas clave: «+ Fotograma clave» guarda la vista en ese segundo; después, al mover
  la vista en otro segundo, nace uno solo (como en su referencia). «Quitar» borra el de ese segundo. Tres animaciones
  listas: «Paneo y planeta» (15 s, la que más le interesa), «Paneo» (10 s) y «Planeta que se abre» (8 s); todas giran
  hacia el mismo lado. La cámara pasa suave por los fotogramas clave, sin rebotes.
- Exportar: «Exportar video» (MP4, H.264 y AAC, con la música del tour si se marca), «Exportar foto de esta vista» (JPG
  al doble del formato, p. ej. 2160 × 3840) y «Foto 360 completa». En la cuenta de prueba llevan «Hecho con Mozari».
- Usa el motor y el armado de video del reel (ahora en funciones aparte: videoReel, la foto de la esfera sin capas y el
  motor que se acomoda al tamaño del lienzo). Se hace en la compu del usuario y no gasta créditos. Solo vive en el estudio.
- Mini tutorial «Nuevo: reencuadra y anima tu esfera». Prueba nueva «Reencuadrar y animar».
- Revisión completa: 139 de 140; «Transiciones inmersivas» falló por tiempos con la máquina cargada y pasó al correrla sola.

## 28 nov 2026 · Reel y Animar: el nadir sin «arrugas»

- Amar, al probar Reencuadrar y animar: «revisé el nadir y se ve como si tuviera… mil arrugas».
- Causa: el motor elegía qué tan nítida tomar la foto 2:1 midiendo la foto misma. Hacia el punto de abajo (y el de
  arriba) esa foto está aplastada, así que tomaba una versión borrosa y la estiraba en rayas. También emborronaba de más
  lo que se ve muy desde arriba (lotes vistos a 50° o 60° hacia abajo salían de 1.5 a 2 veces menos nítidos).
- Ahora la nitidez se mide por el ángulo real que cubre cada pixel. El nadir sale limpio y los lotes vistos desde
  arriba, nítidos. Aplica al reel y a Reencuadrar y animar.
- En las animaciones listas la cámara no baja tanto (0.75 rad), para que el punto ciego del dron no entre al cuadro.
- Probado con El Mirador en la Mac de Amar, viendo directo hacia abajo.
- Revisión completa: 139 de 140. La que falló («El tour abre sin esperar a bajar toda la esfera en alta, 4G») es de tiempos
  y pasó al repetirla sola.

## 28 nov 2026 · Cuenta de prueba con todo, con estrellita (Laboratorio «prueba-todo», nace Solo yo)

- Pedido de Amar: «Necesito que todas las herramientas las puedan usar las cuentas gratuitas, pero que tenga
  literalmente un color distinto tal vez o cuando vayan a usar esa herramienta que tenga una estrellita para que sepan».
- Con la función abierta, la cuenta de prueba recibe también las herramientas que en el Laboratorio están en «Pro y
  Desarrollos» o «Solo Desarrollos» (hoy: Reel, Disponibilidad desde el celular, Equipo, Vendedores del tour y estilos
  del número de lote; Reencuadrar y animar en cuanto se abra). No hay lista aparte que mantener: lo que se abra a
  licencias después, entra solo.
- Cada una lleva su estrellita: azul «Viene con Pro», dorada «Viene con Desarrollos» (los colores de cada licencia en el
  Panel de dueño). Lote y Manzana también (la lotificación es de Desarrollos). Dentro de Reel, Reencuadrar y animar y
  Equipo hay un renglón que dice de qué licencia viene y un botón «Obtener Pro / Desarrollos».
- Lo que saca sigue con la marca «Hecho con Mozari» y su tour se publica con marca de agua, como siempre.
- NO entra lo que cuesta dinero cada vez que se usa: voces de IA y asesor con IA (regla de Amar: «que yo no pague nada
  nunca»). Tampoco cambian los topes de la cuenta de prueba (5 esferas por tour, 2 GB) ni la descarga para hosting propio.
- Mini tutorial «La estrellita: herramientas de licencia», la primera vez que hay una a la vista.
- En el celular, la tarjeta «Disponibilidad» le sale a la cuenta de prueba solo si su tour ya tiene lotes, para no tapar
  la bienvenida (es lo primero que ve quien llega de un anuncio).
- Mientras está en «Solo yo», las estrellitas las ve Amar en su estudio (para revisar cómo quedan); a las cuentas de
  prueba no les cambia nada. Al abrirla a «Todos», Amar deja de verlas y las ven solo las cuentas de prueba.
- Las cuentas Pro quedan igual (sin estrellitas y sin lo que es solo de Desarrollos).
- Revisión completa: 141 de 141 pruebas pasaron (incluye la nueva de la cuenta de prueba con todo).

## 29 nov 2026 · Panel de dueño → Pagos: todos los pagos juntos y confirmados con quien los cobró

- Pedido de Amar (un domingo, con un cliente que decía «ya pagué» y Stripe sin mandar correo hasta el día hábil):
  «que juntes todos los pagos y que me puedas ayudar a identificar, independientemente si es domingo o no es domingo, si
  sí o no cayó. Ya sea con nuestro panel».
- Pestaña nueva «Pagos» (solo el dueño, en compu y en celular). Junta las órdenes de Stripe, PayPal y Mercado Pago de los
  últimos 7, 30 o 90 días: fecha, quién, qué compró, cuánto, por dónde y su estado en claro.
- Cada orden se le pregunta en vivo a quien la cobró, sea el día que sea, y la respuesta se guarda en la orden:
  «Cobrado» (con lo que queda después de la comisión y cuándo está disponible para irse al banco), «No se cobró» (con el
  porqué: abrió el pago y no lo terminó, tarjeta rechazada, PayPal no lo cobró…), «Pendiente» (OXXO o transferencia),
  «Devuelto», «En disputa» o «Revisar».
- También salen los intentos que no se terminaron: sirve para contestar en un segundo cuando alguien dice «ya pagué».
- Al abrir la pestaña se confirman solos los de los últimos 7 días y los cobrados sin confirmar. Botón «Revisar» por pago.
- Aquí NUNCA se cobra nada: solo se consulta. Si quien cobra dice que sí está pagado y la licencia no se había activado
  (cerró la página antes de regresar a Mozari), se activa en ese momento con las mismas revisiones de siempre (monto,
  moneda y orden) y avisa.
- Regla que queda: «Cobrado» = el dinero ya es de Amar; al banco llega en días hábiles (Stripe y PayPal no depositan en
  fin de semana). Los correos de Stripe son por depósito, no por pago: por eso no sirven para saber si alguien pagó hoy.
- Revisión completa: 142 de 142 pruebas pasaron (en dos tandas: la máquina de pruebas se reinició en la prueba 133 y las 9
  que faltaban se corrieron después; ninguna falló).

## 30 nov 2026 · Vendedor virtual (Laboratorio, nace «Solo yo»): un video pegado a la esfera por sus 4 esquinas

- Pedido de Amar (su video de Loom «Integración de video en hotspots», hecho en 3DVista): «Quiero que podamos lograr esta
  integración en nuestro Mozari… Únicamente ahorita en mi propio laboratorio». En el video sube un MP4 de él hablando
  (recortado del mismo punto que la esfera), lo pone sobre la zona, estira sus puntos en modo libre hasta que empata, le sube
  el «Blending» para difuminar los bordes y elige que se reproduzca al llegar a la esfera o al darle clic.
- En Capas → «Vendedor virtual»: se sube un MP4 (hasta 95 MB, se guarda en Media → Videos) y nace una capa de 4 puntos al
  centro de la vista, con la proporción del video. Se jalan los puntos hasta que el fondo del video (pared, puerta, piso)
  queda igual que en la esfera. «Difuminar bordes» (0 a 45 %) quita el corte. «Probar» lo reproduce en el editor.
- En el tour: «Al llegar a la esfera» (arranca solo, cuando ya se ve la esfera) o «Al tocarlo» (sale un botón de
  reproducir sobre el vendedor). Con o sin sonido; «Repetir al terminar». Un toque sobre el vendedor lo pausa o lo sigue.
- Sonido: si el navegador del cliente no deja sonar sin un toque, el video arranca callado y sale «Activar sonido» sobre
  el vendedor (al tocarlo vuelve a empezar con voz). Si el visitante eligió «Sin sonido», arranca callado. Mientras el
  vendedor habla la música baja y la narración se pausa; el modo presentación espera a que termine (uno que se repite no
  lo detiene). Al cambiar de esfera o cerrar el tour el video se calla.
- Cómo está hecho (para quien siga): es un polígono de 4 puntos con `c.vv` (difuminado, inicio, repetir, sonido) y
  `c.video` (el id del video en `est.media.videos`). Así hereda mover, jalar esquinas, candado, copiar, duplicar y orden.
  El <video> va en una caja que cada cuadro recibe una `matrix3d` calculada con las 4 esquinas en coordenadas homogéneas
  (x·w, y·w, w): es la perspectiva exacta de la esfera y el navegador recorta solo lo que queda detrás de la cámara, así
  que no «brinca» al girar. Comprobado con una esfera de cuadrícula y un video recortado de ella: empata sin costura.
  Un cuadrilátero torcido (esquinas cruzadas) no se pinta hasta que lo acomoden. Doble clic no le quita esquinas.
- El video debe ser un recorte normal (rectilíneo) tomado desde el mismo punto que la esfera, sin mover la cámara. Con 4
  puntos el empate es exacto en ese caso. Mientras más ligero, más rápido arranca en celular: lo ideal son menos de 20 MB
  (720p); arriba de 30 MB el estudio lo avisa.
- Mini tutorial la primera vez (y en «¿Cómo se usa?»): el video cae chico y corrido, se jalan sus puntos hasta que empata,
  se difuminan los bordes y el vendedor habla.
- La página del .zip («Descargar para otro hosting») quedó en 1,248,621 caracteres de un tope de 1,250,000: lo del
  estudio (botón, propiedades, tutorial) va en bloques solo-estudio. La siguiente función que toque el tour va a necesitar
  subir ese tope o aligerar algo.
- Falta (cuando Amar lo pida): abrirlo a más cuentas con su «Actualización» y video; que salga en el Reel y en la foto 360;
  recorte con pantalla verde (chroma).
- Revisión completa: 143 de 143 pruebas pasaron (de corrido, sin reintentos). La prueba nueva cubre el editor (las 4
  esquinas del video caen en sus puntos, jalar una esquina, difuminar sin recargar el video, Probar), la vista previa
  (arranca solo, toque para pausar, gira con la esfera, se calla al cerrar), el tour publicado «Al tocarlo» en compu y
  en celular, y que otra cuenta no ve la herramienta.

## 1 dic 2026 · Sonido del tour: el aviso de un archivo que no entra sale junto a la música; en cuenta de prueba «Subir mi audio» va arriba

- Reporte de José Sánchez (30 nov, cuenta de prueba, laptop de 1366×615, tour «Edificio en popoyuapa rivas»): «no puedo subir
  audio» y luego, con captura, «no puedo cargar ni voz ni música». En su captura no se ve ningún aviso.
- Reproducido con una cuenta de prueba y su tamaño de pantalla: subir música y subir la voz propia SÍ funcionan. Mozari
  rechaza con su aviso lo que no entra (no es MP3, WAV o M4A; la canción pesa más de 25 MB o la voz más de 15 MB), pero el
  aviso salía hasta abajo de la ventana, después de la lista de voces: con las voces de producción quedaba fuera de la vista
  y para el usuario «no pasaba nada». Ahí mismo quedaban «Subir mi audio» y la nota de que las voces vienen con licencia.
- Cambios (solo de acomodo, nada de lo que se guarda cambia):
  · El aviso de la música sale en el bloque de Música, justo abajo de «Subir mi canción» (`#son-musica-error`).
  · En una cuenta sin voces en su plan (cuenta de prueba), «Subir mi audio» y su explicación («Las voces de Mozari vienen
    con las licencias Pro y Desarrollos. Mientras, puedes subir tu propio audio.») van arriba de la sección de Voz; el
    aviso de un audio que no entra sale ahí mismo. Con licencia todo sigue igual: abajo, junto a «Crear la voz».
  · Después de un archivo rechazado, la ventana se recorre sola hasta el aviso.
- No se sabe qué archivo quiso subir José (no lo mandó). Se le dejó a Amar un borrador de respuesta en el hilo.
- La página del .zip quedó en 1,248,999 caracteres de un tope de 1,250,000.

## 1 dic 2026 · Mozari salió de beta: precios de lista, sin el sello BETA y con su anuncio

- Pedido de Amar (1 dic 2026): «Necesito que ya los precios regresen a la normalidad, que ya no tenga el 30% de descuento y
  que salgamos de beta, que le quites el logotipo de beta. Para esto necesitamos tener literalmente como un anuncio de que ya
  salimos de beta para los nuevos usuarios o para cuando alguien abra Mozari».
- Precios: se quitó la promoción de la beta (`PROMO = null` en nube/planes.js). Se cobra el precio de lista: Pro $990 MXN o
  $59 USD, Desarrollos $4,990 MXN o $299 USD. La promoción se apagaba sola al terminar el 1 de diciembre (hora de México);
  con este cambio se apaga en cuanto se publica. El mecanismo de promociones con fecha se queda: para otra basta volver a
  llenar PROMO (el cobro, el pago del estudio y los cupones ya la respetan; el estudio ahora toma el porcentaje y el texto
  del servidor, ya no tiene la fecha escrita). En el escaparate su barra y sus precios se ponen a mano.
- Sello BETA: se quitó junto al logo en el estudio, en la pantalla de entrada y en el escaparate. Esto cambia la regla
  anterior («la etiqueta BETA se queda para todas las cuentas»): ya no aplica. El botón ✦ de Actualizaciones sigue junto al
  logo; «Reportar un error» sigue en su botón de arriba, en el menú de la cuenta y en el manual.
- Anuncio para quien llega (escaparate): la barra de arriba, que anunciaba el 30 %, ahora dice «Mozari ya salió de beta.
  Llegó la versión 1 para armar tus tours 360. Empezar» y lleva a entrar. Sin precios (regla de Amar para anuncios).
- Anuncio al abrir Mozari: es una Actualización («Mozari salió de beta», etiqueta «Versión 1», para todas las cuentas) con su
  animación: el sello BETA se suelta del logo y entra «Versión 1». Cada cuenta la ve una vez; las cuentas nuevas también, la
  primera vez que abren. Quedó como borrador en producción (id mx4uu6bwsepk) y se publica cuando el cambio ya está en vivo,
  para que no diga «salió de beta» con el sello todavía puesto.
- Textos que hablaban de la beta: los términos (ya no dicen «etapa beta» ni «acceso por invitación»; fecha de actualización
  1 dic 2026), el correo de las campañas de descuento («Tu descuento» en vez de «Precio de la beta») y el nombre con el que
  nace una campaña («Descuento 30 %»).
- No se tocó: el cupo de cuentas y su lista de espera, los cupones ya entregados (siguen valiendo hasta su fecha) y los
  precios de espacio y de créditos de IA.
- Revisión completa (con el arreglo del sonido y la salida de beta juntos): 144 de 144 pruebas pasaron. La primera corrida
  se cortó en la prueba 25 porque la máquina de pruebas se reinició; se volvió a correr completa desde el inicio.

## 1 dic 2026 · En el tour, una capa en 3D que queda toda fuera de la pantalla ya no se dibuja (el celular recargaba la página)

- Reporte de Diego Ponce (1 dic, con video de iPhone, tour «Diucas»): en el celular, cuando termina el piloto y se mueve
  con el dedo, «se actualiza la web entera». Dice que le pasa en Android y en iOS, con el link y con el .zip; en compu no.
- Causa: el tour tiene 4 imágenes en 3D, dos de ellas logos muy grandes (tamaño 520 y 353; en 3D se dibujan 2.5 veces
  más grandes, 1,300 px y 882 px), más 8 textos en 3D. Uno de los logos está en el cielo. La regla que ya existía
  (MAMAP, nov 2026) oculta lo que está «casi de lado», pero solo mira el CENTRO de la capa: con un logo tan grande, el
  centro puede estar a 65° y su orilla ya pasó de 85°. Medido con la prueba nueva en una pantalla de iPhone 13:
  mirando al horizonte, ese logo (que no se ve) ocupaba 16,296 × 13,078 px fuera de la pantalla. El piloto siempre
  mira al suelo (ahí la regla vieja sí lo ocultaba); al terminar deja la cámara acercada y, cuando la persona sube la
  vista con el dedo, el logo entra en esa franja y el celular se queda sin memoria y recarga la página.
- Arreglo: en el tour (no en el editor), cada imagen, texto y hotspot fijo en 3D revisa las 4 esquinas de su caja
  (con holgura) con la misma transformación que usa el navegador; si las 4 quedan del mismo lado de la pantalla, o
  detrás de la cámara, no se dibuja. En cuanto una parte entra a la pantalla vuelve a dibujarse. No cambia nada de lo
  que se ve. Los puntos de interés siguen con su regla anterior (su contenido no cabe en una caja fija).
- No se pudo probar en un celular real desde aquí: quedó comprobado con la pantalla de iPhone de las pruebas. Falta
  que Diego (o Amar con su iPhone) confirme con el tour «Diucas».
- Lo que sigue siendo pesado en celular y no se tocó: un logo gigante que SÍ se está viendo a medias (el del cielo
  mide 66° de ancho). Si vuelve a pasar, lo siguiente es ponerle tope al tamaño de las imágenes en 3D.
- Del mismo correo, ideas de Diego (no se hicieron): «duplicar» un tour ya hecho, e importar un KMZ/KML de un loteo
  para ponerlo sobre la foto y solo ajustar las esquinas.
- La página del .zip quedó en 1,249,864 caracteres de un tope de 1,250,000 (quedan 136): la próxima función que toque
  el tour necesita subir ese tope o aligerar algo.
- Revisión completa (con el arreglo de Diego y el de KANO juntos): 146 de 146 pruebas pasaron.

## 1 dic 2026 · Una compu con la pantalla chica ya no se trata como celular (no dejaba entrar al estudio)

- Reporte de KANO OFICIAL (1 dic, cuenta de prueba, Windows, Chrome, pantalla 911×434): «ya revisé mi correo y me manda a
  este link, no he podido hacer nada porque me sigue saliendo la pantalla de enviar link».
- Causa: Mozari mostraba la pantalla del celular («Mozari se usa en computadora», «Mándame el link a mi correo») a
  cualquier ventana de 960 px de ancho o menos. Una laptop de 1366 px con la escala de Windows al 150 % mide 911 px: él
  abría el link de su correo en la misma compu y volvía a la misma pantalla. No podía entrar de ninguna forma (salvo
  alejando el zoom, que nadie le decía). Es una configuración muy común en laptops con Windows.
- Arreglo: la pantalla del celular ahora es solo para pantallas táctiles (`pointer: coarse`: teléfono o tableta). En una
  compu con la ventana chica se ve el estudio (mínimo 960 px; si no cabe se recorre a lo ancho) y sale un aviso verde
  abajo: «Tu pantalla se ve muy grande. Para trabajar cómodo, aleja el zoom del navegador: Ctrl y − (dos o tres veces)»
  (Cmd en Mac), con «Entendido». El aviso sale si la ventana mide menos de 1100 de ancho o 560 de alto, se quita solo
  cuando ya cabe y no vuelve a salir en esa sesión después de «Entendido».
- El Panel de dueño, los links de la vendedora y «Disponibilidad» del celular usan la misma regla (EN_CEL).
- En el teléfono nada cambia (lo cubren las pruebas de celular y la prueba nueva).
- A KANO se le dejó respuesta en borrador en el hilo: mientras sale la actualización, entra alejando el zoom a 67 %.
- Revisión completa (con el arreglo de Diego y el de KANO juntos): 146 de 146 pruebas pasaron.

## 1 dic 2026 · Punto de interés: la línea guía en guiones o punteada ya se ve así en el tour

- Reporte de Jesús Mayorga (1 dic, licencia Desarrollos, tour NOWUS PARK): «a la hora de realizar el cambio de la línea
  de guía del texto de continua a guiones o punteada, no realiza el cambio en la vista, te la deja solo como continua».
- Causa: en la vista previa y en el tour, el punto de interés entra con una animación que «traza» su línea; esa animación
  usa el mismo ajuste (stroke-dasharray) que hace los guiones y los puntos, y lo tapaba: la línea siempre quedaba continua.
  En el editor sí se veía bien (ahí no hay animación de entrada).
- Arreglo: con guiones o puntos la línea ya no se «traza»: entra con un fundido y conserva su estilo. La continua sigue
  igual. Prueba nueva: tres puntos de interés publicados (guiones, punteada y continua) y se mide cómo se pinta cada línea.
- Revisión completa: en la misma tanda que maquetas digitales (147 de 148; ver esa entrada).

## 1 dic 2026 · Maquetas digitales (Laboratorio, nace «Solo yo»): el modelo 3D del proyecto con un punto por esfera

- Pedido de Amar: las «maquetas digitales» de su curso, que hoy arma en 3DVista («3D y lugares»). En su clase del 26 nov
  2026 lo hace así: importa un .glb de fotogrametría (Agisoft Metashape, fotos de dron), guarda una vista de inicio, arma
  vistas con nombre y una secuencia de vuelo, conecta cada esfera 360 al modelo marcando 3 puntos iguales en la esfera y
  en el modelo, pone un botón «back» para regresar al modelo y títulos en PNG flotando. El tour empieza en la maqueta.
- Primer bloque (este): Media → «Maqueta». Se sube el .glb (hasta 95 MB), queda girando; se elige cada esfera en la tira
  de abajo y se le da un clic en el modelo: ahí queda su punto (más fácil que los 3 puntos de 3DVista; al poner una pasa
  sola a la siguiente). «Guardar esta vista» fija cómo abre. «Girar 90°» endereza un modelo que salió acostado. «Empezar
  el tour en la maqueta». En el tour sale el botón «Maqueta»: abre el modelo (un dedo gira, dos acercan y mueven; en compu
  arrastrar, rueda y clic derecho), un toque en un punto baja la cámara hacia él y entra a esa esfera; el mismo botón
  regresa a la maqueta.
- Al subir, Mozari lee el archivo en la compu: cuenta caras y texturas, avisa si trae más de 1.5 millones de caras, y si
  sus texturas pasan de 4096 px guarda el modelo con texturas de 4096 y además una copia para celular con texturas de
  2048 (`…-m.glb`). No toca la geometría. No abre texturas KTX2 (lo dice). Modelos con compresión Draco o Meshopt sí abren.
- Fotogrametría: el modelo se pinta sin luces cuando trae textura o color por vértice (la luz ya viene en la foto), a
  doble cara. Un modelo sin textura (blanco, de CAD) sí lleva luz.
- Cómo está hecho (para quien siga): el visor es three.js (MIT) y va APARTE, en `estudio/lib/maqueta.js` (global
  `VisorMaqueta`: `crear`, `preparar`, `enTour`), más `lib/draco/`. Se arma con `/home/claude/maqueta-src/armar-maqueta.sh`
  (esbuild). No va dentro de la página del tour: solo se pide si el tour trae maqueta, y en el .zip viaja como librería.
  El archivo no nombra a la plataforma (marca blanca). Datos: `proyecto.maqueta = { id, archivo, movil, nombre, peso,
  pesoMovil, stats, avisos, pins: { esfera: [x, y, z] }, vista, giro, inicio }`. Los puntos se guardan en las coordenadas
  del archivo; la vista, en «radios» del modelo. En la página del tour solo quedan `pedirMaqueta()` y `maquetaTour()`.
- Servidor: `.glb` = model/gltf-binary; pesa hasta 95 MB como los videos; el Laboratorio tiene la clave `maquetas`. El
  servidor de tours entrega también `lib/draco/` (antes solo `lib/<archivo>.js`).
- «Empezar en la maqueta» abre la maqueta cuando ya se quitó la pantalla de carga del tour (si no, quedaba debajo). Si
  la interfaz del tour se vuelve a pintar (girar el cel) con la maqueta abierta, se vuelve a abrir igual. En la maqueta,
  la esfera donde estás tiene su punto negro con aro blanco. En un celular vertical la vista guardada se aleja un poco
  para que quepa el modelo. Los puntos miden 44 px para tocarlos con el dedo.
- La página del .zip pasó de 1,249,864 a 1,250,952 caracteres: el tope de la prueba sube de 1.25 a 1.3 MB.
- Falta (siguientes bloques): vistas con nombre y secuencia de vuelo (como dron, 2.5 s por vista); títulos sobre el
  modelo; alinear esfera y modelo para entrar «volando» a la misma vista; color de fondo o cielo; que la música y la
  narración esperen mientras la maqueta está abierta; modelos de más de 95 MB (subida por partes).
- Revisión completa (maquetas, línea guía y lo de Diego y KANO juntos): 147 de 148. La que falló es «Pro: tiene todas
  las herramientas nuevas… su tutorial la primera vez»: en Interfaz salen dos tutoriales nuevos seguidos (el del logo en
  la carga y el del ícono de la pestaña); con la máquina de pruebas cargada el segundo seguía abierto cuando la prueba
  pasaba a Publicar, y leía ese en lugar del de estadísticas. No es falla de Mozari: la prueba ahora cierra todos los de
  Interfaz antes de seguir y, corrida sola, pasa. (Esa misma prueba ya había fallado igual una vez en la tarde.)

## 1 dic 2026 · Maquetas digitales: botón «Subir maqueta 3D» en Panoramas

- Pedido de Amar (1 dic, ya con la maqueta en su Laboratorio): «¿cómo se sube el modelo .glb? No entiendo… crea un botón
  para eso porque no se entiende». Media → Maqueta no se encontraba.
- En Panoramas → Lista, junto a «Subir esferas», sale la tarjeta «Subir maqueta 3D» («El modelo 3D de tu proyecto en .glb
  (el que exportas de Metashape)…»). Un clic lleva a Media → Maqueta y abre el selector del archivo en el mismo clic. Con
  el modelo ya puesto la tarjeta dice «Maqueta 3D · N de M esferas puestas en «nombre»» y abre la Maqueta.
- Solo para quien tiene la maqueta en su Laboratorio. La tarjeta es del estudio (no va en la página del .zip).
- Revisión completa: 148 de 148 pruebas pasaron.

## 2 dic 2026 · Maquetas: conectar una esfera con 3 puntos (como en 3DVista) y entrar volando a ella

- Pedido de Amar (1 dic, noche): «necesitas ubicar 3 puntos de tu esfera y 3 puntos del modelo… se genera un hotspot y ese
  hotspot ya está conectado con referencia de dirección… cuando piques ese hotspot sientas la inmersión, que te vas de la
  realidad al 3D». Quiere también conservar lo de «Maqueta» arriba.
- En el estudio (Media → Maqueta): se elige la esfera en la tira y «Conectar con 3 puntos». La esfera se abre a la derecha
  del modelo. Se da clic en algo de la esfera (una esquina, un poste) y luego en lo mismo en el modelo, 3 veces; los puntos
  salen numerados y de color (verde, azul, naranja) en los dos lados. Arrastrar en la esfera la gira (no pone punto).
  Con los 3 y 3, Mozari calcula desde dónde se tomó la esfera y hacia dónde mira: su punto en la maqueta pasa a ese lugar y
  dice si empatan («Listo: quedó conectada (empatan a 0.8°)», o «no empatan bien» si pasa de 4°). «Probar la entrada» hace
  el vuelo en el modelo. «Borrar puntos» empieza de nuevo (quita la conexión; su punto se queda donde estaba). Mini
  tutorial la primera vez (clave «nuevo-maqueta-3p»), y «¿Cómo se usa?» lo repite.
- En el tour: tocar el punto de una esfera conectada ya no corta: la cámara vuela 1.7 s hasta donde se tomó la esfera,
  mirando hacia su vista de inicio y con su mismo zoom, y a mitad de la llegada entra a la esfera. Al abrir la maqueta
  desde una esfera conectada, empieza dentro de ella y sale volando a la vista de inicio. Las esferas sin conectar siguen
  igual (un clic).
- Cómo se calcula: se supone la esfera nivelada (como salen las de dron y las de tripié), así que las incógnitas son 4: el
  lugar (x, y, z) y el giro. Se ajusta por mínimos cuadrados (Levenberg-Marquardt) desde varios arranques y se queda el
  mejor. Con puntos exactos sale el lugar exacto (300 de 300 casos al azar). Con clics imprecisos (medio grado) el lugar
  puede moverse más si los 3 puntos están juntos: por eso el paso 3 dice «separados entre sí».
- Datos: `proyecto.maqueta.alin = { esfera: { esfera: [[yaw, pitch] ×3], modelo: [[x, y, z del archivo] ×3], error } }`.
  Se guardan los puntos, no el resultado: el lugar se vuelve a calcular al abrir (si se endereza el modelo con «Girar 90°»
  sigue sirviendo). También se guarda el lugar en `pins` para que la maqueta funcione igual en el estudio.
- La librería (`estudio/lib/maqueta.js`) suma `resolver3`, `dirEsfera`, `rotY` y, en el visor, `resolver`, `volarDentro`,
  `ponerDentro`, `marcas`. Arreglo de paso: poner los puntos borraba las marcas numeradas (ahora cada uno quita solo lo suyo).
- Sigue pendiente de las maquetas: vistas con nombre y secuencia de vuelo, títulos sobre el modelo, color de fondo o cielo,
  modelos de más de 95 MB. No se probó con un modelo real de Metashape: falta que Amar lo pruebe con el suyo.
- Revisión completa: 149 de 149 pruebas pasaron (con la prueba nueva de los 3 puntos).

## 2 dic 2026 · El Reel ya no se atora en Safari; 3 voces por tour al mes y aviso de tener el guion listo

- Reporte de vlady hdz (2 dic, Desarrollos, Safari 27 en Mac, tour INSOINCE): «Al momento de crear el reel no lo descarga y
  se queda atorado en el 1%… media hora». Causa: el video se arma cuadro por cuadro con WebCodecs y, para no llenar la
  memoria, se esperaba a que la fila del codificador bajara de 4 antes de mandar el siguiente cuadro. El codificador de
  Safari se guarda varios cuadros antes de soltarlos y su fila no baja hasta que suelta: Mozari esperaba para siempre en
  el cuadro 5 (el «1 %»). Arreglo: se espera hasta 1.5 s; si la fila no baja, ya no se le espera y, cada 30 cuadros que
  no han salido, se le pide que suelte lo que tiene (flush) y el siguiente cuadro va completo (clave). Si ni así suelta en
  un minuto, se avisa en lugar de quedarse dando vueltas. Lo mismo sirve para «Animar» (usa el mismo armado). La prueba
  del Reel ahora imita ese codificador (guarda los cuadros hasta el flush) y el reel tiene que salir. No se pudo probar en
  un Safari de verdad desde aquí.
- Reporte de vlady hdz (mismo día): «me gustaría tener más oportunidades de editar la voz… a veces trato de corregir la
  forma en que se pronuncia… ya no me lo permite». Amar: «poner una mención de que solo cuentas con un número limitado de
  generaciones… que recomendamos tener tu guion ya preparado», y «analizar el consumo y agregar una opción más».
  Consumo al 2 dic: diciembre va en 4,180 letras de 90,000 de todo Mozari; ElevenLabs (plan Creator) en 22,846 de 300,000
  créditos del periodo (se renueva el 6 dic). Cada voz es de 1,200 letras como máximo y siguen los topes por cuenta (Pro
  5,000 y Desarrollos 12,000 letras al mes), así que una voz más por tour no pone en riesgo nada.
  Cambio: cada tour crea 3 voces al mes (eran 2; en inglés también 3). Arriba del texto de la voz sale: «Cada tour crea
  hasta 3 voces al mes. Ten tu guion listo y revisado antes de crearla. Si una palabra suena rara, escríbela como se
  pronuncia.» Las pruebas de voz y de créditos pasan a 3 (la cuarta es la que pide créditos comprados).
- Contestados el mismo día: Jesús Mayorga (línea guía), Diego Ponce (tour que se recargaba en el celular), José Sánchez
  (aviso de la música que no se veía) y OBED (idea: poner su propio link al final del Reel; quedó anotada, no se hizo).

## 3 dic 2026 · Maquetas: hotspots solos entre las esferas conectadas; el botón de 3 puntos se ve de entrada

- Amar, en video (Loom «Cómo definir el punto de inicio en Maqueta»): «en relación a todas las conexiones, aparezcan también
  sus hotspots en las esferas… que conectes todo al modelo y que ya esté conectado entre sí en las direcciones correctas».
  Y luego: «solo sería el de que los hotspots vivan en otras esferas» (lo del punto de inicio ya existe: «Guardar esta
  vista» y «Empezar el tour en la maqueta»).
- Ahora: al conectar una esfera con 3 puntos, en ella sale un hotspot hacia cada una de las otras esferas conectadas, justo
  donde está la otra (con el lugar y el giro que salen de los 3 puntos), y en las otras uno de regreso. Son hotspots
  normales (se editan, salen en el tour y en el .zip; llegan mirando al frente), marcados `mq: true`: se mueven solos si se
  vuelve a conectar, se quitan si la esfera deja de estar conectada («Borrar puntos», «Quitar su punto», «Quitar» la
  maqueta) y se recalculan con «Girar 90°». Si de A a B ya había un hotspot hecho a mano, se respeta y no se crea otro.
  El aviso de la conexión dice cuántos tiene («Ya tiene 1 hotspot hacia las otras esferas conectadas»).
- Amar (3 dic): «no veo nada de los 3 puntitos». Sí estaba, pero «Conectar con 3 puntos» solo salía después de elegir una
  esfera en la tira. Ahora, al abrir Maqueta, ya queda elegida la primera esfera sin punto (o la primera) y el botón se ve
  de entrada. Y «Subir modelo (.glb)» pasa a botón verde con flecha («no te invita a picarle»).
- Amar (3 dic, en su iPhone, tour «fotogramétrico»): «de la maqueta le picas a una esfera, pero primero entra el preview de
  otra esfera y ya después se teletransporta a la que estás picando… pierde dimensión al 100%». Causa: al final del vuelo
  se cambiaba de esfera y el tour, para tapar el cambio, pone una foto de la esfera de ANTES que se desvanece cuando la
  nueva ya está nítida; como la maqueta se iba en ese mismo momento, lo que se veía era la esfera anterior y luego el salto.
  Arreglo: la esfera nueva se abre desde que empieza el vuelo, detrás de la maqueta (que tapa todo), y la maqueta se va
  cuando la esfera nueva ya está nítida (máximo 1.5 s; si el vuelo termina antes, espera hasta 2.5 s). Del 3D se pasa
  directo a la esfera, mirando a lo mismo. Igual con las esferas sin 3 puntos. Las pruebas de maquetas vigilan que, cuando
  la maqueta empieza a irse, ya no esté la foto de la esfera de antes.
- Revisión completa (todo este lote junto): 148 de 149. La que falló es «Transiciones inmersivas… precarga todas las
  esferas…»: mide qué tan rápido llega la esfera nueva a la mitad del cambio (pide que vaya frenando) y con la máquina de
  pruebas cargada midió 0.89×. Corrida sola pasa (llega desde 0.73×): es de tiempos, no de estos cambios (no tocan las
  transiciones).

## 3 dic 2026 · Importar de 3DVista (Laboratorio, nace «Solo yo»)

- Pedido de Amar: «tengo varios tours en 3DVista que ya me pasé mucho tiempo de construcción… no es viable volverlos a
  armar… lo que quiero es una carpeta de esas, literalmente ponerla, que se convierta y que lo abra Mozari y lo interprete».
  Probado contra su proyecto ENZA ZADEN 2026 (41 esferas, 1.9 GB).
- Qué se elige: la carpeta del PROYECTO de 3DVista (no la del tour exportado): trae project.vtp, media/panoramas con las
  fotos originales, hotspots/ (call-outs y logos), popups/ (fichas técnicas) y media/audios. project.vtp es un .zip con
  script.js, un JSON con todo el proyecto. Se lee en el navegador (lector de .zip propio, con DecompressionStream).
- Qué pasa a Mozari: cada esfera con su foto original, su nombre, su vista de inicio y su ajuste de color (la matriz de
  color de 3DVista se aplica al hacer las piezas de la esfera; sin ella la esfera sale igual que siempre); hotspots que
  llevan a otra esfera → hotspots de Mozari («ver de frente» al llegar); los que abren una ficha (popup de imagen) →
  «Imagen en ventana»; páginas web → «Página en ventana»; las imágenes (call-outs, logos, puntos) → imágenes en 3D con su
  tamaño (ancho angular de 3DVista) e inclinación; la música; la primera esfera es la de inicio y el tour toma el nombre de
  la carpeta. En ENZA ZADEN: 41 esferas, 311 hotspots, 80 fichas, 418 imágenes, 4 páginas, la música.
- En 3DVista muchos hotspots son una zona casi invisible (opacidad 0.01) junto a su imagen: la acción de la zona pasa a la
  imagen sin acción más cercana (a 15° o menos); si no hay imagen cerca, queda como hotspot de Mozari.
- No pasa: la interfaz de 3DVista (botones, menús), los íconos animados (se usa el hotspot de Mozari), los textos de 3DVista
  (se avisa cuántos), el video y lo que use pose/giro de la esfera (ENZA no tiene).
- Ángulos: 3DVista usa grados, yaw a la derecha y pitch hacia arriba; Mozari radianes y pitch hacia abajo. Se comprobó
  sobre la foto aérea de ENZA (las zonas «Campo abierto» caen sobre el campo). Inclinación de las imágenes: inclinar =
  −rotationX, girar = −rotationY (el eje vertical va al revés); falta que Amar compare con su tour de 3DVista.
- Si se corta: al volver a elegir la carpeta sigue donde se quedó (P().de3dv guarda qué esfera de 3DVista es cuál y las
  imágenes ya subidas); las capas importadas llevan de3dv: true y se reponen completas; las que hizo el usuario no se tocan.
- Dónde: Mis Tours → «Importar de 3DVista» (crea el tour y lo abre con el importador) y, en un tour vacío o ya importado,
  Panoramas → Lista. Mini tutorial «nuevo-3dvista». Prueba nueva con un proyecto armado como los de 3DVista.

## 3 dic 2026 · Maquetas: los hotspots entre esferas conectadas salen solos también en tours conectados de antes

- Amar: «no ha quedado listo lo de los hotspots». Su tour «fotogramétrico» tenía E1, E2 y E3 conectadas con 3 puntos
  (empatan a 0.26°, 0.39° y 0.18°) desde antes de que existieran estos hotspots, y solo se creaban al volver a conectar.
  Ahora, al abrir el tour en el estudio, si hay 2 o más esferas conectadas se ponen (o se acomodan) solos, sin entrar a la
  Maqueta. Se calculan sin abrir el modelo: las direcciones entre esferas solo dependen del giro del modelo, no de dónde
  esté. En el tour publicado salen al volver a publicar.

- Revisión completa: 150 de 150 pruebas pasaron (3 dic 2026).

## 3 dic 2026 · Aviso al dueño de cada venta

- Amar: «revisa por qué no me llegan notificaciones de cuando alguien paga el software… Daniel Aguirre acaba de comprar y
  no me aparece». El pago sí entró (Desarrollos, $3,493 MXN por Stripe, licencia activa a los 2 minutos y en Panel de
  dueño → Pagos). Lo que faltaba era el aviso: Mozari solo le manda al cliente su correo de compra; Mercado Pago («Pago
  aprobado») y PayPal («Recibió $…») le avisan por su lado, pero Stripe solo le avisa de las transferencias a su banco.
- Ahora, al activarse cada orden pagada (Stripe, PayPal o Mercado Pago), le llega a su correo (ADMIN) «Mozari · Nueva
  venta: <qué> · <cuánto> · <quién>», con quién, qué, cuánto, por dónde, el cupón si hubo y la orden; contestar le
  escribe al cliente. Sale por el mismo enlace de correo que los reportes de error (reportes@mozari.app), que sí le llegan.
  Una vez por orden (la orden guarda avisoDueno). Los regalos con cupón (sin cobro) no avisan. Si el correo falla, la
  venta y la licencia quedan igual. La prueba del Panel de dueño → Pagos revisa que el aviso salga una vez y que revisar
  los pagos no lo repita; la de los links de regalo, que un regalo no avise.

- Fuera de Mozari, el mismo día: en Stripe (Preferencias de comunicación) se prendió «Successful payment receipt» por
  correo y push; en el iPhone de Amar, Gmail entregaba las notificaciones en «Resumen programado» (8 am y 6 pm) y pasó a
  «Entrega inmediata» (avisa los correos de Principal, donde caen los de Mozari).
- Revisión completa: 150 de 150 pruebas pasaron (3 dic 2026).

## 4 dic 2026 · Maquetas digitales sale del Laboratorio: Desarrollos y sus testers

- Amar: «quisiera sacar lo de maquetas digitales de mi laboratorio y dejarlo a los de Desarrollos y a los que te pasé que iban
  a ser testers; ojo, si uno de los que te pasé no ha pagado solo va a ser test unos días y se lo quitamos».
- En el Laboratorio cada función tenía un solo modo: o «Probadores» o «Solo Desarrollos». Ahora la lista de probadores también
  cuenta en «Solo Desarrollos» y en «Pro y Desarrollos»: la ven los de la licencia y, además, los correos de la lista
  (aunque no la tengan). En el panel, en esos modos sale «Además, tus probadores…» con su lista. Al pasar a uno de esos
  modos la lista se conserva; para quitar a alguien basta borrarlo de la lista. En producción ninguna función en esos
  modos traía una lista vieja, así que nadie ganó acceso de más.
- Maquetas: «Solo Desarrollos» + sus 4 testers (Alberto/GEOINGENIEROS, Axel Brena, Jesús Mayorga e Iram Correa). Al 4 dic
  solo Jesús pagó Desarrollos; Alberto está en cuenta de prueba (solo tester) y Axel e Iram tienen Desarrollos de cortesía.
- La prueba de Equipo («Solo Desarrollos») revisa que el panel deje poner probadores, que el probador la reciba sin la
  licencia, que una cuenta Pro fuera de la lista no, y que al quitarlo de la lista la pierda.

## 4 dic 2026 · Equipo: una persona por tour, y las demás se compran (Laboratorio «equipo-extra»)

- Amar: «¿cuántos compañeros puedes agregar?» (eran 5 por tour) → «no mames 5, redúcelo a 1… porque si no, entre 5 pueden
  comprar una licencia» → «y que cueste si quieres agregar alguno» → precio: «$1,990 MXN» (pago único).
- Ahora cada tour trae 1 persona en su equipo. Si ya la tiene, no sale el campo para invitar y el servidor no deja otra
  («Cada tour puede tener una sola persona en su equipo. Quita a la que está para invitar a otra»). Los equipos que ya
  tenían más personas se quedan como están; solo ya no se puede invitar a otra. La cuenta del dueño de Mozari sigue con 5.
- Persona extra (Laboratorio «equipo-extra», nace «Solo yo», con su mini tutorial): con el equipo lleno, a una cuenta
  Desarrollos le sale «Agregar otra persona» → ventana de pago «Una persona más en tu equipo» ($1,990 MXN o $119 USD, pago
  único, sin cupones). Cada lugar comprado suma 1 en el equipo de todos sus tours (perfil.equipoExtra). Sale en el Panel de
  dueño → Pagos, le llega su correo de compra al cliente y a Amar el aviso de «Nueva venta».
- La prueba de Equipo revisa con una cuenta Desarrollos: que no deje una segunda persona, que sin la función no salga el
  botón, el mini tutorial, la compra, que entre la segunda persona y no una tercera, y que la venta salga en Pagos.

- Revisión completa: 150 de 150 pruebas pasaron (4 dic 2026).

## 4 dic 2026 · Reportes: lotes encimados que no se podían borrar; puntos de la maqueta que se veían a través del modelo

- vlady hdz (Desarrollos, tour «RANCHO DOLORES 2», Panoramas → Capas): «me aparece una manzana sobrepuesta y no la puedo
  quitar». En la esfera «LOTES» había 8 lotes de la Manzana 1 que no eran de su manzana de esa esfera: apuntaban a la
  Manzana 1 de la esfera «CENTRO» (que no está en «LOTES»). Quedaban encimados sobre la Manzana 2 y no se podían borrar
  («Este lote es parte de una manzana. Quita lotes desde la manzana», y esa manzana no estaba ahí). Causa: al recalcular
  una manzana, sus lotes se escribían en la esfera abierta aunque la manzana fuera de otra esfera. Arreglo: una manzana
  (o plano de lotes, o edificio) solo recalcula sus lotes en su propia esfera; y al abrir el tour, los lotes de una
  manzana que está en otra esfera se quitan (son esa copia rota) y los de una manzana que ya no existe en ninguna esfera
  quedan como lotes sueltos, que sí se pueden borrar. En el tour publicado se quitan al volver a publicar.
- GEOINGENIEROS MEXICO (tester de Maquetas, cuenta de prueba): «se ve extraño cuando los botones de las esferas se ven en
  pantalla cuando deberían cubrirse por el modelo». Los puntos son botones encima del modelo y se veían siempre. Ahora,
  al quedarse quieta la cámara (y cada 250 ms mientras se mueve) se dibuja la profundidad del modelo en una imagen chica
  y, donde está cada punto, se ve si el modelo queda antes: en el tour el punto se esconde; en el estudio se atenúa,
  para seguir encontrándolo. Un punto puesto sobre el modelo no cuenta como tapado.
- OBED (Desarrollos): ideas — plano 2D y mapa satelital dentro del tour, y poder esconder la lista de esferas del menú.
  Ya existe «Plano con radar» (Media → Planos); el mapa satelital está en prueba («Ubicación en satélite», Laboratorio);
  esconder la lista de esferas quedó anotado, no se hizo.
- Pruebas nuevas: «Lotes sueltos de una manzana de otra esfera…» y, en la de Maquetas, un punto debajo del terreno que en
  el estudio se atenúa y en el tour se esconde.

- Revisión completa: 151 de 151 pruebas pasaron (4 dic 2026).
