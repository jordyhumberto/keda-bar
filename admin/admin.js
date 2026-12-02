const $ = selector => document.querySelector(selector);
const acceso = $('#acceso');
const panel = $('#panel');
const editor = $('#editor');
const lista = $('#lista');

// Cada campo: [columna, etiqueta, tipo, obligatorio]
const SECCIONES = {
    productos: {
        titulo: 'Productos', singular: 'producto', orden: 'orden',
        campos: [['nombre', 'Nombre', 'text', true], ['descripcion', 'Descripción', 'textarea'], ['precio', 'Precio', 'number'],
            ['foto_url', 'Foto', 'file'], ['orden', 'Orden (menor aparece primero)', 'integer'], ['visible', 'Visible en el sitio', 'checkbox']],
        resumen: f => [f.nombre, f.precio]
    },
    ofertas: {
        titulo: 'Ofertas', singular: 'oferta', orden: 'termina',
        ayuda: 'La última oferta que agregues, si está vigente, aparece como ventana emergente al entrar al sitio.',
        campos: [['titulo', 'Título', 'text', true], ['descripcion', 'Descripción', 'textarea'], ['precio', 'Precio de oferta', 'number'],
            ['foto_url', 'Foto', 'file'], ['inicia', 'Empieza', 'date', true], ['termina', 'Termina (incluido)', 'date', true],
            ['visible', 'Visible en el sitio', 'checkbox']],
        resumen: f => [f.titulo, f.precio, `del ${f.inicia} al ${f.termina}`]
    },
    carta: {
        titulo: 'Carta', singular: 'plato o bebida', orden: 'orden',
        campos: [['categoria', 'Categoría (por ejemplo, Cócteles)', 'text', true], ['nombre', 'Nombre', 'text', true],
            ['precio', 'Precio', 'number'], ['orden', 'Orden (menor aparece primero)', 'integer'], ['visible', 'Visible en el sitio', 'checkbox']],
        resumen: f => [f.nombre, f.precio, f.categoria]
    },
    ajustes: {
        titulo: 'Datos del bar', unica: true,
        campos: [['direccion', 'Dirección', 'text'], ['horario', 'Horario', 'textarea'], ['whatsapp', 'WhatsApp (con código de país)', 'tel'],
            ['instagram', 'Instagram (enlace que empiece con https://)', 'url'], ['facebook', 'Facebook (enlace que empiece con https://)', 'url'],
            ['moneda', 'Símbolo de la moneda', 'text', true]]
    }
};

let cliente;
let actual = 'productos';

function avisar(texto, esError = false) {
    $('#mensaje').textContent = texto;
    $('#mensaje').className = esError ? 'error' : '';
}

function crear(etiqueta, propiedades = {}, ...hijos) {
    const el = Object.assign(document.createElement(etiqueta), propiedades);
    el.append(...hijos);
    return el;
}

// Devuelve los datos o lanza el error. Si no se modificó ninguna fila, faltan permisos o ya no existe.
async function ejecutar(consulta, esEscritura = false) {
    const { data, error } = await consulta;
    if (error) throw error;
    if (esEscritura && !data.length) throw new Error('No se guardó: el registro no existe o no tienes permiso.');
    return data;
}

// Reduce la foto antes de subirla para que el sitio cargue rápido
async function subirFoto(archivo) {
    const imagen = await createImageBitmap(archivo);
    const escala = Math.min(1, 1200 / Math.max(imagen.width, imagen.height));
    const lienzo = crear('canvas', { width: Math.round(imagen.width * escala), height: Math.round(imagen.height * escala) });
    lienzo.getContext('2d').drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    const foto = await new Promise(listo => lienzo.toBlob(listo, 'image/webp', 0.85));
    // Los navegadores que no generan WebP devuelven PNG
    const ruta = `${actual}/${crypto.randomUUID()}.${foto.type.split('/')[1]}`;
    const { error } = await cliente.storage.from('fotos').upload(ruta, foto, { contentType: foto.type });
    if (error) throw error;
    return cliente.storage.from('fotos').getPublicUrl(ruta).data.publicUrl;
}

