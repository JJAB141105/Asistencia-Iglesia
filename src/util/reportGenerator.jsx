import { Asset } from 'expo-asset';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import db from '../database/database';

const obtenerLogoBase64 = async () => {
  try {
    // 1. Carga el archivo local
    const asset = await Asset.loadAsync(require('../../assets/images/Logo_UR.jpg'));
    const imageUri = asset[0].localUri;
    
    // 2. Lo lee y lo convierte a Base64
    const base64String = await FileSystem.readAsStringAsync(imageUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    
    // 3. Retorna el formato listo para el HTML
    return `data:image/jpeg;base64,${base64String}`;
  } catch (error) {
    console.error("Error cargando logo dinámico:", error);
    return ""; // Retorna vacío si falla para que no rompa el PDF
  }
};

// =======================================================
// 1. PLANTILLA HTML BASE (SHELL) CON CSS PURO
// =======================================================
const generarShellHTML = (titulo, contenidoPaginas) => {
  return `
    <!DOCTYPE html>
    <html lang="es">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${titulo}</title>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
        <style>
            /* Reset y General */
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: 'Inter', sans-serif; background-color: #f3f4f6; color: #1f2937; }

            /* Componentes (Mismo CSS que ya tenías) */
            .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #e5e7eb; padding-bottom: 1.5rem; margin-bottom: 2rem; }
            .header-info { display: flex; align-items: center; gap: 1rem; }
            .logo-placeholder { width: 80px; height: 80px; background-color: #e5e7eb; border-radius: 0.5rem; display: flex; align-items: center; justify-content: center; border: 1px solid #d1d5db; overflow: hidden; }
            .logo-placeholder img { width: 100%; height: 100%; object-fit: contain; }
            .header-title h1 { font-size: 1.25rem; font-weight: 700; color: #1f2937; }
            .header-title p { font-size: 0.875rem; color: #6b7280; font-weight: 500; }
            .header-meta { text-align: right; }
            .meta-label { font-size: 0.875rem; color: #6b7280; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; }
            .meta-value { font-size: 1.125rem; font-weight: 700; text-transform: capitalize; }
            .meta-date { font-size: 0.875rem; color: #6b7280; margin-top: 0.25rem; }

            .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1.5rem; margin-bottom: 2rem; }
            .stat-card { padding: 1.25rem; border-radius: 0.5rem; border: 1px solid; }
            .stat-card h3 { font-size: 0.875rem; font-weight: 600; text-transform: uppercase; }
            .stat-card p { font-size: 1.875rem; font-weight: 700; margin-top: 0.5rem; color: #1f2937;}
            .stat-blue { background-color: #eff6ff; border-color: #dbeafe; color: #2563eb; }
            .stat-green { background-color: #f0fdf4; border-color: #dcfce7; color: #16a34a; }
            .stat-yellow { background-color: #fefce8; border-color: #fef08a; color: #ca8a04; }
            .stat-red { background-color: #fef2f2; border-color: #fee2e2; color: #dc2626; }

            .table-container { overflow-x: auto; border-radius: 0.5rem; border: 1px solid #e5e7eb; margin-bottom: 1rem;}
            table { width: 100%; border-collapse: collapse; text-align: left; }
            thead tr { background-color: #f9fafb; color: #4b5563; font-size: 0.875rem; text-transform: uppercase; letter-spacing: 0.05em; }
            th { padding: 1rem 1.5rem; border-bottom: 1px solid #e5e7eb; font-weight: 600; text-align: center; }
            td { padding: 0.75rem 1.5rem; border-bottom: 1px solid #e5e7eb; font-size: 0.875rem; color: #374151; text-align: center; }
            
            .badge { padding: 0.25rem 0.75rem; border-radius: 9999px; font-size: 0.75rem; font-weight: 700; display: inline-block; }
            .badge-active { background-color: #dcfce7; color: #15803d; }
            .badge-passive { background-color: #fef08a; color: #a16207; }
            .badge-critical { background-color: #fee2e2; color: #b91c1c; }

            .footer { margin-top: auto; padding-top: 1.5rem; border-top: 1px solid #e5e7eb; text-align: center; font-size: 0.875rem; color: #6b7280; }

            /* ========================================= */
            /* MAGIA PARA IMPRESIÓN Y SALTOS DE PÁGINA   */
            /* ========================================= */
            .pagina {
                background-color: #ffffff;
                padding: 2.5rem;
                display: flex;
                flex-direction: column;
                min-height: 100vh; /* Asegura que tome toda la hoja en pantalla */
            }

            @media print {
                body { background-color: white !important; margin: 0; padding: 0; }
                .pagina {
                    page-break-after: always; /* Estándar clásico */
                    break-after: page; /* Estándar moderno */
                    min-height: auto;
                    height: 100vh; /* Fuerza el alto de la página de impresión */
                    padding: 1.5rem !important;
                    box-sizing: border-box;
                }
                .pagina:last-child {
                    page-break-after: auto;
                    break-after: auto;
                }
                .table-container { border: none !important; }
            }
        </style>
    </head>
    <body>
        ${contenidoPaginas}
    </body>
    </html>
  `;
};

// =======================================================
// 2. FUNCIÓN PARA CREAR Y DESCARGAR EL PDF
// =======================================================
const procesarYDescargarPDF = async (titulo, htmlContent) => {
  try {
    const { uri } = await Print.printToFileAsync({ html: htmlContent });
    const nombreArchivo = `${titulo.replace(/ /g, '_')}_${Date.now()}.pdf`;
    const nuevaUri = FileSystem.documentDirectory + nombreArchivo;
    
    await FileSystem.moveAsync({ from: uri, to: nuevaUri });
    await Sharing.shareAsync(nuevaUri, { UTI: '.pdf', mimeType: 'application/pdf' });
  } catch (error) {
    console.error("Error generando PDF:", error);
    alert("Error al generar el documento.");
  }
};

// =======================================================
// 3. FUNCIONES EXPORTABLES (Actualizadas con nuevas clases CSS)
// =======================================================

// GRUPO 1: SEGUIMIENTO Y CUIDADO
// Miembros en Riesgo
export const reporteMiembrosRiesgo = async (estadisticas) => {  
  const logoBase64 = await obtenerLogoBase64();
  const fechaActual = new Date().toLocaleDateString();
  const mesActual = new Date().toLocaleString('es-ES', { month: 'long' });
  const anioActual = new Date().getFullYear();

    const miembros = await db.getAllAsync(`
      SELECT m.id, m.nombre, m.apellido, c.nombre as categoria, m.id_condicion,
        (
          SELECT COUNT(a.id)
          FROM asistencias a
          JOIN actividades act ON a.id_actividad = act.id
          WHERE a.id_miembro = m.id AND a.asistio = 0 AND act.fecha >= date('now', '-30 days')
        ) as inasistencias_30d
      FROM miembros m
      JOIN categorias c ON m.id_categoria = c.id
      WHERE m.id_condicion IN (2, 3)
      ORDER BY m.id_condicion DESC, m.nombre ASC
    `);

  if (!miembros || miembros.length === 0) return alert("No hay miembros en riesgo.");

  const consultaActividades = await db.getAllAsync(`
    SELECT COUNT(id) as total
    FROM actividades
    WHERE fecha >= date('now', '-30 days')
  `);
  const actividadesUltimoMes = consultaActividades[0]?.total || 0;

  const totalRiesgo = miembros.length;
  const totalPasivos = miembros.filter(m => m.id_condicion === 2).length;
  const totalCriticos = miembros.filter(m => m.id_condicion === 3).length;

  const etiquetaImagen = logoBase64 
    ? `<img src="${logoBase64}" alt="Logo" style="width: 78px; height: 78px; object-fit: contain; border-radius: 8px;">`
    : `<div style="width: 78px; height: 78px; background-color: #e5e7eb; border-radius: 8px;"></div>`;

  const generarMembrete = () => `
    <header class="header">
        <div class="header-info">
            <div class="logo-placeholder">
                ${etiquetaImagen}
            </div>
            <div class="header-title">
                <h1>Iglesia Cristiana Unción Restauradora</h1>
                <p>Mariara, Edo. Carabobo. Sector 1ero Diciembre</p>
            </div>
        </div>
        <div class="header-meta">
            <p class="meta-label">Período</p>
            <p class="meta-value">${mesActual} ${anioActual}</p>
            <p class="meta-date">Generado: ${fechaActual}</p>
        </div>
    </header>`;

  const generarBloqueEstadisticas = () => `
    <section class="stats-grid">
        <div class="stat-card stat-blue">
            <h3>En Riesgo</h3>
            <p>${totalRiesgo}</p>
        </div>
        <div class="stat-card stat-green">
            <h3 style="font-size: 0.75rem;">Actividades (30 Días)</h3>
            <p>${actividadesUltimoMes}</p>
        </div>
        <div class="stat-card stat-yellow">
            <h3>Pasivos</h3>
            <p>${totalPasivos}</p>
        </div>
        <div class="stat-card stat-red">
            <h3>Críticos</h3>
            <p>${totalCriticos}</p>
        </div>
    </section>`;

    const cabeceras = `
      <th>ID</th>
      <th>Nombre del Miembro</th>
      <th>Ministerio</th>
      <th>Condición</th>
      <th>Inasistencias</th>`;

  // === LÓGICA DE PAGINACIÓN ===
  let contenidoPaginasHTML = '';
  let indiceActual = 0;
  let esPrimeraPagina = true;

  while (indiceActual < miembros.length) {
    const limiteFilas = esPrimeraPagina ? 10 : 15;
    const miembrosPagina = miembros.slice(indiceActual, indiceActual + limiteFilas);

    const filasHTML = miembrosPagina.map(m => {
        let badgeClass = m.id_condicion === 3 ? 'badge-critical' : 'badge-passive';
        let textoCondicion = m.id_condicion === 3 ? 'Crítico' : 'Pasivo';
        
        return `
        <tr>
            <td style="font-weight: 500;">MBR-${m.id}</td>
            <td style="font-weight: 600; color: #111827;">${m.nombre} ${m.apellido}</td>
            <td>${m.categoria}</td>
            <td><span class="badge ${badgeClass}">${textoCondicion}</span></td>
            <td style="font-weight: 700; color: #dc2626;">${m.inasistencias_30d}</td>
        </tr>`;
    }).join('');

    contenidoPaginasHTML += `
      <div class="pagina">
          ${generarMembrete()}
          ${esPrimeraPagina ? generarBloqueEstadisticas() : ''}
          <section style="flex-grow: 1;">
              ${esPrimeraPagina ? `<h2 style=\"font-size: 1.25rem; font-weight: 700; margin-bottom: 1rem;\">Directorio de Miembros en Riesgo</h2>` : ''}
              <div class="table-container">
                  <table>
                      <thead><tr>${cabeceras}</tr></thead>
                      <tbody>${filasHTML}</tbody>
                  </table>
              </div>
          </section>
          <footer class="footer">
              <p>Este documento es confidencial y de uso exclusivo interno del Ministerio.</p>
              <p style="margin-top: 0.25rem;">Generado por el Sistema de Gestión Ministerial</p>
          </footer>
      </div>
    `;

    indiceActual += limiteFilas;
    esPrimeraPagina = false;
  }

  const htmlFinal = generarShellHTML("Miembros en Riesgo", contenidoPaginasHTML);
  await procesarYDescargarPDF("Miembros_Riesgo", htmlFinal);
};

// Inasistencias Seguidas (Racha Consecutiva) - ESTADÍSTICAS PERSONALIZADAS
export const reporteInasistenciasSeguidas = async (estadisticasGenerales) => {
  const logoBase64 = await obtenerLogoBase64();
  const fechaActual = new Date().toLocaleDateString();
  const mesActual = new Date().toLocaleString('es-ES', { month: 'long' });
  const anioActual = new Date().getFullYear();

  // 1. Obtenemos todos los miembros
  const miembrosDB = await db.getAllAsync(`
    SELECT m.id, m.nombre, m.apellido, m.id_condicion, c.nombre as categoria
    FROM miembros m
    JOIN categorias c ON m.id_categoria = c.id
  `);

  // 2. Obtenemos el historial completo ordenado por fecha descendente (de lo más nuevo a lo más viejo)
  const historial = await db.getAllAsync(`
    SELECT a.id_miembro, a.asistio, act.fecha
    FROM asistencias a
    JOIN actividades act ON a.id_actividad = act.id
    ORDER BY a.id_miembro, act.fecha DESC
  `);

  // 3. Calculamos la racha actual de cada miembro usando JavaScript
  const rachaMiembros = {};
  historial.forEach(registro => {
    if (!rachaMiembros[registro.id_miembro]) {
      rachaMiembros[registro.id_miembro] = { racha: 0, rota: false };
    }
    
    // Si la racha no se ha roto (es decir, yendo hacia atrás en el tiempo no ha asistido)
    if (!rachaMiembros[registro.id_miembro].rota) {
      if (registro.asistio === 0) {
        rachaMiembros[registro.id_miembro].racha += 1; // Suma a la racha de inasistencias
      } else if (registro.asistio === 1) {
        rachaMiembros[registro.id_miembro].rota = true; // Vino a una actividad, se rompe la racha hacia atrás
      }
    }
  });

  // 4. Filtramos solo los que tienen racha >= 5 y los ordenamos
  const miembros = miembrosDB
    .map(m => {
      const stats = rachaMiembros[m.id] || { racha: 0 };
      return { ...m, inasistencias_consecutivas: stats.racha };
    })
    .filter(m => m.inasistencias_consecutivas >= 5)
    .sort((a, b) => b.inasistencias_consecutivas - a.inasistencias_consecutivas || a.nombre.localeCompare(b.nombre));
  
  if (!miembros || miembros.length === 0) return alert("No hay miembros con 5 o más inasistencias consecutivas.");

  // --- CÁLCULO DE ESTADÍSTICAS PERSONALIZADAS PARA ESTE REPORTE ---
  const totalEnRiesgo = miembros.length;
  
  // Suma total de inasistencias en racha de este grupo
  const sumaInasistencias = miembros.reduce((acc, m) => acc + m.inasistencias_consecutivas, 0);
  
  // Promedio de faltas consecutivas por persona en este grupo
  const promedioFaltas = (sumaInasistencias / totalEnRiesgo).toFixed(1);
  
  // % que representa este grupo respecto al total de la iglesia
  const porcentajeImpacto = estadisticasGenerales.total > 0 
    ? Math.round((totalEnRiesgo / estadisticasGenerales.total) * 100) 
    : 0;

  const etiquetaImagen = logoBase64 
    ? `<img src="${logoBase64}" alt="Logo" style="width: 78px; height: 78px; object-fit: contain; border-radius: 8px;">`
    : `<div style="width: 78px; height: 78px; background-color: #e5e7eb; border-radius: 8px;"></div>`;

  const generarMembrete = () => `
    <header class="header">
        <div class="header-info">
            <div class="logo-placeholder">${etiquetaImagen}</div>
            <div class="header-title">
                <h1>Iglesia Cristiana Unción Restauradora</h1>
                <p>Mariara, Edo. Carabobo. Sector 1ero Diciembre</p>
            </div>
        </div>
        <div class="header-meta">
            <p class="meta-label">Reporte de Alerta</p>
            <p class="meta-value">${mesActual} ${anioActual}</p>
            <p class="meta-date">Generado: ${fechaActual}</p>
        </div>
    </header>`;

  const generarBloqueEstadisticas = () => `
    <section class="stats-grid">
        <div class="stat-card stat-red">
            <h3>En Riesgo Crítico</h3>
            <p>${totalEnRiesgo}</p>
        </div>
        <div class="stat-card stat-yellow">
            <h3 style="font-size: 0.7rem;">% Sobre Total Iglesia</h3>
            <p>${porcentajeImpacto}%</p>
        </div>
        <div class="stat-card stat-blue">
            <h3>Faltas Consecutivas</h3>
            <p>${sumaInasistencias}</p>
        </div>
        <div class="stat-card stat-green">
            <h3>Promedio Racha</h3>
            <p>${promedioFaltas}</p>
        </div>
    </section>`;

  const cabeceras = `
      <th>ID</th>
      <th>Nombre del Miembro</th>
      <th>Ministerio</th>
      <th>Condición</th>
      <th>Faltas Consecutivas</th>`;

  let contenidoPaginasHTML = '';
  let indiceActual = 0;
  let esPrimeraPagina = true;

  while (indiceActual < miembros.length) {
    const limiteFilas = esPrimeraPagina ? 10 : 15;
    const miembrosPagina = miembros.slice(indiceActual, indiceActual + limiteFilas);

    const filasHTML = miembrosPagina.map(m => {
        let badgeClass = m.id_condicion === 3 ? 'badge-critical' : (m.id_condicion === 2 ? 'badge-passive' : 'badge-active');
        let textoCondicion = m.id_condicion === 3 ? 'Crítico' : (m.id_condicion === 2 ? 'Pasivo' : 'Activo');
        
        return `
        <tr>
            <td style="font-weight: 500;">MBR-${m.id}</td>
            <td style="font-weight: 600; color: #111827;">${m.nombre} ${m.apellido}</td>
            <td>${m.categoria}</td>
            <td><span class="badge ${badgeClass}">${textoCondicion}</span></td>
            <td style="font-weight: 700; color: #dc2626;">${m.inasistencias_consecutivas}</td>
        </tr>`;
    }).join('');

    contenidoPaginasHTML += `
      <div class="pagina">
          ${generarMembrete()}
          ${esPrimeraPagina ? generarBloqueEstadisticas() : ''}
          <section style="flex-grow: 1;">
              ${esPrimeraPagina ? `<h2 style="font-size: 1.25rem; font-weight: 700; margin-bottom: 0.5rem; color: #b91c1c;">Directorio de Inasistencias Consecutivas (+5)</h2>
              <p style="font-size: 0.85rem; color: #64748b; margin-bottom: 1rem;">Miembros que acumulan una racha de 5 o más ausencias ininterrumpidas en sus últimas actividades.</p>` : ''}
              <div class="table-container">
                  <table>
                      <thead><tr>${cabeceras}</tr></thead>
                      <tbody>${filasHTML}</tbody>
                  </table>
              </div>
          </section>
          <footer class="footer">
              <p>Este reporte requiere atención inmediata de los líderes de cada ministerio.</p>
              <p style="margin-top: 0.25rem;">Generado por el Sistema de Gestión Ministerial</p>
          </footer>
      </div>
    `;

    indiceActual += limiteFilas;
    esPrimeraPagina = false;
  }

  const htmlFinal = generarShellHTML("Inasistencias Consecutivas", contenidoPaginasHTML);
  await procesarYDescargarPDF("Alerta_Racha_Inasistencias", htmlFinal);
}

// GRUPO 2: ACTIVIDADES
// Asistencia en x actividad
export const reporteAsistenciaActividad = async (estadisticas, idActividad) => {
  const logoBase64 = await obtenerLogoBase64();
  const fechaActual = new Date().toLocaleDateString();
  const mesActual = new Date().toLocaleString('es-ES', { month: 'long' });
  const anioActual = new Date().getFullYear();

  // 1. Obtener los datos de la actividad seleccionada
  const actividad = await db.getFirstAsync(`SELECT descripcion, fecha FROM actividades WHERE id = ?`, [idActividad]);
  if (!actividad) return alert("Error al obtener los datos de la actividad.");
  
  const fechaActividadFormateada = new Date(actividad.fecha).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });

  // 2. Obtener miembros cruzados con su asistencia a ESTA actividad específica
  const miembros = await db.getAllAsync(`
    SELECT m.id, m.nombre, m.apellido, m.id_condicion, c.nombre as categoria,
           IFNULL(a.asistio, 0) as asistio
    FROM miembros m
    JOIN categorias c ON m.id_categoria = c.id
    LEFT JOIN asistencias a ON m.id = a.id_miembro AND a.id_actividad = ?
    ORDER BY c.nombre ASC, m.nombre ASC
  `, [idActividad]);

  if (!miembros || miembros.length === 0) return alert("No hay miembros registrados para evaluar.");

  // 3. Agrupar a los miembros por categoría (Ministerio)
  const grupos = {};
  miembros.forEach(m => {
    if (!grupos[m.categoria]) grupos[m.categoria] = [];
    grupos[m.categoria].push(m);
  });

  const etiquetaImagen = logoBase64 
    ? `<img src="${logoBase64}" alt="Logo" style="width: 78px; height: 78px; object-fit: contain; border-radius: 8px;">`
    : `<div style="width: 78px; height: 78px; background-color: #e5e7eb; border-radius: 8px;"></div>`;

  const generarMembrete = () => `
    <header class="header">
        <div class="header-info">
            <div class="logo-placeholder">
                ${etiquetaImagen}
            </div>
            <div class="header-title">
                <h1>Iglesia Cristiana Unción Restauradora</h1>
                <p>Mariara, Edo. Carabobo. Sector 1ero Diciembre</p>
            </div>
        </div>
        <div class="header-meta">
            <p class="meta-label">Período</p>
            <p class="meta-value">${mesActual} ${anioActual}</p>
            <p class="meta-date">Generado: ${fechaActual}</p>
        </div>
    </header>`;

  const generarBloqueEstadisticas = () => `
    <section class="stats-grid">
        <div class="stat-card stat-blue"><h3>Total General</h3><p>${estadisticas.total}</p></div>
        <div class="stat-card stat-green"><h3>Activos</h3><p>${estadisticas.activos}</p></div>
        <div class="stat-card stat-yellow"><h3>Pasivos</h3><p>${estadisticas.pasivos}</p></div>
        <div class="stat-card stat-red"><h3>Críticos</h3><p>${estadisticas.criticos}</p></div>
    </section>`;

  const cabeceras = `
    <th>ID</th>
    <th>Nombre del Miembro</th>
    <th>Condición</th>
    <th>Estado de Asistencia</th>`;

  // === LÓGICA DE PAGINACIÓN POR MINISTERIOS ===
  let contenidoPaginasHTML = '';
  let esPrimeraPaginaGlobal = true;

  // Iterar sobre cada categoría y sus miembros
  for (const [categoria, miembrosCategoria] of Object.entries(grupos)) {
    
    // Calcular estadísticas Específicas de esta Categoría
    const totalCat = miembrosCategoria.length;
    const asistenciasCat = miembrosCategoria.filter(m => m.asistio === 1).length;
    const inasistenciasCat = totalCat - asistenciasCat;
    const activosCat = miembrosCategoria.filter(m => m.id_condicion === 1).length;
    const pasivosCat = miembrosCategoria.filter(m => m.id_condicion === 2).length;
    const criticosCat = miembrosCategoria.filter(m => m.id_condicion === 3).length;

    // Mini-tarjeta de resumen para el ministerio
    const resumenCategoriaHTML = `
      <div style="background-color: #f8fafc; padding: 1rem; border-radius: 0.5rem; border: 1px solid #cbd5e1; margin-bottom: 1rem;">
          <h3 style="font-size: 1.1rem; font-weight: 800; margin-bottom: 0.75rem; color: #0f172a; text-transform: uppercase;">Ministerio: ${categoria}</h3>
          <div style="display: flex; justify-content: space-between; font-size: 0.875rem; color: #334155;">
              <span><b>Miembros:</b> ${totalCat}</span>
              <span style="color: #15803d;"><b>Asistieron:</b> ${asistenciasCat}</span>
              <span style="color: #b91c1c;"><b>Faltaron:</b> ${inasistenciasCat}</span>
              <span><b style="color: #15803d;">Activos:</b> ${activosCat} | <b style="color: #a16207;">Pasivos:</b> ${pasivosCat} | <b style="color: #b91c1c;">Críticos:</b> ${criticosCat}</span>
          </div>
      </div>
    `;

    let indiceActual = 0;
    let esPrimeraPaginaCategoria = true;

    while (indiceActual < miembrosCategoria.length) {
      let limiteFilas = 15;
      if (esPrimeraPaginaGlobal) limiteFilas = 6; 
      else if (esPrimeraPaginaCategoria) limiteFilas = 10;

      const miembrosPagina = miembrosCategoria.slice(indiceActual, indiceActual + limiteFilas);

      const filasHTML = miembrosPagina.map(m => {
        let badgeCondicion = m.id_condicion === 3 ? 'badge-critical' : (m.id_condicion === 2 ? 'badge-passive' : 'badge-active');
        let textoCondicion = m.id_condicion === 3 ? 'Crítico' : (m.id_condicion === 2 ? 'Pasivo' : 'Activo');
        
        // Logica visual para la asistencia
        let badgeAsistencia = m.asistio === 1 ? 'badge-active' : 'badge-critical';
        let textoAsistencia = m.asistio === 1 ? 'Presente' : 'Ausente';

        return `
        <tr>
            <td style="font-weight: 500;">MBR-${m.id}</td>
            <td style="font-weight: 600; color: #111827;">${m.nombre} ${m.apellido}</td>
            <td><span class="badge ${badgeCondicion}">${textoCondicion}</span></td>
            <td><span class="badge ${badgeAsistencia}">${textoAsistencia}</span></td>
        </tr>`;
      }).join('');

      contenidoPaginasHTML += `
        <div class="pagina">
            ${generarMembrete()}
            ${esPrimeraPaginaGlobal ? generarBloqueEstadisticas() : ''}
            
            <section style="flex-grow: 1;">
                ${esPrimeraPaginaGlobal ? `
                  <div style="margin-bottom: 1.5rem; text-align: center; background-color: #ffffff; padding: 1rem; border-radius: 0.5rem; border: 1px dashed #cbd5e1;">
                    <h2 style="font-size: 1.5rem; font-weight: 800; color: #1e293b;">Reporte de Asistencia</h2>
                    <p style="font-size: 1rem; color: #475569; font-weight: 600; margin-top: 0.5rem;">
                      Actividad: <span style="color: #2563eb;">${actividad.descripcion}</span> | Fecha: ${fechaActividadFormateada}
                    </p>
                  </div>
                ` : ''}
                
                ${esPrimeraPaginaCategoria ? resumenCategoriaHTML : `
                  <h3 style="font-size: 0.9rem; font-weight: 700; margin-bottom: 0.5rem; color: #64748b; text-transform: uppercase;">Continuación: ${categoria}</h3>
                `}
                
                <div class="table-container">
                    <table>
                        <thead><tr>${cabeceras}</tr></thead>
                        <tbody>${filasHTML}</tbody>
                    </table>
                </div>
            </section>

            <footer class="footer">
                <p>Este documento es confidencial y de uso exclusivo interno del Ministerio.</p>
                <p style="margin-top: 0.25rem;">Generado por el Sistema de Gestión Ministerial</p>
            </footer>
        </div>
      `;

      indiceActual += limiteFilas;
      esPrimeraPaginaGlobal = false;
      esPrimeraPaginaCategoria = false;
    }
  }

  const htmlFinal = generarShellHTML(`Asistencia_${actividad.descripcion}`, contenidoPaginasHTML);
  await procesarYDescargarPDF(`Asistencia_${actividad.descripcion.replace(/ /g, '_')}`, htmlFinal);
};

// Resumen Mensual (métricas por semanas y ministerios)
export const reporteResumenMensual = async () => {
  const logoBase64 = await obtenerLogoBase64();
  const fechaActual = new Date().toLocaleDateString();
  const mesActual = new Date().toLocaleString('es-ES', { month: 'long' });
  const anioActual = new Date().getFullYear();

  // 1. Consultar Actividades del Mes Actual
  const actividadesMes = await db.getAllAsync(`
    SELECT id, descripcion, fecha
    FROM actividades
    WHERE strftime('%Y-%m', fecha) = strftime('%Y-%m', 'now')
    ORDER BY fecha ASC
  `);

  if (!actividadesMes || actividadesMes.length === 0) {
    return alert(`No hay actividades registradas para el mes de ${mesActual}.`);
  }

  // 2. Consultar Asistencia Agrupada por Ministerio (SOLO mes actual mediante subconsulta)
  const asistenciaMinisterios = await db.getAllAsync(`
    SELECT c.nombre as ministerio,
           COUNT(DISTINCT m.id) as total_miembros,
           SUM(CASE WHEN a.asistio = 1 THEN 1 ELSE 0 END) as asistencias,
           SUM(CASE WHEN a.asistio = 0 THEN 1 ELSE 0 END) as inasistencias
    FROM categorias c
    LEFT JOIN miembros m ON c.id = m.id_categoria
    LEFT JOIN (
        -- Filtramos las asistencias estrictamente a las actividades de este mes
        SELECT a.id_miembro, a.asistio
        FROM asistencias a
        INNER JOIN actividades act ON a.id_actividad = act.id
        WHERE strftime('%Y-%m', act.fecha) = strftime('%Y-%m', 'now')
    ) a ON m.id = a.id_miembro
    GROUP BY c.id
    ORDER BY c.nombre ASC
  `);

  // 3. Consultar Asistencia Agrupada por Actividad (Métricas Semanales)
  const asistenciaActividades = await db.getAllAsync(`
    SELECT act.descripcion, act.fecha,
           SUM(CASE WHEN a.asistio = 1 THEN 1 ELSE 0 END) as presentes,
           SUM(CASE WHEN a.asistio = 0 THEN 1 ELSE 0 END) as ausentes
    FROM actividades act
    LEFT JOIN asistencias a ON act.id = a.id_actividad
    WHERE strftime('%Y-%m', act.fecha) = strftime('%Y-%m', 'now')
    GROUP BY act.id
    ORDER BY act.fecha ASC
  `);

  // Calcular totales globales del mes para las tarjetas de la cabecera
  const totalActividades = actividadesMes.length;
  let totalPresentesMes = 0;
  let totalAusentesMes = 0;
  
  asistenciaActividades.forEach(act => {
    totalPresentesMes += act.presentes || 0;
    totalAusentesMes += act.ausentes || 0;
  });

  const porcentajeGlobal = (totalPresentesMes + totalAusentesMes) > 0 
    ? Math.round((totalPresentesMes / (totalPresentesMes + totalAusentesMes)) * 100) 
    : 0;

  const etiquetaImagen = logoBase64 
    ? `<img src="${logoBase64}" alt="Logo" style="width: 78px; height: 78px; object-fit: contain; border-radius: 8px;">`
    : `<div style="width: 78px; height: 78px; background-color: #e5e7eb; border-radius: 8px;"></div>`;

  const generarMembrete = (titulo) => `
    <header class="header">
        <div class="header-info">
            <div class="logo-placeholder">
                ${etiquetaImagen}
            </div>
            <div class="header-title">
                <h1>Iglesia Cristiana Unción Restauradora</h1>
                <p>Mariara, Edo. Carabobo. Sector 1ero Diciembre</p>
            </div>
        </div>
        <div class="header-meta">
            <p class="meta-label">${titulo}</p>
            <p class="meta-value">${mesActual} ${anioActual}</p>
            <p class="meta-date">Generado: ${fechaActual}</p>
        </div>
    </header>`;

  const generarBloqueEstadisticas = () => `
    <section class="stats-grid">
        <div class="stat-card stat-blue">
            <h3>Actividades (Mes)</h3>
            <p>${totalActividades}</p>
        </div>
        <div class="stat-card stat-green">
            <h3>Total Asistencias</h3>
            <p>${totalPresentesMes}</p>
        </div>
        <div class="stat-card stat-red">
            <h3>Total Ausencias</h3>
            <p>${totalAusentesMes}</p>
        </div>
        <div class="stat-card stat-yellow">
            <h3 style="font-size: 0.75rem;">Efectividad Global</h3>
            <p>${porcentajeGlobal}%</p>
        </div>
    </section>`;

  // 4. Agrupar las actividades por semana dinámicamente
  const actividadesPorSemana = {};
  asistenciaActividades.forEach((act) => {
    const fecha = new Date(act.fecha + "T12:00:00");
    const numeroSemana = Math.ceil(fecha.getDate() / 7);
    const nombreSemana = `Semana ${numeroSemana}`;
    
    if (!actividadesPorSemana[nombreSemana]) {
      actividadesPorSemana[nombreSemana] = [];
    }
    actividadesPorSemana[nombreSemana].push(act);
  });

  // 5. Generar tablas HTML iterando sobre el objeto de semanas
  const bloquesSemanasHTML = Object.keys(actividadesPorSemana).map(semana => {
    const filas = actividadesPorSemana[semana].map(act => {
      const fechaFormat = new Date(act.fecha + "T12:00:00").toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
      const totalReg = (act.presentes || 0) + (act.ausentes || 0);
      const asistenciaPct = totalReg > 0 ? Math.round((act.presentes / totalReg) * 100) : 0;
      let badgeClass = asistenciaPct >= 70 ? 'badge-active' : (asistenciaPct >= 40 ? 'badge-passive' : 'badge-critical');

      return `
      <tr>
          <td style="font-weight: 600; color: #111827; text-align: left;">${act.descripcion}</td>
          <td>${fechaFormat}</td>
          <td style="color: #15803d; font-weight: 600;">${act.presentes || 0}</td>
          <td style="color: #b91c1c; font-weight: 600;">${act.ausentes || 0}</td>
          <td><span class="badge ${badgeClass}">${asistenciaPct}%</span></td>
      </tr>`;
    }).join('');

    return `
      <h3 style="font-size: 1.1rem; font-weight: 600; margin-top: 1rem; margin-bottom: 0.5rem; color: #374151;">
          ${semana}
      </h3>
      <div class="table-container" style="margin-bottom: 1.5rem;">
          <table>
              <thead>
                  <tr>
                      <th style="text-align: left;">Actividad</th>
                      <th>Fecha</th>
                      <th>Presentes</th>
                      <th>Ausentes</th>
                      <th>% Asistencia</th>
                  </tr>
              </thead>
              <tbody>${filas}</tbody>
          </table>
      </div>`;
  }).join('');

  // Generar filas HTML para la tabla de Ministerios
  const filasMinisteriosHTML = asistenciaMinisterios.map(min => {
    const totalReg = (min.asistencias || 0) + (min.inasistencias || 0);
    const efectividad = totalReg > 0 ? Math.round((min.asistencias / totalReg) * 100) : 0;
    let colorEfectividad = efectividad >= 80 ? '#15803d' : (efectividad >= 50 ? '#a16207' : '#b91c1c');

    return `
    <tr>
        <td style="font-weight: 600; color: #111827; text-align: left;">${min.ministerio}</td>
        <td>${min.total_miembros}</td>
        <td style="color: #15803d; font-weight: 600;">${min.asistencias || 0}</td>
        <td style="color: #b91c1c; font-weight: 600;">${min.inasistencias || 0}</td>
        <td style="font-weight: 700; color: ${colorEfectividad};">${efectividad}%</td>
    </tr>`;
  }).join('');

  // Estructura de las páginas invertida
  const contenidoPaginasHTML = `
    <div class="pagina">
        ${generarMembrete("Desglose Semanal por Actividades")}
        ${generarBloqueEstadisticas()}
        
        <section style="flex-grow: 1;">
            <h2 style="font-size: 1.25rem; font-weight: 700; margin-bottom: 0.5rem; color: #1f2937; border-bottom: 2px solid #e5e7eb; padding-bottom: 0.5rem;">
                Comportamiento de Asistencia por Actividad
            </h2>
            ${bloquesSemanasHTML}
        </section>

        <footer class="footer">
            <p>Este documento es confidencial y de uso exclusivo interno.</p>
            <p style="margin-top: 0.25rem;">Página 1 de 2</p>
        </footer>
    </div>

    <div class="pagina">
        ${generarMembrete("Resumen Mensual de Ministerios")}
        
        <section style="flex-grow: 1;">
            <h2 style="font-size: 1.25rem; font-weight: 700; margin-bottom: 1rem; color: #1f2937; border-bottom: 2px solid #e5e7eb; padding-bottom: 0.5rem;">
                Métricas por Ministerio 
            </h2>
            <div class="table-container">
                <table>
                    <thead>
                        <tr>
                            <th style="text-align: left;">Ministerio</th>
                            <th>Total Miembros</th>
                            <th>Asistencias</th>
                            <th>Ausencias</th>
                            <th>Efectividad</th>
                        </tr>
                    </thead>
                    <tbody>${filasMinisteriosHTML}</tbody>
                </table>
            </div>
        </section>

        <footer class="footer">
            <p>Este documento es confidencial y de uso exclusivo interno.</p>
            <p style="margin-top: 0.25rem;">Página 2 de 2</p>
        </footer>
    </div>
  `;

  const htmlFinal = generarShellHTML("Resumen Mensual", contenidoPaginasHTML);
  await procesarYDescargarPDF(`Resumen_Mensual_${mesActual}`, htmlFinal);
};

// GRUPO 3: ESTADISTICAS GENERALES
// Directorio General
export const reporteDirectorioGeneral = async (estadisticas) => {
  const logoBase64 = await obtenerLogoBase64();
  const fechaActual = new Date().toLocaleDateString();
  const mesActual = new Date().toLocaleString('es-ES', { month: 'long' });
  const anioActual = new Date().getFullYear();

  const miembros = await db.getAllAsync(`
    SELECT m.id, m.nombre, m.apellido, c.nombre as categoria, m.id_condicion 
    FROM miembros m
    JOIN categorias c ON m.id_categoria = c.id
    ORDER BY c.nombre ASC, m.nombre ASC
  `);

  const etiquetaImagen = logoBase64 
    ? `<img src="${logoBase64}" alt="Logo" style="width: 78px; height: 78px; object-fit: contain; border-radius: 8px;">`
    : `<div style="width: 78px; height: 78px; background-color: #e5e7eb; border-radius: 8px;"></div>`;

  const generarMembrete = () => `
    <header class="header">
        <div class="header-info">
            <div class="logo-placeholder">
                ${etiquetaImagen}
            </div>
            <div class="header-title">
                <h1>Iglesia Cristiana Unción Restauradora</h1>
                <p>Mariara, Edo. Carabobo. Sector 1ero Diciembre</p>
            </div>
        </div>
        <div class="header-meta">
            <p class="meta-label">Período</p>
            <p class="meta-value">${mesActual} ${anioActual}</p>
            <p class="meta-date">Generado: ${fechaActual}</p>
        </div>
    </header>`;

  const generarBloqueEstadisticas = () => `
    <section class="stats-grid">
        <div class="stat-card stat-blue"><h3>Total</h3><p>${estadisticas.total}</p></div>
        <div class="stat-card stat-green"><h3>Activos</h3><p>${estadisticas.activos}</p></div>
        <div class="stat-card stat-yellow"><h3>Pasivos</h3><p>${estadisticas.pasivos}</p></div>
        <div class="stat-card stat-red"><h3>Críticos</h3><p>${estadisticas.criticos}</p></div>
    </section>`;

  const cabeceras = `
    <th>ID</th>
    <th>Nombre del Miembro</th>
    <th>Ministerio</th>
    <th>Estado</th>`;

  // === LÓGICA DE PAGINACIÓN ===
  let contenidoPaginasHTML = '';
  let indiceActual = 0;
  let esPrimeraPagina = true;

  while (indiceActual < miembros.length) {
    const limiteFilas = esPrimeraPagina ? 10 : 15;
    const miembrosPagina = miembros.slice(indiceActual, indiceActual + limiteFilas);

    const filasHTML = miembrosPagina.map(m => {
        let badgeClass = m.id_condicion === 3 ? 'badge-critical' : (m.id_condicion === 2 ? 'badge-passive' : 'badge-active');
        let textoCondicion = m.id_condicion === 3 ? 'Crítico' : (m.id_condicion === 2 ? 'Pasivo' : 'Activo');
        return `
        <tr>
            <td style="font-weight: 500;">MBR-${m.id}</td>
            <td style="font-weight: 600;">${m.nombre} ${m.apellido}</td>
            <td>${m.categoria}</td>
            <td><span class="badge ${badgeClass}">${textoCondicion}</span></td>
        </tr>`;
    }).join('');

    contenidoPaginasHTML += `
      <div class="pagina">
          ${generarMembrete()}
          ${esPrimeraPagina ? generarBloqueEstadisticas() : ''}
          
          <section style="flex-grow: 1;">
              ${esPrimeraPagina ? `<h2 style="font-size: 1.25rem; font-weight: 700; margin-bottom: 1rem;">Directorio General</h2>` : ''}
              <div class="table-container">
                  <table>
                      <thead><tr>${cabeceras}</tr></thead>
                      <tbody>${filasHTML}</tbody>
                  </table>
              </div>
          </section>

          <footer class="footer">
              <p>Este documento es confidencial y de uso exclusivo interno del Ministerio.</p>
              <p style="margin-top: 0.25rem;">Generado por el Sistema de Gestión Ministerial</p>
          </footer>
      </div>
    `;

    indiceActual += limiteFilas;
    esPrimeraPagina = false;
  }

  const htmlFinal = generarShellHTML("Directorio General", contenidoPaginasHTML);
  await procesarYDescargarPDF("Directorio_General", htmlFinal);
};

// Metricas por Ministerio
export const reporteMetricasMinisteriales = async () => {
  const logoBase64 = await obtenerLogoBase64();
  const fechaActual = new Date().toLocaleDateString('es-ES');
  const anioActual = new Date().getFullYear();

  // 1. Consultar asistencias y el total esperado (para calcular la puntuación)
  const datosEvolucion = await db.getAllAsync(`
    SELECT c.nombre as ministerio,
           strftime('%Y-%m', act.fecha) as mes_anio,
           SUM(CASE WHEN a.asistio = 1 THEN 1 ELSE 0 END) as total_asistencias,
           COUNT(a.id) as total_esperado
    FROM categorias c
    LEFT JOIN miembros m ON c.id = m.id_categoria
    LEFT JOIN asistencias a ON m.id = a.id_miembro
    INNER JOIN actividades act ON a.id_actividad = act.id
    WHERE act.fecha >= date('now', 'start of month', '-3 months')
    GROUP BY c.id, mes_anio
    ORDER BY mes_anio ASC, c.nombre ASC
  `);

  if (!datosEvolucion || datosEvolucion.length === 0) {
    return alert('No hay suficientes datos registrados para generar este reporte.');
  }

  const mesesUnicos = [...new Set(datosEvolucion.map(d => d.mes_anio))].sort();
  const mesesTrimestre = mesesUnicos.slice(-3);

  const formatearMes = (fechaStr) => {
    const [year, month] = fechaStr.split('-');
    const fecha = new Date(year, parseInt(month) - 1);
    return fecha.toLocaleString('es-ES', { month: 'short' }).toUpperCase();
  };

  // 2. Agrupar datos por Ministerio (guardando el historial y los totales para la puntuación)
  const ministeriosData = {};
  datosEvolucion.forEach(row => {
    if (!ministeriosData[row.ministerio]) {
      ministeriosData[row.ministerio] = { 
        meses: {}, 
        asistenciasTrimestre: 0, 
        esperadoTrimestre: 0 
      };
    }
    ministeriosData[row.ministerio].meses[row.mes_anio] = row.total_asistencias || 0;
    
    // Sumamos solo si el mes pertenece al trimestre actual (para que la puntuación sea exacta)
    if (mesesTrimestre.includes(row.mes_anio)) {
      ministeriosData[row.ministerio].asistenciasTrimestre += (row.total_asistencias || 0);
      ministeriosData[row.ministerio].esperadoTrimestre += (row.total_esperado || 0);
    }
  });

  // 3. Generar las filas HTML de la matriz
  const filasMatrizHTML = Object.keys(ministeriosData).sort().map(ministerio => {
    const datos = ministeriosData[ministerio];
    let columnasMesesHTML = '';

    // Celdas de los meses
    mesesTrimestre.forEach(mes => {
      const valor = datos.meses[mes] || 0;
      columnasMesesHTML += `<td style="text-align: center; color: #4b5563;">${valor}</td>`;
    });

    // Calcular Puntuación del 1 al 100
    const puntuacion = datos.esperadoTrimestre > 0 
      ? Math.round((datos.asistenciasTrimestre / datos.esperadoTrimestre) * 100) 
      : 0;

    // Asignar color según la puntuación (Verde excelente, Naranja regular, Rojo crítico)
    let colorPuntuacion = '#16a34a'; // Verde
    if (puntuacion < 50) colorPuntuacion = '#dc2626'; // Rojo
    else if (puntuacion < 80) colorPuntuacion = '#d97706'; // Naranja

    // Calcular la tendencia (Último mes vs el penúltimo mes)
    const mesActual = mesesTrimestre[mesesTrimestre.length - 1];
    const mesAnterior = mesesTrimestre[mesesTrimestre.length - 2];
    
    const valorActual = datos.meses[mesActual] || 0;
    const valorAnterior = datos.meses[mesAnterior] || 0;
    const diferencia = valorActual - valorAnterior;

    let badgeHTML = `<span style="color: #4b5563; padding: 4px 10px; font-size: 0.85rem; font-weight: 600;">0</span>`;
    if (diferencia > 0) {
      badgeHTML = `<span style="color: #166534; padding: 4px 10px; font-size: 0.85rem; font-weight: 600;">${diferencia}</span>`;
    } else if (diferencia < 0) {
      badgeHTML = `<span style="color: #991b1b; padding: 4px 10px; font-size: 0.85rem; font-weight: 600;">${diferencia}</span>`;
    }

    return `
      <tr style="border-bottom: 1px solid #f3f4f6;">
        <td style="font-weight: 600; color: #1f2937; text-align: left; padding: 12px 8px;">${ministerio}</td>
        ${columnasMesesHTML}
        <td style="text-align: center; background-color: #f8fafc; padding: 12px 8px;">
            <span style="font-weight: 800; font-size: 1.1rem; color: ${colorPuntuacion};">${puntuacion}</span>
            <span style="font-size: 0.75rem; color: #94a3b8;">/100</span>
        </td>
        <td style="text-align: center; padding: 12px 8px;">${badgeHTML}</td>
      </tr>
    `;
  }).join('');

  const thMesesHTML = mesesTrimestre.map(mes => 
    `<th style="text-align: center; padding: 12px 8px; color: #6b7280; font-weight: 600;">${formatearMes(mes)}</th>`
  ).join('');

  const etiquetaImagen = logoBase64 
    ? `<img src="${logoBase64}" alt="Logo" style="width: 78px; height: 78px; object-fit: contain; border-radius: 8px;">`
    : `<div style="width: 78px; height: 78px; background-color: #e5e7eb; border-radius: 8px;"></div>`;

  const contenidoHTML = `
    <div class="pagina">
        <header class="header">
            <div class="header-info">
                <div class="logo-placeholder">${etiquetaImagen}</div>
                <div class="header-title">
                    <h1>Iglesia Cristiana Unción Restauradora</h1>
                    <p>Mariara, Edo. Carabobo. Sector 1ero Diciembre</p>
                </div>
            </div>
            <div class="header-meta">
                <p class="meta-label">Rendimiento Trimestral</p>
                <p class="meta-value">Trimestre Actual ${anioActual}</p>
                <p class="meta-date">Generado: ${fechaActual}</p>
            </div>
        </header>
        
        <section style="flex-grow: 1; margin-top: 1.5rem;">
            <h2 style="font-size: 1.25rem; font-weight: 700; margin-bottom: 1rem; color: #1f2937; border-bottom: 2px solid #e5e7eb; padding-bottom: 0.5rem;">
                Matriz de Puntuación y Evolución
            </h2>
            <div class="table-container" style="box-shadow: 0 1px 3px rgba(0,0,0,0.1); border-radius: 8px; overflow: hidden; border: 1px solid #e5e7eb;">
                <table style="width: 100%; border-collapse: collapse;">
                    <thead style="background-color: #f9fafb; border-bottom: 2px solid #e5e7eb;">
                        <tr>
                            <th style="text-align: left; width: 30%; padding: 12px 8px; color: #374151;">Ministerio</th>
                            ${thMesesHTML}
                            <th style="text-align: center; background-color: #f1f5f9; color: #334155; padding: 12px 8px;">Puntuación</th>
                            <th style="text-align: center; padding: 12px 8px; color: #374151;">Tendencia Actual</th>
                        </tr>
                    </thead>
                    <tbody>${filasMatrizHTML}</tbody>
                </table>
            </div>
            
            <div style="margin-top: 2rem; display: flex; gap: 1rem;">
                <div style="flex: 1; padding: 1rem; background-color: #f8fafc; border-left: 4px solid #3b82f6; border-radius: 4px;">
                    <h4 style="margin: 0 0 0.5rem 0; color: #1e3a8a; font-size: 0.9rem;">Sobre la Puntuación (0-100)</h4>
                    <p style="font-size: 0.8rem; color: #475569; margin: 0; line-height: 1.4;">
                        Representa el porcentaje de efectividad del ministerio en el trimestre. Se calcula dividiendo las asistencias reales entre las asistencias esperadas (capacidad total del ministerio).
                    </p>
                </div>
                <div style="flex: 1; padding: 1rem; background-color: #f8fafc; border-left: 4px solid #94a3b8; border-radius: 4px;">
                    <h4 style="margin: 0 0 0.5rem 0; color: #334155; font-size: 0.9rem;">Sobre la Tendencia</h4>
                    <p style="font-size: 0.8rem; color: #475569; margin: 0; line-height: 1.4;">
                        Compara exclusivamente la cantidad de asistentes del mes más reciente frente a su mes inmediatamente anterior.
                    </p>
                </div>
            </div>
        </section>

        <footer class="footer">
            <p>Este documento es confidencial y de uso exclusivo interno.</p>
            <p style="margin-top: 0.25rem;">Página 1 de 1</p>
        </footer>
    </div>
  `;

  const htmlFinal = generarShellHTML("Metricas Ministeriales", contenidoHTML);
  await procesarYDescargarPDF(`Matriz_Puntuacion_${Date.now()}`, htmlFinal);
};