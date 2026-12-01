# Keda-Bar

Sitio web de una sola página para Keda-Bar, hecho con HTML, CSS y JavaScript, sin paso de compilación. El contenido se administra desde `/admin/` y se guarda en [Supabase](https://supabase.com). El panel usa la librería `supabase-js` desde jsDelivr.

## Verlo en local

Abre `index.html` en el navegador.

## Estructura

- `index.html`: contenido de la página
- `css/estilos.css`: estilos (los colores y fuentes están en `:root`)
- `js/main.js`: menú móvil y carrusel
- `js/config.js`: dirección y clave pública de Supabase
- `js/datos.js`: carga productos, ofertas, carta y contacto
- `admin/`: panel de administración
- `supabase/esquema.sql`: tablas, reglas de acceso y almacenamiento de fotos
- `img/`: imágenes en WebP (`slider2.jpg` se usa en la vista previa al compartir)

## Configurar Supabase (una sola vez)

1. Crea una cuenta y un proyecto en https://supabase.com.
2. En **SQL Editor**, pega todo `supabase/esquema.sql` y ejecútalo.
3. En **Authentication**, desactiva el registro de usuarios nuevos y crea tu usuario con correo y contraseña (marcado como confirmado).
4. Dale permiso de administrador, cambiando el correo por el tuyo:

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'tu-correo@ejemplo.com';
   ```

5. En la configuración del proyecto (API), copia la URL y la clave **publishable** (o **anon**) en `js/config.js`. Nunca uses la clave **secret** ni **service_role**.
6. Abre `admin/`, inicia sesión y guarda primero **Datos del bar**: así queda registrada tu zona horaria para el vencimiento de las ofertas.

Para probar en tu equipo, sirve la carpeta con `python -m http.server` y abre http://localhost:8000/admin/.

Mientras `js/config.js` esté vacío, la web muestra el contenido de ejemplo del HTML. Los textos de portada, Nosotros y Servicios se siguen editando en `index.html`.

## Comprobaciones de seguridad después de configurar

- [ ] Sin iniciar sesión, una oferta vencida o futura y un producto oculto no aparecen en la web
- [ ] Un usuario que no está en `admins` no puede entrar al panel

## Pendiente antes de publicar

- [ ] Reemplazar los textos de Nosotros y Servicios
- [ ] Cargar productos, carta, moneda y datos de contacto desde el panel
- [ ] Quitar el aviso "Versión en construcción" de `index.html`
- [ ] Confirmar los derechos de uso de las fotos y de las marcas de las botellas
- [ ] Revisar la advertencia legal sobre consumo de alcohol según el país

## Publicar con GitHub Pages

En el repositorio: **Settings → Pages → Deploy from a branch**, elige `master` y la carpeta `/ (root)`.
