---
title: "Almacenamiento con baterías para centros de datos y respaldo UPS"
summary: "Los centros de datos y las instalaciones de coubicación usan almacenamiento con baterías para atravesar perturbaciones de red y cubrir el intervalo hasta que arrancan los generadores de respaldo. Oliter suministra baterías de rack 3U de 51,2 V 100 Ah, gabinetes de rack de 204,8 V 100 Ah y BESS contenedorizado para respaldo UPS, reducción de picos e integración de renovables. Los ingenieros adaptan cada batería a la tensión de la barra DC del UPS, la autonomía requerida y las condiciones del sitio."
seoTitle: "Almacenamiento en centros de datos y respaldo UPS | Oliter"
metaDescription: "Almacenamiento en centros de datos: baterías de rack Oliter de 51,2 V y 204,8 V más BESS contenedorizado para respaldo UPS, cálculo de autonomía y documentación de proyecto."
lastmod: "2026-12-21"
published: true
noindex: false
order: 1
image: "/images/solutions/data-center-power.jpg"
imageAlt: "Pasillo de centro de datos con racks de servidores y una fila de gabinetes de baterías en primer plano"
industries:
  - "Centros de datos"
  - "Coubicación"
  - "IT financiero"
  - "Computación en el borde"
recommendedProducts:
  - "rack-51-2v-100ah"
  - "hv-rack-204-8v-100ah"
  - "containerized-bess-mw"
stats:
  - value: "51.2–204.8 V"
    label: "tensión nominal de la gama de baterías de rack"
  - value: "5.12–20.48 kWh"
    label: "capacidad por módulo o gabinete de rack"
  - value: "500 kWh–2 MWh"
    label: "configuraciones de contenedor de tipo energía"
faq:
  - question: "¿Cuánta autonomía necesita el UPS de un centro de datos?"
    answer: "Los centros de datos empresariales y de coubicación suelen especificar de cinco a quince minutos de autonomía para atravesar perturbaciones breves de red y cubrir el intervalo hasta que los generadores de respaldo asumen la carga. Los sitios con redes poco fiables o sin generadores pueden especificar treinta minutos o más. La autonomía depende de la carga crítica, la eficiencia del UPS, la tensión de fin de descarga de la batería y la temperatura, por lo que debe dimensionarse a partir del perfil real de carga del UPS y no de una regla empírica."
  - question: "¿Debo usar una batería de rack de 51,2 V o un gabinete de rack de 204,8 V?"
    answer: "Un módulo 3U de 51,2 V 100 Ah sirve para cadenas de UPS de 48 V, gabinetes de tipo telecomunicaciones y ampliaciones modulares en las que cada módulo se añade por separado. Un gabinete de 204,8 V 100 Ah sirve para sistemas UPS más grandes que aceptan una barra DC de alta tensión y se benefician de menor corriente, cables más finos y menos cadenas en paralelo. La ventana de entrada DC del UPS y el espacio disponible en el rack deciden cuál encaja mejor."
  - question: "¿Puede un BESS contenedorizado sustituir a los generadores diésel como respaldo?"
    answer: "Un BESS contenedorizado puede asumir una parte importante del servicio de respaldo, sobre todo en cortes breves y en la reducción diaria de picos, pero que sustituya a los generadores depende de la autonomía requerida, el almacenamiento de combustible, los permisos de los generadores y las normas de interconexión a la red. Muchos campus usan un contenedor para reducción de picos y cortes breves mientras mantienen los generadores para apagones prolongados."
  - question: "¿Cuál es la diferencia entre baterías VRLA y LiFePO4 para el UPS de un centro de datos?"
    answer: "Las baterías VRLA tienen el menor coste inicial, pero necesitan más superficie y peso por kilovatio-hora utilizable y suelen sustituirse cada tres a cinco años en una sala de UPS cálida. Las baterías LiFePO4 de rack entregan más energía utilizable por kilogramo, incluyen un BMS que informa del estado de carga y de las alarmas, y soportan ciclos parciales diarios para la reducción de picos. Antes de convertir, confirme que la barra DC y el cargador del UPS coinciden con la ventana de tensión de 51,2 V o 204,8 V de la batería."
---

## Qué exige realmente el respaldo de un centro de datos

La batería de un UPS de centro de datos tiene una tarea que importa más que cualquier otra: entregar toda la potencia en el instante en que falla el suministro de la red y seguir entregándola hasta que la carga pase a los generadores o se recupere la red. Eso hace decisivos tres parámetros: la potencia disponible, la autonomía real al final de la vida útil y la confianza en que la batería no fallará durante un evento poco frecuente.

