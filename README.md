# Portfolio de Ignacia Mordentti

Sitio estático (HTML, CSS y JS, sin build). Cada push a `main` se publica en Vercel.

## Estructura

```
index.html            Inicio: hero, proyectos (tira + lista), sobre mí, contacto
producto.html         Plantilla de producto (Vercel la sirve en /proyectos/<slug>)
products.json         Los datos de todos los productos
products/<slug>/
  final/              Fotos y renders del objeto terminado
  proceso/            Taller, pruebas, despieces, videos de fabricación
  bocetos/            Bocetos y dibujos
assets/css, assets/js Estilos y animaciones (GSAP + ScrollTrigger, Lenis, Three.js)
```

## Sumar un producto

1. Crear `products/<slug>/final`, `proceso` y `bocetos`.
2. Exportar cada imagen en WebP en dos tamaños: `nombre.webp` (1600 px) y `nombre-sm.webp` (800 px).
3. Copiar un bloque en `products.json` y completar los textos. Las rutas van sin extensión
   (ej. `products/domus/final/final-01`).
4. Modelo 3D (opcional): poner el `.glb` en la carpeta del producto y en `"modelo"`
   escribir la ruta, por ejemplo `"products/domus/modelo.glb"`. Si el modelo tiene las piezas
   separadas (tapa, vaso, base…), la vista explotada las abre solas al scrollear.

Lo que figura entre `[CORCHETES]` en `products.json` es un dato que falta completar; en el sitio
se ve resaltado.