async function borrarFoto(direccion) {
    const ruta = direccion?.split('/object/public/fotos/')[1];
    if (!ruta) return;
    const { error } = await cliente.storage.from('fotos').remove([ruta]);
    if (error) console.warn('No se pudo borrar la foto anterior', error);
}

function dibujarEditor(fila = null) {
    const seccion = SECCIONES[actual];
    const titulo = seccion.unica ? seccion.titulo : `${fila ? 'Editar' : 'Agregar'} ${seccion.singular}`;
    editor.replaceChildren(crear('h2', { textContent: titulo }));
    if (seccion.ayuda) editor.append(crear('p', { textContent: seccion.ayuda, className: 'ayuda' }));

    const hoy = new Date().toLocaleDateString('en-CA'); // AAAA-MM-DD en hora local
    for (const [columna, etiqueta, tipo, obligatorio] of seccion.campos) {
        const campo = tipo === 'textarea'
            ? crear('textarea', { rows: 2 })
            : crear('input', { type: tipo === 'integer' ? 'number' : tipo });
        campo.name = columna;
        const valor = fila?.[columna];

        if (tipo === 'checkbox') {
            campo.checked = valor ?? true;
            editor.append(crear('label', { className: 'casilla' }, campo, etiqueta));
            continue;
        }
        if (tipo === 'file') {
            campo.accept = 'image/jpeg,image/png,image/webp';
            if (valor) editor.append(crear('img', { src: valor, alt: 'Foto actual', className: 'foto-actual' }));
        } else {
            campo.required = Boolean(obligatorio);
            if (tipo === 'number') Object.assign(campo, { min: 0, step: '0.01' });
            if (tipo === 'integer') campo.step = 1;
            campo.value = valor ?? (tipo === 'date' ? hoy : tipo === 'integer' ? 0 : '');
        }
        editor.append(crear('label', {}, etiqueta, campo));
    }

    const botones = crear('div', { className: 'acciones' }, crear('button', { textContent: 'Guardar' }));
    if (fila && !seccion.unica) {
        const cancelar = crear('button', { type: 'button', textContent: 'Cancelar', className: 'secundario' });
        cancelar.onclick = () => dibujarEditor();
        botones.append(cancelar);
    }
    editor.append(botones);
    editor.onsubmit = evento => guardar(evento, fila);
}

async function guardar(evento, fila) {
    evento.preventDefault();
    const seccion = SECCIONES[actual];
    const boton = evento.submitter || editor.querySelector('button');
    boton.disabled = true;
    avisar('Guardando…');
    let fotoNueva;
    try {
        const valores = {};
        for (const [columna, , tipo] of seccion.campos) {
            const campo = editor.elements[columna];
            if (tipo === 'checkbox') valores[columna] = campo.checked;
            else if (tipo === 'file') {
                if (campo.files[0]) valores[columna] = fotoNueva = await subirFoto(campo.files[0]);
            } else if (tipo === 'number' || tipo === 'integer') {
                valores[columna] = campo.value === '' ? (tipo === 'integer' ? 0 : null) : Number(campo.value);
            } else valores[columna] = campo.value.trim() || null;
        }
        if (actual === 'ofertas' && valores.termina < valores.inicia) {
            throw new Error('La fecha final no puede ser anterior a la inicial.');
        }
        // Las ofertas vencen según la hora del lugar desde donde se administra
        if (actual === 'ajustes') valores.zona_horaria = Intl.DateTimeFormat().resolvedOptions().timeZone;

        const tabla = cliente.from(actual);
        await ejecutar((fila ? tabla.update(valores).eq('id', fila.id) : tabla.insert(valores)).select(), true);
        if (fotoNueva) await borrarFoto(fila?.foto_url);
        await mostrar(actual);
        avisar('Guardado.');
    } catch (error) {
        await borrarFoto(fotoNueva);
        avisar(error.message, true);
        boton.disabled = false;
    }
}

