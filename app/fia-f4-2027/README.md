# Campeonato FIA F4 2027

La página está disponible en `/fia-f4-2027` y se genera de forma estática con el proyecto Next.js. No necesita una API ni una base de datos propia.

- `page.tsx`: contenido, estructura y metadatos de la página.
- `season.css`: estilos específicos, apoyados en las variables y componentes del sitio.
- `data.ts`: calendario, puntuación, premios y enlaces pendientes. Actualiza `rounds`, `points` y `prizes` con los datos oficiales; asigna las URL definitivas a `registrationUrl` y `regulationsUrl` cuando estén disponibles.
- `public/fia-f4-2027/hero.png`: ilustración de portada y vista previa social, que puede sustituirse por una imagen autorizada.
- Los logos de ADEC y ACC utilizan los archivos existentes `public/sponsors/adec.png` y `public/sponsors/acc.png`; pueden sustituirse por los archivos oficiales definitivos.

No se han añadido enlaces ficticios. Los botones pendientes muestran su estado hasta que se configuren las URL. Publicar la ruta requiere desplegar el proyecto actualizado en el alojamiento habitual.

Para que la imagen de Open Graph use el dominio público correcto, configura `NEXT_PUBLIC_SITE_URL` con el origen del sitio (por ejemplo, `https://tu-dominio.com`) durante la compilación.
