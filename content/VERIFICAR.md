# Revisión de los apuntes con el libro

Los apuntes de los capítulos 2 a 15 se escribieron primero a partir de las
lecciones del curso. Después se compararon con *Medical Instrumentation:
Application and Design* (5.ª ed., adaptación india), cuya numeración de
secciones coincide con la del curso. Se revisaron todos los datos que
estaban marcados como dudosos y ya no queda ninguno pendiente; el resto del
texto de los apuntes aún no se ha contrastado frase por frase.

## Corregido

- **Cap. 4 (§4.1):** el libro llama al microcontrolador «computadora en un
  chip»; se quitó el término SoC, que no usa.
- **Cap. 5 (§5.1):** el potencial de reposo va de −40 a −90 mV (no de −50 a
  −100).
- **Cap. 5 (§5.8):** bandas del EEG según el libro: delta < 3,5 Hz, theta
  4–7 Hz, alfa 8–13 Hz, beta 14–30 Hz (hasta 50 Hz).
- **Cap. 6 (§6.4):** los ≈ 30 kΩ a 10 Hz son de un electrodo de goma de
  silicona con níquel y carbono, no de «un electrodo polarizable».
- **Cap. 6 (§6.9):** las puntas de los microelectrodos miden de 0,05 a 10 μm.
- **Cap. 6 (§6.11):** los consejos prácticos se reescribieron con los del
  libro (mismo metal, alivio de tensión en el cable, rectificación por el
  bisturí eléctrico).
- **Cap. 7 (§7.6):** el EMG va de 100 μV a 90 mV y de 25 Hz a varios kHz.
- **Cap. 8 (§8.6):** con el sello roto, el sensor transcutáneo marca unos
  155 mmHg (no 150).
- **Cap. 10 (§10.7):** se trabaja hacia 100 kHz porque hace falta más de
  1 mA para una buena relación señal–ruido y a esa frecuencia no se siente, y
  porque la impedancia piel–electrodo baja unas 100 veces.
- **Cap. 11 (§11.6):** el libro no dice que el FEF25–75 % sea «el más
  sensible», sino que, a diferencia del FEV₁, sirve como indicador de las vías
  pequeñas.
- **Cap. 13 (§13.17):** el libro nombra yodo (rayos X y TC), gadolinio
  (resonancia) y microburbujas (ultrasonido); se quitó el bario de los
  apuntes y del ejercicio de emparejar.
- **Cap. 15 (§15.11):** según las pruebas de NFPA 99, el LIM debe dar la
  alarma al llegar a 5 mA de corriente de riesgo total y no antes de 3,7 mA
  (el ejemplo de §15.3 usa 2 mA); apuntes y ejercicio usan 3,7 a 5 mA.

## Confirmado sin cambios

- Cap. 2: el LVDT como uso del demodulador sensible a la fase. Los 140 dB
  del ejemplo de ECG son un cálculo del curso (CMRR = 10⁷), no una cifra del
  libro.
- Cap. 3: λm = 9,66 μm a 300 K; 140 frente a 2,3 pC/N (≈ 60 veces);
  sensores de radiación térmicos y cuánticos.
- Cap. 4: UART, SPI, I²C y CAN; Eversense implantado con transmisor sobre la
  piel.
- Cap. 5: Nernst ≈ 61,5 mV por década a 37 °C; −85 mV en el ventrículo.
- Cap. 7: limitadores con diodos, Zener y tubos de gas; τ = 3,3 s y 0,05 Hz.
- Cap. 8: 98 % del O₂ unido a la hemoglobina; 660 y 805 nm.
- Cap. 9: tercer ruido (fin del llenado rápido) y cuarto (contracción de las
  aurículas, solo en el fonocardiograma); presión enclavada como reflejo de la
  aurícula izquierda; tonometría.
- Cap. 10: titanato–zirconato de plomo.
- Cap. 11: 47 mmHg de vapor de agua; calibración cada 1 a 3 meses del
  analizador fotoacústico; VD/VT con PaCO₂ y PECO₂ (problemas 11.33 y de
  opción múltiple).
- Cap. 12: ≈ 1 % de átomos excitados y litio como estándar interno; cuarzo
  por debajo de 350 nm; tres aberturas con votación y corrección por
  coincidencia; MCV, MCH y MCHC a partir de HCT, RBC y Hb (problema 12.8).
- Cap. 13: criterio de SNR > 4; radiografía de tórax ≈ 4 × 10⁻⁴ Sv
  (≈ 25 días de fondo); 10⁵ a 10⁶ fotones en medicina nuclear.
- Cap. 14: 2,8 V y 120 ms del marcapasos; 5 a 30 J del desfibrilador
  implantable y 30 ms tras la onda R; corte con onda continua y coagulación
  con pulsos.
- Cap. 15: 40 mV, 6 mA del GFCI, 0,15 Ω, fugas de 50 μA y 10 μA.