Oliter enfoca el almacenamiento para centros de datos desde la barra DC del UPS hacia fuera. Antes de proponer una batería confirmamos la topología del UPS, la tensión DC nominal, la ventana de descarga y la eficiencia del inversor. Después calculamos la configuración de la cadena a la tensión de fin de descarga, no a la tensión nominal, para que la autonomía cotizada siga siendo alcanzable a medida que la batería envejece.

El equipo de ingeniería de Oliter completó en 2026 un proyecto de sustitución de baterías de UPS para el centro de datos de Huatai Securities, un ejemplo de cómo los sitios de IT financiero utilizan nuestras baterías de rack y gabinete para renovar cadenas de respaldo envejecidas sin cambiar la plataforma del UPS.

## Configuraciones de batería recomendadas

| Necesidad del sitio | Producto recomendado | Valoración típica | Por qué encaja |
|---|---|---|---|
| Cadena de UPS de 48 V o ampliación modular de gabinete | [Batería de rack 51.2 V 100 Ah 3U](/es/products/rack-51-2v-100ah/) | 5,12 kWh, carga a 56,8 V, corte a 44,8 V | Formato estándar de 19 pulgadas 3U, acceso frontal, descarga de 100 A |
| UPS de alta tensión o estantería de alimentación con respaldo de batería | [Batería de rack 204.8 V 100 Ah](/es/products/hv-rack-204-8v-100ah/) | 20,48 kWh, 179,2–227,2 V, carga 50 A / descarga 100 A | Diseño de sistema de 1.000 V DC, módulos 3U, gabinete interior IP20 |
| Respaldo de campus, reducción de picos o firmeza renovable | [BESS contenedorizado](/es/products/containerized-bess-mw/) | Tipo energía de 500 kWh–2 MWh, 50 kW–1 MW | Baterías, PCS, EMS y refrigeración por aire forzado integrados de fábrica |

Para una arquitectura de 48 V, el módulo 3U cabe en un gabinete estándar de 19 pulgadas y se mantiene desde el frontal. Para un UPS de alta tensión, el gabinete de 204,8 V presenta una batería de 20,48 kWh en un recinto de 600 × 600 × 1.100 mm. Cuando el sitio necesita escala de megavatios-hora, la plataforma de contenedor se ofrece en recintos de 20 a 40 ft con configuraciones de tipo energía o de tipo potencia.

## Dimensionar por autonomía, no solo por kilovatios-hora

La autonomía es función de la carga, la energía utilizable y la corriente de descarga. Una batería de 20,48 kWh no entrega 20,48 kWh al UPS a plena potencia: la reserva del BMS, la eficiencia del inversor, las pérdidas de cable, la tensión de fin de descarga y el margen de capacidad al final de la vida útil reducen la energía disponible para la carga de IT.

Utilice esta secuencia para una primera estimación:

1. Confirme la carga crítica en kW a la salida del UPS y la eficiencia del UPS a carga parcial.
2. Divida por la eficiencia DC-AC y la profundidad de descarga permitida para estimar la energía DC por minuto.
3. Añada un margen de diseño por envejecimiento de celdas y temperatura; dimensione para la capacidad al final de la vida útil y no para la inicial.
4. Compruebe que las corrientes de descarga continua y de pico permanecen dentro de los límites del BMS a la temperatura de funcionamiento mínima prevista.
5. Confirme la ventana de tensión de la cadena frente a los ajustes de carga y corte del UPS.

Nuestra guía sobre [almacenamiento con baterías para centros de datos](/guides/battery-storage-for-data-centers/) desarrolla un ejemplo de autonomía y explica por qué las cadenas de alta tensión reducen las pérdidas de cable.

## Seguridad, monitorización y documentación de proyecto

La ubicación de la batería importa tanto como su capacidad. Una batería LiFePO4 de rack pertenece a una sala de equipos ventilada o a una sala de baterías dedicada con detección de incendios, medios de extinción adecuados y acceso libre para mantenimiento. El BMS debe integrarse con la monitorización del sitio para que la tensión de celda, la temperatura, el estado de carga y los eventos de alarma sean visibles para el personal de operaciones.

Para la aprobación del proyecto, Oliter suministra las fichas técnicas de los modelos, la documentación de ensayo IEC 62619 y UN 38.3 y las declaraciones que cubren los modelos suministrados. Nuestros [registros de cumplimiento](/compliance/) explican el alcance de cada documento y adaptamos el conjunto documental a los modelos exactos de su orden de compra.

Envíe el modelo de UPS, la carga crítica, la autonomía requerida, la ventana de la barra DC y el rango de temperatura del sitio, y los ingenieros de Oliter devolverán una configuración de cadena, un paquete de documentación y una cotización para su revisión.
