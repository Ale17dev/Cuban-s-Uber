# 🚘 La Botera — El Uber Cubano 🇨🇺

**La Botera** es una aplicación web completa de movilidad urbana adaptada 100% a la realidad cubana: combina **carreras privadas directas**, **regateo de tarifas en tiempo real**, **rutas fijas de almendrones por tramos/piqueras** y **mensajería en motorina**, conectada en tiempo real a **Supabase (PostgreSQL + Realtime)**.

---

## ✨ Características Principales

### 1. Modo Pasajero (`Pedir Máquina`)
- **Flota auténtica cubana**:
  - 🛵 **Motorina Eléctrica** (Mishozuki / Bucatti, ideal sin cola o para mandados/jabas).
  - 🛺 **Bicitaxi Urbano** (tramos cortos en Habana Vieja, Centro Habana y Vedado).
  - 🚘 **Almendrón Clásico** (Chevy 57 / Ford 55 hasta 5 plazas).
  - 🥥 **CocoTaxi Malecón** (panorámico turístico).
  - ❄️ **Confort con Aire (A/C)** (autos modernos con aire frío garantizado).
- **Regateo / Subasta de Tarifa**: El pasajero propone cuánto pagar según la sugerencia de la calle, y los boteros cercanos aceptan al instante o envían contraofertas en tiempo real.
- **Multimoneda y Pagos Cubanos**: Soporte para **CUP**, **USD** y **MLC** con conversión automática según tasa referencial de la calle, más pago con **Transfermóvil (código QR)**, **EnZona** o efectivo.
- **Mapa Interactivo de La Habana**: Toca cualquier esquina o piquera icónica (23 y L Coppelia, Capitolio, FAC, 5ta y 42 Miramar, Alamar, Puente de La Lisa, Aeropuerto T3) para fijar recogida y destino.

### 2. Rutas de Almendrón & Piqueras (`Rutas & Piqueras`)
- Corredores clásicos habaneros trazados en el mapa (**Línea**, **Calle 23**, **Rancho Boyeros**, **Vía Blanca / Alamar**).
- Tablero en vivo de máquinas cargando pasaje en piquera con conteo real de asientos libres/ocupados para separar cupo antes de llegar a la esquina.

### 3. Modo Chofer / Botero (`Modo Botero`)
- Cambia entre distintos perfiles de boteros habaneros y ponte **En la calle / En el garaje**.
- Ve en vivo a los pasajeros "haciendo botella digital", acepta su oferta en un clic o envíales una **contraoferta con tu tarifa y minutos de llegada**.
- **Vocear salida en piquera**: Publica que estás cargando pasaje hacia Playa, Vedado, Alamar o Boyeros e indica cuántos cupos libres te quedan.

---

## 🛠 Stack Tecnológico

- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4 + Lucide Icons
- **Backend en Tiempo Real**: Supabase (`@supabase/supabase-js`) con PostgreSQL, migraciones SQL y canales `postgres_changes` en vivo para `rides`, `ride_offers`, `piquera_departures` y `profiles`.

## 🚀 Desarrollo Local

```bash
npm install
npm run dev
```
