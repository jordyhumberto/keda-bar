// Carga el contenido desde Supabase. Sin configuración se muestra el contenido de ejemplo del HTML.
(async () => {
    const { url, clave } = window.KEDA_SUPABASE || {};
    if (!url || !clave) return;

    // Los textos se insertan con textContent para que nada de la base de datos se interprete como HTML
    const crear = (etiqueta, texto, clase) => {
        const el = document.createElement(etiqueta);
        if (texto) el.textContent = texto;
        if (clase) el.className = clase;
        return el;
    };
    const leer = async consulta => {
        const respuesta = await fetch(`${url}/rest/v1/${consulta}`, { headers: { apikey: clave } });
        if (!respuesta.ok) throw new Error(`Error ${respuesta.status} al leer ${consulta}`);
        return respuesta.json();
    };

    const listaProductos = document.querySelector('#productos .rejilla');
    const carta = document.querySelector('.carta');
    const datos = document.querySelector('.datos');
    // Mientras carga no se muestran los ejemplos
    listaProductos.replaceChildren();
    carta.replaceChildren();

    let moneda = '$';
    const precio = valor => valor == null ? '' : `${moneda} ${Number(valor).toFixed(2)}`;

    const tarjeta = (item, titulo) => {
        const li = crear('li', '', 'producto');
        if (item.foto_url) {
            const img = crear('img');
            img.src = item.foto_url;
            img.alt = titulo;
            img.loading = 'lazy';
            li.append(img);
        }
        li.append(crear('h3', titulo));
        if (item.descripcion) li.append(crear('p', item.descripcion));
        if (item.precio != null) li.append(crear('p', precio(item.precio), 'precio'));
        return li;
    };

    try {
        const [[ajustes = {}], productos, ofertas, items] = await Promise.all([
            leer('ajustes?select=*'),
            leer('productos?select=*&order=orden,nombre'),
            leer('ofertas?select=*&order=termina'),
            leer('carta?select=*&order=orden,nombre')
        ]);
        moneda = ajustes.moneda || moneda;

        listaProductos.append(...productos.map(p => tarjeta(p, p.nombre)));
        if (!productos.length) listaProductos.append(crear('li', 'Pronto publicaremos nuestros productos.', 'vacio'));

        if (ofertas.length) {
            document.querySelector('#ofertas .rejilla').replaceChildren(...ofertas.map(o => {
                const li = tarjeta(o, o.titulo);
                const [anio, mes, dia] = o.termina.split('-');
                li.append(crear('p', `Válida hasta el ${dia}/${mes}/${anio}`, 'vigencia'));
                return li;
            }));
            document.querySelectorAll('[data-ofertas]').forEach(el => { el.hidden = false; });
        }

        const categorias = new Map();
        items.forEach(i => categorias.set(i.categoria, [...(categorias.get(i.categoria) || []), i]));
        categorias.forEach((lista, nombre) => {
            const dl = crear('dl');
            lista.forEach(i => {
                const fila = crear('div');
                fila.append(crear('dt', i.nombre), crear('dd', precio(i.precio)));
                dl.append(fila);
            });
            const bloque = crear('div');
            bloque.append(crear('h3', nombre), dl);
            carta.append(bloque);
        });
        if (!items.length) carta.append(crear('p', 'Pronto publicaremos la carta.', 'vacio'));

        const fila = (titulo, texto, enlace) => {
            const div = crear('div');
            const dd = crear('dd');
            if (enlace) {
                const a = crear('a', texto);
                a.href = enlace;
                a.target = '_blank';
                a.rel = 'noopener';
                dd.append(a);
            } else dd.textContent = texto;
            div.append(crear('dt', titulo), dd);
            return div;
        };
        const seguro = enlace => /^https:\/\//i.test(enlace || '');
        const telefono = (ajustes.whatsapp || '').replace(/\D/g, '');
        const filas = [];
        if (ajustes.direccion) filas.push(fila('Dirección', ajustes.direccion));
        if (ajustes.horario) filas.push(fila('Horario', ajustes.horario));
        if (telefono) filas.push(fila('WhatsApp', ajustes.whatsapp, `https://wa.me/${telefono}`));
        if (seguro(ajustes.instagram)) filas.push(fila('Instagram', 'Síguenos en Instagram', ajustes.instagram));
        if (seguro(ajustes.facebook)) filas.push(fila('Facebook', 'Síguenos en Facebook', ajustes.facebook));
        datos.replaceChildren(...filas);
    } catch (error) {
        console.error(error);
        const mensaje = 'No pudimos cargar esta información. Intenta de nuevo en unos minutos.';
        listaProductos.replaceChildren(crear('li', mensaje, 'vacio'));
        carta.replaceChildren(crear('p', mensaje, 'vacio'));
    }
})();
