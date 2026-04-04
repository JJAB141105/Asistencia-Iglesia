import React, { useState, useCallback, useMemo } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View, Text, StyleSheet, FlatList, SectionList, TouchableOpacity, Modal, TextInput, Alert, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import db from '../database/database';

const categoriasG = [
  { id: 1, nombre: 'Niños' },
  { id: 2, nombre: 'Adolescentes' },
  { id: 3, nombre: 'Jóvenes' },
  { id: 4, nombre: 'Adultos' }
];

export default function AttendanceScreen() {
  const [actividades, setActividades] = useState([]);
  
  // Modales
  const [modalFormActividad, setModalFormActividad] = useState(false);
  const [modalDetalles, setModalDetalles] = useState(false);
  const [modalAsistencia, setModalAsistencia] = useState(false);

  // Estados Formulario Actividad
  const [idEditando, setIdEditando] = useState(null);
  const [descripcion, setDescripcion] = useState('');
  const [fecha, setFecha] = useState(new Date());
  const [hora, setHora] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [categoriaSel, setCategoriaSel] = useState(4); 

  // Filtros Pantalla Principal
  const [filtroCategoriaActividad, setFiltroCategoriaActividad] = useState('todas');

  // Estados Detalles de Actividad
  const [actividadSeleccionada, setActividadSeleccionada] = useState(null);
  const [estadisticas, setEstadisticas] = useState([]);

  // Estados Pasar Lista
  const [listaMiembros, setListaMiembros] = useState([]);
  const [filtroCategoriaLista, setFiltroCategoriaLista] = useState('todas'); 
  const [busquedaMiembro, setBusquedaMiembro] = useState(''); // Nuevo estado de búsqueda

  const cargarActividades = async () => {
    try {
      const todas = await db.getAllAsync(`
        SELECT a.*, c.nombre as responsable 
        FROM actividades a 
        JOIN categorias c ON a.id_categoria = c.id 
        ORDER BY a.fecha DESC, a.hora DESC
      `);
      setActividades(todas);
    } catch (error) {
       console.error(error); 
    }
  };

  useFocusEffect(
      useCallback(() => {
        cargarActividades();
      }, []))

  // --- 1. LÓGICA DE AGRUPACIÓN Y ESTADO DE ACTIVIDADES ---
  
  // Determina si la actividad ya pasó o está pendiente
  const getEstatusActividad = (fechaStr, horaStr) => {
    const fechaActividad = new Date(`${fechaStr}T${horaStr}`);
    const ahora = new Date();
    return fechaActividad > ahora ? 'Pendiente' : 'Realizada';
  };

  // Filtra y agrupa las actividades por Mes para el SectionList
  const actividadesAgrupadas = useMemo(() => {
    let filtradas = actividades;
    if (filtroCategoriaActividad !== 'todas') {
      filtradas = actividades.filter(a => a.id_categoria === filtroCategoriaActividad);
    }

    const grupos = filtradas.reduce((acc, act) => {
      // Creamos la cabecera del mes (Ej: "Marzo 2026")
      const [year, month] = act.fecha.split('-');
      const dateObj = new Date(year, month - 1);
      const nombreMes = dateObj.toLocaleString('es-ES', { month: 'long', year: 'numeric' });
      const mesCapitalizado = nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1);

      if (!acc[mesCapitalizado]) acc[mesCapitalizado] = [];
      acc[mesCapitalizado].push(act);
      return acc;
    }, {});

    return Object.keys(grupos).map(key => ({
      title: key,
      data: grupos[key]
    }));
  }, [actividades, filtroCategoriaActividad]);

  // --- MOTOR DE SCORING Y CONDICIONES ---
  const actualizarPuntuacionYCondicion = async () => {
    try {
      // 1. Buscamos el historial de los últimos 30 días uniendo miembros, asistencias y actividades
      const estadisticas = await db.getAllAsync(`
        SELECT 
          m.id as id_miembro,
          COUNT(a.id) as total_actividades,
          SUM(asis.asistio) as total_asistencias
        FROM miembros m
        JOIN asistencias asis ON m.id = asis.id_miembro
        JOIN actividades a ON asis.id_actividad = a.id
        WHERE a.fecha >= date('now', '-30 days')
        GROUP BY m.id
      `);

      // 2. Analizamos a cada miembro y calculamos su nuevo estatus
      for (const stat of estadisticas) {
        if (stat.total_actividades > 0) {
          // Calculamos el porcentaje de 0 a 100
          const porcentaje = (stat.total_asistencias / stat.total_actividades) * 100;
          
          let nuevaCondicion = 1; // Por defecto asumimos Activo
          
          if (porcentaje < 40) {
            nuevaCondicion = 3; // ID 3: Critico
          } 
          if (porcentaje >= 40){
            nuevaCondicion = 2; // ID 2: Pasivo
          }
          if (porcentaje >= 70) {
            nuevaCondicion = 1; // ID 1: Activo
          } 

          // 3. Actualizamos el estatus del miembro en la base de datos
          await db.runAsync(
            'UPDATE miembros SET id_condicion = ? WHERE id = ?',
            [nuevaCondicion, stat.id_miembro]
          );
        }
      }
      console.log("Scoring calculado y condiciones actualizadas correctamente.");
    } catch (error) { 
      console.error("Error al actualizar el Scoring:", error); 
    }
  };

  // --- 2. CRUD DE ACTIVIDADES ---
  const guardarActividad = async () => {
    if (!descripcion) return Alert.alert("Aviso", "Ingresa una descripción");
    
    const year = fecha.getFullYear();
    const month = (fecha.getMonth() + 1).toString().padStart(2, '0');
    const day = fecha.getDate().toString().padStart(2, '0');
    const fechaSql = `${year}-${month}-${day}`;
    const horasStr = hora.getHours().toString().padStart(2, '0');
    const minStr = hora.getMinutes().toString().padStart(2, '0');
    const horaSql = `${horasStr}:${minStr}:00`;

    try {
      if (idEditando) {
        await db.runAsync(`UPDATE actividades SET id_categoria=?, fecha=?, hora=?, descripcion=? WHERE id=?`, 
          [categoriaSel, fechaSql, horaSql, descripcion, idEditando]);
        Alert.alert("Éxito", "Actividad actualizada");
      } else {
        await db.runAsync(`INSERT INTO actividades (id_categoria, fecha, hora, descripcion) VALUES (?, ?, ?, ?)`, 
          [categoriaSel, fechaSql, horaSql, descripcion]);
        Alert.alert("Éxito", "Actividad creada");
      }
      setModalFormActividad(false);
      cargarActividades();
      if(idEditando) setModalDetalles(false); 
    } catch (error) { console.error(error); }
  };

  const eliminarActividad = () => {
    Alert.alert("Confirmar", "¿Eliminar esta actividad y toda su asistencia?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Eliminar", style: "destructive", onPress: async () => {
          await db.runAsync(`DELETE FROM actividades WHERE id=?`, [actividadSeleccionada.id]);
          actualizarPuntuacionYCondicion()
          setModalDetalles(false);
          cargarActividades();
        }
      }
    ]);
  };

  const abrirCrear = () => {
    setIdEditando(null); setDescripcion(''); setFecha(new Date()); setHora(new Date()); setCategoriaSel(4);
    setModalFormActividad(true);
  };

  const abrirEditar = () => {
    setIdEditando(actividadSeleccionada.id);
    setDescripcion(actividadSeleccionada.descripcion);
    setFecha(new Date(`${actividadSeleccionada.fecha}T12:00:00`)); // Fix zona horaria
    
    const [h, m] = actividadSeleccionada.hora.split(':');
    const dateHora = new Date();
    dateHora.setHours(h, m, 0);
    setHora(dateHora);
    
    setCategoriaSel(actividadSeleccionada.id_categoria);
    setModalFormActividad(true);
  };

  // --- 3. RESUMEN DE ACTIVIDAD ---
  const abrirDetalles = async (actividad) => {
    setActividadSeleccionada(actividad);
    try {
      // Solo miembros cuya fecha_ingreso sea menor o igual a la fecha de la actividad
      const miembros = await db.getAllAsync('SELECT id, id_categoria FROM miembros WHERE date(fecha_ingreso) <= date(?)', [actividad.fecha]);
      const asistencias = await db.getAllAsync('SELECT id_miembro, asistio FROM asistencias WHERE id_actividad = ?', [actividad.id]);

      const mapaAsis = {};
      asistencias.forEach(a => mapaAsis[a.id_miembro] = a.asistio);

      const stats = { 
        1: { total: 0, asis: 0, nombre: 'Niños' },
        2: { total: 0, asis: 0, nombre: 'Adolescentes' },
        3: { total: 0, asis: 0, nombre: 'Jóvenes' },
        4: { total: 0, asis: 0, nombre: 'Adultos' },
        total: { total: 0, asis: 0, nombre: 'Total' }
      };

      miembros.forEach(m => {
        if(stats[m.id_categoria]) {
          stats[m.id_categoria].total++;
          stats.total.total++;
          if(mapaAsis[m.id] === 1) {
            stats[m.id_categoria].asis++;
            stats.total.asis++;
          }
        }
      });
      // Mostrar primero los grupos y luego el total
      setEstadisticas([
        stats[1],
        stats[2],
        stats[3],
        stats[4],
        stats.total
      ]);
      setModalDetalles(true);
    } catch (error) { console.error(error); }
  };

  // --- 4. PASAR LISTA COMPLETA ---
  const abrirPasarLista = async () => {
    try {
      // Solo miembros cuya fecha_ingreso sea menor o igual a la fecha de la actividad
      const miembros = await db.getAllAsync(`
        SELECT m.id as id_miembro, m.nombre, m.apellido, m.id_categoria,
               MAX(COALESCE(asist.asistio, 0)) as asistio
        FROM miembros m
        LEFT JOIN asistencias asist ON m.id = asist.id_miembro AND asist.id_actividad = ?
        WHERE date(m.fecha_ingreso) <= date(?)
        GROUP BY m.id
        ORDER BY m.nombre ASC
      `, [actividadSeleccionada.id, actividadSeleccionada.fecha]);

      const listaFormateada = miembros.map(m => ({ ...m, asistio: m.asistio === 1 }));
      setListaMiembros(listaFormateada);
      setBusquedaMiembro('');
      setModalDetalles(false); 
      setModalAsistencia(true); 
    } catch (error) { console.error(error); }
  };

  const toggleAsistencia = (id_miembro) => {
    const nuevaLista = listaMiembros.map(m => 
      m.id_miembro === id_miembro ? { ...m, asistio: !m.asistio } : m
    );
    setListaMiembros(nuevaLista);
  };

  const guardarAsistencia = async () => {
    try {
      const horaActual = new Date().toTimeString().split(' ')[0];
      await db.runAsync(`DELETE FROM asistencias WHERE id_actividad = ?`, [actividadSeleccionada.id]);
      
      for (const m of listaMiembros) {
        await db.runAsync(`
          INSERT INTO asistencias (id_miembro, id_actividad, hora, asistio) 
          VALUES (?, ?, ?, ?)`,
          [m.id_miembro, actividadSeleccionada.id, horaActual, m.asistio ? 1 : 0]
        );
      }

      await actualizarPuntuacionYCondicion();

      Alert.alert("Listo", "Asistencia guardada exitosamente");
      setModalAsistencia(false);
      setModalDetalles(false);
      cargarActividades(); 
    } catch (error) { console.error(error); }
  };

  // Filtrado de miembros en la lista (Categoría + Buscador)
  const miembrosMostrados = listaMiembros.filter(m => {
    const coincideCategoria = filtroCategoriaLista === 'todas' ? true : m.id_categoria === filtroCategoriaLista;
    const nombreCompleto = `${m.nombre} ${m.apellido}`.toLowerCase();
    const coincideBusqueda = nombreCompleto.includes(busquedaMiembro.toLowerCase());
    return coincideCategoria && coincideBusqueda;
  });

  return (
    <View style={styles.container}>
      
      {/* 1. FILTROS PRINCIPALES DE ACTIVIDADES */}
      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <TouchableOpacity 
            style={[styles.filterChip, filtroCategoriaActividad === 'todas' && styles.filterChipActive]}
            onPress={() => setFiltroCategoriaActividad('todas')}
          >
            <Text style={[styles.filterText, filtroCategoriaActividad === 'todas' && styles.filterTextActive]}>Todas</Text>
          </TouchableOpacity>
          {categoriasG.map(cat => (
            <TouchableOpacity 
              key={'filtro_act_' + cat.id}
              style={[styles.filterChip, filtroCategoriaActividad === cat.id && styles.filterChipActive]}
              onPress={() => setFiltroCategoriaActividad(cat.id)}
            >
              <Text style={[styles.filterText, filtroCategoriaActividad === cat.id && styles.filterTextActive]}>
                {cat.nombre}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* 2. LISTA AGRUPADA DE ACTIVIDADES */}
      <SectionList
        sections={actividadesAgrupadas}
        keyExtractor={(item) => item.id.toString()}
        renderSectionHeader={({ section: { title } }) => (
          <Text style={styles.sectionHeader}>{title}</Text>
        )}
        renderItem={({ item }) => {
          const estatus = getEstatusActividad(item.fecha, item.hora);
          const isPendiente = estatus === 'Pendiente';

          return (
            <TouchableOpacity style={styles.card} onPress={() => abrirDetalles(item)}>
              <View style={{flex: 1}}>
                <Text style={styles.cardTitle}>{item.descripcion}</Text>
                <Text style={styles.cardSub}>{item.fecha} a las {item.hora.slice(0,5)} • Org: {item.responsable}</Text>
                
                {/* Badge de Estatus */}
                <View style={[styles.badge, isPendiente ? styles.badgePendiente : styles.badgeRealizada]}>
                  <Text style={[styles.badgeText, isPendiente ? styles.badgeTextPendiente : styles.badgeTextRealizada]}>
                    {estatus}
                  </Text>
                </View>

              </View>
              <Ionicons name="chevron-forward" size={24} color="#ccc" />
            </TouchableOpacity>
          )
        }}
        ListEmptyComponent={<Text style={styles.empty}>No hay actividades registradas en esta categoría.</Text>}
        contentContainerStyle={{ paddingBottom: 80 }}
      />

      <TouchableOpacity style={styles.fab} onPress={abrirCrear}>
        <Ionicons name="add" size={30} color="white" />
      </TouchableOpacity>

      {/* --- MODAL DETALLES / RESUMEN --- */}
      <Modal visible={modalDetalles} animationType="slide" transparent={true}>
        <View style={styles.modalCentered}>
          <View style={styles.modalView}>
            {actividadSeleccionada && (
              <>
                <Text style={styles.modalTitle}>Resumen de Actividad</Text>
                <View style={{ width: '100%', marginBottom: 15 }}>
                  <Text style={styles.detailText}><Text style={{fontWeight: 'bold'}}>Actividad:</Text> {actividadSeleccionada.descripcion}</Text>
                  <Text style={styles.detailText}><Text style={{fontWeight: 'bold'}}>Fecha:</Text> {actividadSeleccionada.fecha} a las {actividadSeleccionada.hora.slice(0,5)}</Text>
                  <Text style={styles.detailText}><Text style={{fontWeight: 'bold'}}>Ministerio:</Text> {actividadSeleccionada.responsable}</Text>
                </View>

                <Text style={[styles.modalTitle, {fontSize: 16}]}>Asistencia Histórica:</Text>
                <View style={{ width: '100%', marginBottom: 20 }}>
                  {estadisticas.map((est, i) => (
                    <View key={i} style={styles.statRow}>
                      <Text style={{fontSize: 15}}>{est.nombre}</Text>
                      <Text style={{fontWeight: 'bold', color: est.asis > 0 ? '#4CAF50' : 'gray'}}>
                        {est.asis} / {est.total}
                      </Text>
                    </View>
                  ))}
                </View>

                <View style={styles.actionButtonsRow}>
                  <TouchableOpacity style={styles.iconBtnRed} onPress={eliminarActividad}>
                    <Ionicons name="trash" size={20} color="white" />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.iconBtnOrange} onPress={abrirEditar}>
                    <Ionicons name="pencil" size={20} color="white" />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.mainActionBtn} onPress={abrirPasarLista}>
                    <Text style={{color: 'white', textAlign: 'center', fontWeight: 'bold'}}>Pasar Asistencia</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity style={{marginTop: 15}} onPress={() => setModalDetalles(false)}>
                  <Text style={{color: 'white', backgroundColor: '#757575', paddingVertical: 13, paddingHorizontal: 20, borderRadius: 10, fontWeight: 'bold'}}>Cerrar</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* --- MODAL PASAR LISTA (PANTALLA COMPLETA) --- */}
      <Modal visible={modalAsistencia} animationType="slide">
        <View style={styles.attendanceContainer}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => {
              setModalAsistencia(false)
              setModalDetalles(true) // Regresa al detalle
            }}>
              <Ionicons name="arrow-back" size={28} color="black" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Pasar Lista</Text>
            <View style={{ width: 28 }} /> 
          </View>

          {/* Buscador de Miembros */}
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={20} color="#888" style={{marginRight: 10}} />
            <TextInput 
              style={styles.searchInput}
              placeholder="Buscar por nombre o apellido..."
              value={busquedaMiembro}
              onChangeText={setBusquedaMiembro}
            />
            {busquedaMiembro.length > 0 && (
              <TouchableOpacity onPress={() => setBusquedaMiembro('')}>
                <Ionicons name="close-circle" size={20} color="#888" />
              </TouchableOpacity>
            )}
          </View>

          {/* Filtros horizontales por categoría */}
          <View style={styles.filterContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <TouchableOpacity
                style={[styles.filterChip, filtroCategoriaLista === 'todas' && styles.filterChipActive]}
                onPress={() => setFiltroCategoriaLista('todas')}
              >
                <Text style={[styles.filterText, filtroCategoriaLista === 'todas' && styles.filterTextActive]}>Todos</Text>
              </TouchableOpacity>
              {categoriasG.map(cat => (
                <TouchableOpacity 
                  key={'filtro_lista_' + cat.id}
                  style={[styles.filterChip, filtroCategoriaLista === cat.id && styles.filterChipActive]}
                  onPress={() => setFiltroCategoriaLista(cat.id)}
                >
                  <Text style={[styles.filterText, filtroCategoriaLista === cat.id && styles.filterTextActive]}>
                    {cat.nombre}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <FlatList
            data={miembrosMostrados}
            keyExtractor={(item) => item.id_miembro.toString()}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.memberRow} onPress={() => toggleAsistencia(item.id_miembro)}>
                <Text style={styles.memberName}>{item.nombre} {item.apellido}</Text>
                {item.asistio ? (
                  <Ionicons name="checkmark-circle" size={28} color="#4CAF50" />
                ) : (
                  <Ionicons name="ellipse-outline" size={28} color="#ccc" />
                )}
              </TouchableOpacity>
            )}
            ListEmptyComponent={<Text style={styles.empty}>No se encontraron miembros.</Text>}
          />

          <View style={styles.footer}>
            <TouchableOpacity style={styles.massiveSaveBtn} onPress={guardarAsistencia}>
              <Text style={styles.saveBtnText}>Guardar Asistencia Completa</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* --- MODAL CREAR/EDITAR ACTIVIDAD --- */}
      <Modal visible={modalFormActividad} animationType="fade" transparent={true}>
        <View style={styles.modalCentered}>
          <View style={styles.modalView}>
            <Text style={styles.modalTitle}>{idEditando ? 'Editar Actividad' : 'Nueva Actividad'}</Text>
            
            <TextInput placeholder="Ej: Culto de Jóvenes" style={styles.input} value={descripcion} onChangeText={setDescripcion} />
            
            <Text style={styles.label}>Ministerio Responsable:</Text>
            <View style={styles.tagsContainer}>
              {categoriasG.map(cat => (
                <TouchableOpacity key={'form_' + cat.id} style={[styles.tag, categoriaSel === cat.id && styles.tagActive]} onPress={() => setCategoriaSel(cat.id)}>
                  <Text style={[styles.tagText, categoriaSel === cat.id && styles.tagTextActive]}>{cat.nombre}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.rowPickers}>
              <TouchableOpacity style={[styles.dateBtn, {flex: 1, marginRight: 5}]} onPress={() => setShowDatePicker(true)}>
                <Ionicons name="calendar-outline" size={18} color="#555" />
                <Text style={{ marginLeft: 8, fontSize: 13 }}>{fecha.toLocaleDateString()}</Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.dateBtn, {flex: 1, marginLeft: 5}]} onPress={() => setShowTimePicker(true)}>
                <Ionicons name="time-outline" size={18} color="#555" />
                <Text style={{ marginLeft: 8, fontSize: 13 }}>
                  {hora.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                </Text>
              </TouchableOpacity>
            </View>

            {showDatePicker && (
              <DateTimePicker value={fecha} mode="date" display="default" onChange={(e, date) => { setShowDatePicker(false); if (date) setFecha(date); }} />
            )}
            {showTimePicker && (
              <DateTimePicker value={hora} mode="time" display="default" onChange={(e, date) => { setShowTimePicker(false); if (date) setHora(date); }} />
            )}

            <View style={styles.btnRow}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalFormActividad(false)}>
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={guardarActividad}>
                <Text style={styles.saveBtnText}>Guardar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  
  // SectionList Cabeceras
  sectionHeader: { fontSize: 18, fontWeight: 'bold', backgroundColor: '#f5f5f5', paddingHorizontal: 15, paddingVertical: 10, color: '#2196F3', marginTop: 5 },
  
  card: { backgroundColor: 'white', padding: 15, marginHorizontal: 15, marginTop: 8, borderRadius: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', elevation: 2 },
  cardTitle: { fontSize: 16, fontWeight: 'bold', color: '#333' },
  cardSub: { fontSize: 13, color: 'gray', marginTop: 4 },
  
  // Badges (Pendiente / Realizada)
  badge: { alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  badgePendiente: { backgroundColor: '#E3F2FD' },
  badgeRealizada: { backgroundColor: '#E8F5E9' },
  badgeText: { fontSize: 11, fontWeight: 'bold' },
  badgeTextPendiente: { color: '#1976D2' },
  badgeTextRealizada: { color: '#2E7D32' },

  fab: { position: 'absolute', right: 20, bottom: 20, backgroundColor: '#2196F3', width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', elevation: 5 },
  empty: { textAlign: 'center', marginTop: 40, color: 'gray', paddingHorizontal: 20 },
  
  modalCentered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.5)' },
  modalView: { width: '90%', backgroundColor: 'white', borderRadius: 15, padding: 20, elevation: 5, alignItems: 'center' },
  modalTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 15, textAlign: 'center' },
  
  detailText: { fontSize: 15, marginBottom: 5, color: '#444' },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#eee' },
  actionButtonsRow: { flexDirection: 'row', justifyContent: 'center', width: '100%', marginTop: 10 },
  iconBtnRed: { backgroundColor: '#F44336', padding: 12, borderRadius: 8, justifyContent: 'center', alignItems: 'center', width: '20%' },
  iconBtnOrange: { backgroundColor: '#FF9800', padding: 12, marginLeft: 8, borderRadius: 8, justifyContent: 'center', alignItems: 'center', width: '20%' },
  mainActionBtn: { backgroundColor: '#4CAF50', padding: 12, marginLeft: 12, borderRadius: 8, justifyContent: 'center', alignItems: 'center', width: '50%' },

  attendanceContainer: { flex: 1, backgroundColor: '#fff' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, borderBottomWidth: 1, borderBottomColor: '#eee', paddingTop: 20 },
  headerTitle: { fontSize: 18, fontWeight: 'bold' },
  
  // Buscador
  searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f0f0f0', marginHorizontal: 15, marginVertical: 10, paddingHorizontal: 15, borderRadius: 10, height: 45 },
  searchInput: { flex: 1, fontSize: 16, color: '#333' },

  filterContainer: { paddingVertical: 10, paddingHorizontal: 15, backgroundColor: '#fafafa' },
  filterChip: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20, backgroundColor: '#e0e0e0', marginRight: 10 },
  filterChipActive: { backgroundColor: '#2196F3' },
  filterText: { color: '#555', fontWeight: 'bold' },
  filterTextActive: { color: 'white' },

  memberRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#f9f9f9' },
  memberName: { fontSize: 16, color: '#333' },
  footer: { padding: 15, borderTopWidth: 1, borderTopColor: '#eee', backgroundColor: '#fff' },
  massiveSaveBtn: { backgroundColor: '#4CAF50', padding: 15, borderRadius: 10, alignItems: 'center' },

  input: { borderBottomWidth: 1, borderColor: '#ccc', marginBottom: 15, paddingVertical: 8, fontSize: 16, width: '100%' },
  label: { fontSize: 14, color: '#555', marginBottom: 8, fontWeight: 'bold', alignSelf: 'flex-start' },
  tagsContainer: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 15, justifyContent: 'center' },
  tag: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 20, backgroundColor: '#eee', margin: 4 },
  tagActive: { backgroundColor: '#2196F3' },
  tagText: { color: '#555', fontSize: 13 },
  tagTextActive: { color: 'white', fontWeight: 'bold' },
  rowPickers: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginBottom: 20 },
  dateBtn: { flexDirection: 'row', padding: 12, backgroundColor: '#f9f9f9', borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#eee' },
  btnRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%' },
  cancelBtn: { flex: 1, backgroundColor: '#f44336', padding: 12, borderRadius: 8, marginRight: 10, alignItems: 'center' },
  cancelBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  saveBtn: { flex: 1, backgroundColor: '#2196F3', padding: 12, borderRadius: 8, alignItems: 'center' },
  saveBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
});