# Vuelos Chile ✈️

Comparador web para consultar vuelos por origen, destino y fechas, filtrando ofertas de:

- LATAM (`LA`)
- SKY Airline (`H2`)
- JetSMART (`JA`)

La interfaz es HTML/CSS/JavaScript y la consulta se ejecuta en una función serverless de Vercel para que las credenciales no queden visibles en el navegador.

## Importante

La aplicación utiliza **Amadeus Flight Offers Search**. La presencia de una aerolínea o tarifa depende del inventario disponible para tu cuenta y entorno de Amadeus. Una aerolínea puede no aparecer en determinadas rutas o fechas aunque venda el vuelo en su web oficial. Por eso la app incluye enlaces directos a las tres compañías.

No conviene consultar directamente las páginas de las aerolíneas desde JavaScript ni hacer scraping: puede fallar por CORS, cambios de diseño, bloqueos automáticos o condiciones de uso.

## 1. Crear las credenciales

1. Crea una cuenta en Amadeus for Developers.
2. Crea una aplicación.
3. Copia `API Key` y `API Secret`.
4. Para comenzar usa el entorno `test`. Para tarifas reales de producción debes solicitar/activar acceso de producción según las condiciones de Amadeus.

## 2. Subir a GitHub

Crea un repositorio nuevo y sube todos los archivos de esta carpeta.

Por línea de comandos:

```bash
git init
git add .
git commit -m "Primera versión comparador de vuelos Chile"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/vuelos-chile.git
git push -u origin main
```

## 3. Publicar en Vercel

1. Entra a Vercel y selecciona **Add New → Project**.
2. Importa el repositorio de GitHub.
3. En **Environment Variables** agrega:

```text
AMADEUS_CLIENT_ID = tu_api_key
AMADEUS_CLIENT_SECRET = tu_api_secret
AMADEUS_ENV = test
```

4. Presiona **Deploy**.

Cuando tengas acceso de producción cambia:

```text
AMADEUS_ENV = production
```

## 4. Probar localmente

Necesitas Node.js 18 o superior.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Luego abre la dirección que muestra Vercel CLI.

## Qué incluye

- Aeropuertos principales de Chile.
- Ida y vuelta o solo ida.
- Hasta 9 adultos.
- Filtro de vuelos directos.
- Resultados con horarios, duración, escalas, cabina y precio.
- Filtros por LATAM, SKY y JetSMART.
- Diseño adaptable a celular y computador.
- Validación de entradas y protección de credenciales mediante backend.

## GitHub Pages

GitHub Pages puede publicar la interfaz, pero **no puede ejecutar** la función `/api/flights` ni ocultar la clave de Amadeus. Para búsquedas en vivo usa Vercel, Netlify Functions, Cloudflare Workers o un servidor propio conectado al repositorio de GitHub.

## Mejoras futuras

- Calendario de precios por días cercanos.
- Búsqueda para niños e infantes.
- Comparación de equipaje por tarifa.
- Alertas de baja de precio.
- Enlaces profundos de compra cuando cada aerolínea entregue una integración autorizada.
- Panel de administración y registro de búsquedas.