async function eliminar(fila, nombre) {
    if (!confirm(`¿Eliminar "${nombre}"? No se puede deshacer.`)) return;
    try {
        await ejecutar(cliente.from(actual).delete().eq('id', fila.id).select(), true);
        await borrarFoto(fila.foto_url);
        await mostrar(actual);
        avisar('Eliminado.');
    } catch (error) {
        avisar(error.message, true);
    }
}

async function mostrar(nombre) {
    actual = nombre;
    const seccion = SECCIONES[nombre];
    document.querySelectorAll('#pestanas button').forEach(b => {
        if (b.dataset.seccion === nombre) b.setAttribute('aria-current', 'true');
        else b.removeAttribute('aria-current');
    });
    editor.replaceChildren();
    lista.replaceChildren();

    const consulta = cliente.from(nombre).select('*');
    const filas = await ejecutar(seccion.unica ? consulta : consulta.order(seccion.orden));
    if (nombre !== actual) return; // se cambió de pestaña mientras cargaba

    dibujarEditor(seccion.unica ? filas[0] : null);
    if (seccion.unica) return;

    lista.replaceChildren(...filas.map(fila => {
        const [titulo, precio, detalle] = seccion.resumen(fila);
        const info = [detalle, precio != null && `precio ${Number(precio).toFixed(2)}`, !fila.visible && 'oculto'].filter(Boolean).join(' · ');
        const editar = crear('button', { type: 'button', textContent: 'Editar', className: 'secundario' });
        editar.onclick = () => { avisar(''); dibujarEditor(fila); editor.scrollIntoView(); };
        const borrar = crear('button', { type: 'button', textContent: 'Eliminar', className: 'secundario' });
        borrar.onclick = () => eliminar(fila, titulo);
        const li = crear('li');
        if (fila.foto_url) li.append(crear('img', { src: fila.foto_url, alt: '' }));
        li.append(crear('span', { className: 'texto' }, titulo, crear('small', { textContent: info })), editar, borrar);
        return li;
    }));
}

function pedirAcceso() {
    panel.hidden = true;
    $('#salir').hidden = true;
    acceso.hidden = false;
}

async function entrar() {
    const { data: esAdmin, error } = await cliente.rpc('es_admin');
    if (error) throw error;
    if (!esAdmin) {
        await cliente.auth.signOut();
        pedirAcceso();
        return avisar('Esa cuenta no tiene permiso de administrador.', true);
    }
    acceso.reset();
    acceso.hidden = true;
    panel.hidden = false;
    $('#salir').hidden = false;
    avisar('');
    await mostrar(actual);
}

async function iniciar() {
    const { url, clave } = window.KEDA_SUPABASE || {};
    if (!url || !clave) return avisar('Falta configurar Supabase en js/config.js. Sigue los pasos del README.', true);
    if (!window.supabase) return avisar('No se pudo cargar la librería de Supabase. Revisa tu conexión.', true);
    cliente = window.supabase.createClient(url, clave);

    $('#pestanas').append(...Object.entries(SECCIONES).map(([nombre, { titulo }]) => {
        const boton = crear('button', { type: 'button', textContent: titulo });
        boton.dataset.seccion = nombre;
        boton.onclick = () => { avisar(''); mostrar(nombre).catch(e => avisar(e.message, true)); };
        return boton;
    }));

    acceso.onsubmit = async evento => {
        evento.preventDefault();
        const boton = acceso.querySelector('button');
        boton.disabled = true;
        try {
            const { error } = await cliente.auth.signInWithPassword(Object.fromEntries(new FormData(acceso)));
            if (error) avisar('No se pudo entrar. Revisa el correo y la contraseña.', true);
            else await entrar();
        } catch (error) {
            avisar(error.message, true);
        } finally {
            boton.disabled = false;
        }
    };
    $('#salir').onclick = async () => {
        await cliente.auth.signOut();
        pedirAcceso();
        avisar('Sesión cerrada.');
    };

    const { data: { session } } = await cliente.auth.getSession();
    if (session) await entrar();
    else pedirAcceso();
}

iniciar().catch(error => avisar(error.message, true));
