import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Modal, TextInput, Alert, ScrollView } from 'react-native';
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
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [categoriaSel, setCategoriaSel] = useState(4); // Categoría Responsable

  // Estados Detalles de Actividad
  const [actividadSeleccionada, setActividadSeleccionada] = useState(null);
  const [estadisticas, setEstadisticas] = useState([]);

  // Estados Pasar Lista
  const [listaMiembros, setListaMiembros] = useState([]);
  const [filtroCategoria, setFiltroCategoria] = useState(4); // Empieza mostrando Adultos

  const cargarActividades = async () => {
    try {
      const todas = await db.getAllAsync(`
        SELECT a.*, c.nombre as responsable 
        FROM actividades a 
        JOIN categorias c ON a.id_categoria = c.id 
        ORDER BY a.fecha DESC, a.id DESC
      `);
      setActividades(todas);
    } catch (error) {
       console.error(error); 
    }
  };

  useEffect(() => { cargarActividades(); }, []);

  // --- 1. CRUD DE ACTIVIDADES ---
  const guardarActividad = async () => {
    if (!descripcion) return Alert.alert("Aviso", "Ingresa una descripción");
    const horaActual = new Date().toTimeString().split(' ')[0];
    const fechaSql = fecha.toISOString().split('T')[0];

    try {
      if (idEditando) {
        await db.runAsync(`UPDATE actividades SET id_categoria=?, fecha=?, descripcion=? WHERE id=?`, 
          [categoriaSel, fechaSql, descripcion, idEditando]);
        Alert.alert("Éxito", "Actividad actualizada");
      } else {
        await db.runAsync(`INSERT INTO actividades (id_categoria, fecha, hora, descripcion) VALUES (?, ?, ?, ?)`, 
          [categoriaSel, fechaSql, horaActual, descripcion]);
        Alert.alert("Éxito", "Actividad creada");
      }
      setModalFormActividad(false);
      cargarActividades();
      if(idEditando) setModalDetalles(false); // Cierra detalles si venía de ahí
    } catch (error) { console.error(error); }
  };

  const eliminarActividad = () => {
    Alert.alert("Confirmar", "¿Eliminar esta actividad y toda su asistencia?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Eliminar", style: "destructive", onPress: async () => {
          await db.runAsync(`DELETE FROM actividades WHERE id=?`, [actividadSeleccionada.id]);
          setModalDetalles(false);
          cargarActividades();
        }
      }
    ]);
  };

  const abrirCrear = () => {
    setIdEditando(null); setDescripcion(''); setFecha(new Date()); setCategoriaSel(4);
    setModalFormActividad(true);
  };

  const abrirEditar = () => {
    setIdEditando(actividadSeleccionada.id);
    setDescripcion(actividadSeleccionada.descripcion);
    setFecha(new Date(actividadSeleccionada.fecha));
    setCategoriaSel(actividadSeleccionada.id_categoria);
    setModalFormActividad(true);
  };

  // --- 2. RESUMEN DE ACTIVIDAD (DETALLES) ---
  const abrirDetalles = async (actividad) => {
    setActividadSeleccionada(actividad);
    
    // Calculamos las estadísticas leyendo todos los miembros y la asistencia de esta actividad
    try {
      const miembros = await db.getAllAsync('SELECT id, id_categoria FROM miembros');
      const asistencias = await db.getAllAsync('SELECT id_miembro, asistio FROM asistencias WHERE id_actividad = ?', [actividad.id]);
      
      const mapaAsis = {};
      asistencias.forEach(a => mapaAsis[a.id_miembro] = a.asistio);

      const stats = { 
        1: { total: 0, asis: 0, nombre: 'Niños' }, 2: { total: 0, asis: 0, nombre: 'Adolescentes' }, 
        3: { total: 0, asis: 0, nombre: 'Jóvenes' }, 4: { total: 0, asis: 0, nombre: 'Adultos' } 
      };

      miembros.forEach(m => {
        if(stats[m.id_categoria]) {
          stats[m.id_categoria].total++;
          if(mapaAsis[m.id] === 1) stats[m.id_categoria].asis++;
        }
      });
      setEstadisticas(Object.values(stats));
      setModalDetalles(true);
    } catch (error) { console.error(error); }
  };

  // --- 3. PASAR LISTA COMPLETA ---
  const abrirPasarLista = async () => {
    try {
      // Traemos TODOS los miembros de TODAS las categorías
      const miembros = await db.getAllAsync(`
        SELECT m.id as id_miembro, m.nombre, m.apellido, m.id_categoria,
               MAX(COALESCE(asist.asistio, 0)) as asistio
        FROM miembros m
        LEFT JOIN asistencias asist ON m.id = asist.id_miembro AND asist.id_actividad = ?
        GROUP BY m.id
        ORDER BY m.nombre ASC
      `, [actividadSeleccionada.id]);

      const listaFormateada = miembros.map(m => ({ ...m, asistio: m.asistio === 1 }));
      setListaMiembros(listaFormateada);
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
      Alert.alert("Listo", "Asistencia guardada");
      setModalAsistencia(false);
    } catch (error) { console.error(error); }
  };

  // Miembros filtrados para la vista actual (el estado listaMiembros guarda a TODOS)
  const miembrosMostrados = listaMiembros.filter(m => m.id_categoria === filtroCategoria);

  return (
    <View style={styles.container}>
      {/* 1. LISTA DE ACTIVIDADES */}
      <FlatList
        data={actividades}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} onPress={() => abrirDetalles(item)}>
            <View>
              <Text style={styles.cardTitle}>{item.descripcion}</Text>
              <Text style={styles.cardSub}>{item.fecha} • Org: {item.responsable}</Text>
            </View>
            <Ionicons name="stats-chart" size={24} color="#2196F3" />
          </TouchableOpacity>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No hay actividades registradas.</Text>}
        contentContainerStyle={{ paddingBottom: 80 }}
      />

      <TouchableOpacity style={styles.fab} onPress={abrirCrear}>
        <Ionicons name="add" size={30} color="white" />
      </TouchableOpacity>

      {/* 2. MODAL DETALLES / RESUMEN */}
      <Modal visible={modalDetalles} animationType="slide" transparent={true}>
        <View style={styles.modalCentered}>
          <View style={styles.modalView}>
            {actividadSeleccionada && (
              <>
                <Text style={styles.modalTitle}>Resumen de Actividad</Text>
                <View style={{ width: '100%', marginBottom: 15 }}>
                  <Text style={styles.detailText}>Descripción: {actividadSeleccionada.descripcion}</Text>
                  <Text style={styles.detailText}>Fecha: {actividadSeleccionada.fecha}</Text>
                  <Text style={styles.detailText}>Resp: {actividadSeleccionada.responsable}</Text>
                </View>

                <Text style={[styles.modalTitle, {fontSize: 16}]}>Asistencia hasta ahora:</Text>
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
                    <Text style={{color: 'white', fontWeight: 'bold'}}>Pasar Asistencia</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity style={{marginTop: 15}} onPress={() => setModalDetalles(false)}>
                  <Text style={{color: 'white', backgroundColor: '#2196F3', padding: 12, borderRadius: 10, fontWeight: 'bold'}}>Cerrar Resumen</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* 3. MODAL PASAR LISTA (PANTALLA COMPLETA) */}
      <Modal visible={modalAsistencia} animationType="slide">
        <View style={styles.attendanceContainer}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => {
              setModalAsistencia(false)
              setModalDetalles(true)
            }}>
              <Ionicons name="close" size={28} color="black" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Pasar Lista</Text>
            <View style={{ width: 28 }} /> 
          </View>

          {/* Filtros horizontales por categoría */}
          <View style={styles.filterContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {categoriasG.map(cat => (
                <TouchableOpacity 
                  key={'filtro_' + cat.id} // <-- CORRECCIÓN AQUÍ
                  style={[styles.filterChip, filtroCategoria === cat.id && styles.filterChipActive]}
                  onPress={() => setFiltroCategoria(cat.id)}
                >
                  <Text style={[styles.filterText, filtroCategoria === cat.id && styles.filterTextActive]}>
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
            ListEmptyComponent={<Text style={styles.empty}>No hay miembros en esta categoría.</Text>}
          />

          <View style={styles.footer}>
            <TouchableOpacity style={styles.massiveSaveBtn} onPress={guardarAsistencia}>
              <Text style={styles.saveBtnText}>Guardar Asistencia</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* 4. MODAL CREAR/EDITAR ACTIVIDAD */}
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

            <TouchableOpacity style={styles.dateBtn} onPress={() => setShowDatePicker(true)}>
              <Ionicons name="calendar-outline" size={18} color="#555" />
              <Text style={{ marginLeft: 8 }}>Fecha: {fecha.toLocaleDateString()}</Text>
            </TouchableOpacity>

            {showDatePicker && (
              <DateTimePicker value={fecha} mode="date" display="default" onChange={(e, date) => { setShowDatePicker(false); if (date) setFecha(date); }} />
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
  card: { backgroundColor: 'white', padding: 15, marginHorizontal: 15, marginTop: 10, borderRadius: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', elevation: 2 },
  cardTitle: { fontSize: 16, fontWeight: 'bold', color: '#333' },
  cardSub: { fontSize: 13, color: 'gray', marginTop: 4 },
  fab: { position: 'absolute', right: 20, bottom: 20, backgroundColor: '#2196F3', width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', elevation: 5 },
  empty: { textAlign: 'center', marginTop: 40, color: 'gray', paddingHorizontal: 20 },
  
  modalCentered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.5)' },
  modalView: { width: '90%', backgroundColor: 'white', borderRadius: 15, padding: 20, elevation: 5, alignItems: 'center' },
  modalTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 15, textAlign: 'center' },
  
  // Resumen / Detalles
  detailText: { fontSize: 15, marginBottom: 5, color: '#444' },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#eee' },
  actionButtonsRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginTop: 10 },
  iconBtnRed: { backgroundColor: '#F44336', padding: 12, borderRadius: 8, justifyContent: 'center', alignItems: 'center', width: '20%' },
  iconBtnOrange: { backgroundColor: '#FF9800', padding: 12, borderRadius: 8, justifyContent: 'center', alignItems: 'center', width: '20%' },
  mainActionBtn: { backgroundColor: '#4CAF50', padding: 12, borderRadius: 8, justifyContent: 'center', alignItems: 'center', width: '50%' },

  // Pasar Lista Pantalla Completa
  attendanceContainer: { flex: 1, backgroundColor: '#fff' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, borderBottomWidth: 1, borderBottomColor: '#eee', paddingTop: 20 },
  headerTitle: { fontSize: 18, fontWeight: 'bold' },
  
  // Filtros horizontales
  filterContainer: { paddingVertical: 10, paddingHorizontal: 15, borderBottomWidth: 1, borderBottomColor: '#eee', backgroundColor: '#fafafa' },
  filterChip: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20, backgroundColor: '#e0e0e0', marginRight: 10 },
  filterChipActive: { backgroundColor: '#2196F3' },
  filterText: { color: '#555', fontWeight: 'bold' },
  filterTextActive: { color: 'white' },

  memberRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#f9f9f9' },
  memberName: { fontSize: 16, color: '#333' },
  footer: { padding: 15, borderTopWidth: 1, borderTopColor: '#eee', backgroundColor: '#fff' },
  massiveSaveBtn: { backgroundColor: '#4CAF50', padding: 15, borderRadius: 10, alignItems: 'center' },

  // Inputs y botones de formularios
  input: { borderBottomWidth: 1, borderColor: '#ccc', marginBottom: 15, paddingVertical: 8, fontSize: 16, width: '100%' },
  label: { fontSize: 14, color: '#555', marginBottom: 8, fontWeight: 'bold', alignSelf: 'flex-start' },
  tagsContainer: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 15, justifyContent: 'center' },
  tag: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 20, backgroundColor: '#eee', margin: 4 },
  tagActive: { backgroundColor: '#2196F3' },
  tagText: { color: '#555', fontSize: 13 },
  tagTextActive: { color: 'white', fontWeight: 'bold' },
  dateBtn: { flexDirection: 'row', padding: 12, backgroundColor: '#f9f9f9', borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginBottom: 20, borderWidth: 1, borderColor: '#eee', width: '100%' },
  btnRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%' },
  cancelBtn: { flex: 1, backgroundColor: 'red', padding: 12, borderRadius: 8, marginRight: 10, alignItems: 'center' },
  cancelBtnText: { color: '#f5f5f5', fontWeight: 'bold', fontSize: 16 },
  saveBtn: { flex: 1, backgroundColor: '#2196F3', padding: 12, borderRadius: 8, alignItems: 'center' },
  saveBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
});