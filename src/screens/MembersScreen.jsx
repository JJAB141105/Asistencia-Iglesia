import React, { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Modal, TextInput, Alert, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import db from '../database/database';

export default function MembersScreen() {
  const [miembros, setMiembros] = useState([]);
  const [categorias, setCategorias] = useState([{ id: 'todas', nombre: 'Todas' }]);
  const [filtroCategoria, setFiltroCategoria] = useState('todas');
  
  const [modalVisible, setModalVisible] = useState(false);
  const [modalVisible_2, setModalVisible_2 ] = useState(false);
  
  const [modalVisible_Detalles, setModalVisible_Detalles] = useState(false);
  const [miembroSeleccionado, setMiembroSeleccionado] = useState([]);

  // Estados para el formulario
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [telefono, setTelefono] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState(new Date());
  const [condicion, setCondicion] = useState(1);
  const [selectedMemberId, setSelectedMemberId] = useState(null);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const cargarDatos = async () => {
    try {
      // Cargar miembros
      const todosMiembros = await db.getAllAsync(`
        SELECT m.*, cond.nombre as condicion_nombre, cat.nombre as categoria_nombre
        FROM miembros m 
        JOIN condiciones cond ON m.id_condicion = cond.id
        JOIN categorias cat ON m.id_categoria = cat.id
        ORDER BY m.nombre ASC
      `);
      setMiembros(todosMiembros);

      // Cargar categorías para los filtros
      const todasCategorias = await db.getAllAsync(`SELECT * FROM categorias`);
      setCategorias([{ id: 'todas', nombre: 'Todas' }, ...todasCategorias]);
    } catch (error) {
      console.error("Error cargando datos:", error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      // 1. Código que se ejecuta cuando la pantalla ENTRA en foco

      const fetchData = async () => {
        cargarDatos();
      };
      fetchData();

      return () => {
        // 2. Código que se ejecuta cuando la pantalla PIERDE el foco
      };
    }, []))

  const registrarMiembro = async () => {
    if (!nombre || !apellido) {
      Alert.alert("Error", "Nombre y Apellido son obligatorios");
      return;
    }

    const hoy = new Date();
    let edad = hoy.getFullYear() - fechaNacimiento.getFullYear();
    const diferenciaMeses = hoy.getMonth() - fechaNacimiento.getMonth();
    
    if (diferenciaMeses < 0 || (diferenciaMeses === 0 && hoy.getDate() < fechaNacimiento.getDate())) {
        edad--;
    }
    
    let id_categoria = 4; 
    if (edad <= 35) id_categoria = 3;
    if (edad <= 17) id_categoria = 2;
    if (edad <= 12) id_categoria = 1;

    try {
      await db.runAsync(`
        INSERT INTO miembros (nombre, apellido, fecha_nacimiento, edad, id_categoria, telefono, id_condicion, fecha_ingreso)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [nombre, apellido, fechaNacimiento.toISOString().split('T')[0], edad, id_categoria, telefono, 1, hoy.toISOString().split('T')[0]]
      );
      
      Alert.alert("Éxito", "Miembro registrado correctamente");
      setModalVisible(false);
      setNombre(''); setApellido(''); setTelefono(''); setFechaNacimiento(new Date());
      cargarDatos(); 
    } catch (error) { console.error(error); }
  };

  const actualizarMiembro = async (id) => {
    if (!nombre || !apellido) {
      Alert.alert("Error", "Nombre y Apellido son obligatorios");
      return;
    }

    const hoy = new Date();
    let edad = hoy.getFullYear() - fechaNacimiento.getFullYear();
    const diferenciaMeses = hoy.getMonth() - fechaNacimiento.getMonth();

    if (diferenciaMeses < 0 || (diferenciaMeses === 0 && hoy.getDate() < fechaNacimiento.getDate())) {
        edad--;
    }
    
    let id_categoria = 4; 
    if (edad <= 35) id_categoria = 3;
    if (edad <= 17) id_categoria = 2;
    if (edad <= 12) id_categoria = 1;

    try {
      await db.runAsync(`
        UPDATE miembros 
        SET nombre = ?, apellido = ?, fecha_nacimiento = ?, edad = ?, id_categoria = ?, telefono = ?, id_condicion = ?
        WHERE id = ?`,
        [nombre, apellido, fechaNacimiento.toISOString().split('T')[0], edad, id_categoria, telefono, condicion, id]
      );

      Alert.alert("Exito", "Miembro actualizado correctamente.");
      setModalVisible_2(false);
      setModalVisible_Detalles(false);
      setNombre(''); setApellido(''); setTelefono(''); setCondicion(1); setFechaNacimiento(new Date());
      cargarDatos(); 
    } catch (error) { console.error(error); }
  }

  const abrirEdicion = () => {
    setSelectedMemberId(miembroSeleccionado.id);
    setNombre(miembroSeleccionado.nombre);
    setApellido(miembroSeleccionado.apellido);
    setTelefono(miembroSeleccionado.telefono || '');
    setFechaNacimiento(new Date(miembroSeleccionado.fecha_nacimiento));
    setCondicion(miembroSeleccionado.id_condicion);
    setModalVisible_2(true);
  };

  const eliminarMiembro = () => {
    Alert.alert("Confirmar", "Desea eliminar este miembro?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Eliminar", style: "destructive", onPress: async () => {
          await db.runAsync(`DELETE FROM miembros WHERE id=?`, [miembroSeleccionado.id]);
          setModalVisible_Detalles(false);
          cargarDatos();
        }
      }
    ]);
  };

  // Función para determinar el color del estado
  const getStatusColor = (condicionNombre) => {
    if (condicionNombre === 'Activo') return '#4CAF50'; // Verde
    if (condicionNombre === 'Pasivo') return '#FF9800'; // Naranja
    if (condicionNombre === 'Crítico') return '#F44336'; // Rojo
    return '#757575'; // Gris por defecto
  };

  // Filtrar la lista
  const miembrosFiltrados = filtroCategoria === 'todas' 
    ? miembros 
    : miembros.filter(m => m.id_categoria === filtroCategoria);

  return (
    <View style={styles.container}>
      
      {/* FILTROS DE CATEGORÍAS */}
      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {categorias.map(cat => {
            // Calculamos el tamaño para ESTA categoría específica
            const cantidad = cat.id === 'todas' 
              ? miembros.length 
              : miembros.filter(m => m.id_categoria === cat.id).length;

            return (
              <TouchableOpacity 
                key={'filtro_' + cat.id}
                style={[styles.filterChip, filtroCategoria === cat.id && styles.filterChipActive]}
                onPress={() => setFiltroCategoria(cat.id)}
              >
                <Text style={[styles.filterText, filtroCategoria === cat.id && styles.filterTextActive]}>
                  {cat.nombre} ({cantidad})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* LISTA DE MIEMBROS */}
      <FlatList
        data={miembrosFiltrados}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} 
            onPress={() => {
              setMiembroSeleccionado(item);
              setModalVisible_Detalles(true);
            }}
          >
            <View style={{flex: 1}}>
              <Text style={styles.name}>{item.nombre} {item.apellido}</Text>
              <Text style={styles.subtitle}>{item.edad} años • {item.categoria_nombre}</Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.condicion_nombre) }]}>
              <Text style={styles.statusBadgeText}>{item.condicion_nombre}</Text>
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No hay miembros en esta categoría.</Text>}
        contentContainerStyle={{ paddingBottom: 80 }}
      />

      {/* MODAL 1: REGISTRO (Mantenido igual, solo ajustado estilos internos si es necesario) */}
      <Modal visible={modalVisible} animationType='slide' transparent={true}>
        <View style={styles.modalCentered}>
          <View style={styles.modalView}>
            <Text style={styles.modalTitle}>Nuevo Miembro</Text>
            <TextInput placeholder="Nombre" style={styles.input} value={nombre} onChangeText={setNombre} />
            <TextInput placeholder="Apellido" style={styles.input} value={apellido} onChangeText={setApellido} />
            <TextInput placeholder="Teléfono" style={styles.input} value={telefono} onChangeText={setTelefono} keyboardType="phone-pad" />
            <TouchableOpacity style={styles.dateBtn} onPress={() => setShowDatePicker(true)}>
              <Text>Fecha Nac: {fechaNacimiento.toLocaleDateString()}</Text>
            </TouchableOpacity>
            {showDatePicker && (
              <DateTimePicker value={fechaNacimiento} mode="date" display="default" onChange={(e, date) => { setShowDatePicker(false); if (date) setFechaNacimiento(date); }} />
            )}
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <View style={{ width: 15 }} />
              <TouchableOpacity style={styles.saveBtn} onPress={registrarMiembro}>
                <Text style={styles.saveBtnText}>Guardar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL 2: VER DETALLES (TOTALMENTE RENOVADO) */}
      <Modal visible={modalVisible_Detalles} animationType='fade' transparent={true}>
        <View style={styles.modalCentered}>
          <View style={[styles.modalView, { width: '95%', padding: 20 }]}>
            
            {miembroSeleccionado && (
              <ScrollView showsVerticalScrollIndicator={false} style={{width: '100%'}}>
                
                {/* Cabecera del Perfil */}
                <View style={styles.profileHeader}>
                  <View style={styles.avatarPlaceholder}>
                    <Text style={styles.avatarText}>
                      {miembroSeleccionado.nombre ? miembroSeleccionado.nombre.charAt(0) : ''}
                      {miembroSeleccionado.apellido ? miembroSeleccionado.apellido.charAt(0) : ''}
                    </Text>
                  </View>
                  <Text style={styles.profileName}>{miembroSeleccionado.nombre} {miembroSeleccionado.apellido}</Text>
                  <View style={[styles.statusBadge, { backgroundColor: getStatusColor(miembroSeleccionado.condicion_nombre), marginTop: 5, paddingHorizontal: 15, paddingVertical: 6, alignSelf: 'flex', alignItems: 'center' }]}>
                    <Text style={[styles.statusBadgeText, {fontSize: 14}]}>{miembroSeleccionado.condicion_nombre}</Text>
                  </View>
                </View>

                {/* Tarjeta de Información Personal */}
                <View style={styles.infoCard}>
                  <Text style={styles.sectionTitle}>Información Personal</Text>
                  <View style={styles.infoRow}><Text style={styles.boldText}>Ministerio:</Text><Text style={styles.infoText}>{miembroSeleccionado.categoria_nombre}</Text></View>
                  <View style={styles.infoRow}><Text style={styles.boldText}>Edad:</Text><Text style={styles.infoText}>{miembroSeleccionado.edad} años</Text></View>
                  <View style={styles.infoRow}><Text style={styles.boldText}>Nacimiento:</Text><Text style={styles.infoText}>{miembroSeleccionado.fecha_nacimiento}</Text></View>
                  <View style={styles.infoRow}><Text style={styles.boldText}>Teléfono:</Text><Text style={styles.infoText}>{miembroSeleccionado.telefono || 'N/A'}</Text></View>
                  <View style={styles.infoRow}><Text style={styles.boldText}>Ingreso:</Text><Text style={styles.infoText}>{miembroSeleccionado.fecha_ingreso}</Text></View>
                </View>

                {/* Tarjeta de Estadísticas (DATOS DE PRUEBA) */}
                <View style={styles.infoCard}>
                  <Text style={styles.sectionTitle}>Asistencia General</Text>
                  <Text style={styles.weeklyStatsText}>Semana actual: <Text style={{fontWeight:'bold', color: '#2196F3'}}>3 / 4</Text> actividades</Text>
                  
                  <View style={styles.chartsRow}>
                    {/* Gráfica Circular Mensual (CSS) */}
                    <View style={styles.chartContainer}>
                      <View style={[styles.circleGraph, {borderColor: '#FF9800'}]}>
                        <Text style={styles.circlePercentage}>75%</Text>
                      </View>
                      <Text style={styles.circleLabel}>Mes Actual</Text>
                    </View>

                    {/* Gráfica Circular Anual (CSS) */}
                    <View style={styles.chartContainer}>
                      <View style={[styles.circleGraph, {borderColor: '#4CAF50'}]}>
                        <Text style={styles.circlePercentage}>92%</Text>
                      </View>
                      <Text style={styles.circleLabel}>Anual</Text>
                    </View>
                  </View>
                </View>

              </ScrollView>
            )}

            <View style={[styles.modalActions, { marginTop: 15 }]}>
              <TouchableOpacity style={[styles.cancelBtn, {backgroundColor: '#2196F3'}]} onPress={() => setModalVisible_Detalles(false)}>
                <Text style={styles.cancelBtnText}>Cerrar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.saveBtn, {backgroundColor: '#FF9800', flex: 0.5, marginLeft: 9}]} onPress={abrirEdicion}>
                <Ionicons name="pencil" size={18} color="white" />
                <Text style={[styles.saveBtnText, {marginLeft: 5}]}></Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.saveBtn, {backgroundColor: '#f44336', flex: 0.5, marginLeft: 9}]} onPress={eliminarMiembro}>
                <Ionicons name="trash" size={18} color="white" />
                <Text style={[styles.saveBtnText, {marginLeft: 5}]}></Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL 3: ACTUALIZACION */}
      <Modal visible={modalVisible_2} animationType='fade' transparent={true}>
         <View style={styles.modalCentered}>
          <View style={styles.modalView}>
            <Text style={styles.modalTitle}>Editar Miembro</Text>
            <TextInput placeholder="Nombre" style={styles.input} value={nombre} onChangeText={setNombre} />
            <TextInput placeholder="Apellido" style={styles.input} value={apellido} onChangeText={setApellido} />
            <TextInput placeholder="Teléfono" style={styles.input} value={telefono} onChangeText={setTelefono} keyboardType="phone-pad" />
            <Picker selectedValue={condicion} onValueChange={(itemValue) => setCondicion(itemValue)} style={styles.picker} >
              <Picker.Item label="Activo" value={1} />
              <Picker.Item label="Pasivo" value={2} />
              <Picker.Item label="Crítico" value={3} />
            </Picker>
            <TouchableOpacity style={styles.dateBtn} onPress={() => setShowDatePicker(true)}>
              <Text>Fecha Nac: {fechaNacimiento.toLocaleDateString()}</Text>
            </TouchableOpacity>
            {showDatePicker && (
              <DateTimePicker value={fechaNacimiento} mode="date" display="default" onChange={(e, date) => { setShowDatePicker(false); if (date) setFechaNacimiento(date); }} />
            )}
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => { setModalVisible_2(false); setNombre(''); setApellido(''); setTelefono(''); setFechaNacimiento(new Date()); setCondicion(1); }}>
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <View style={{ width: 15 }} />
              <TouchableOpacity style={styles.saveBtn} onPress={() => actualizarMiembro(selectedMemberId)}>
                <Text style={styles.saveBtnText}>Actualizar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <TouchableOpacity style={styles.fab} onPress={() => setModalVisible(true)}>
        <Ionicons name="add" size={30} color="white" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0f4f7' },
  
  // Filtros
  filterContainer: { backgroundColor: 'white', paddingVertical: 10, paddingHorizontal: 5, elevation: 2 },
  filterChip: { backgroundColor: '#e0e0e0', paddingHorizontal: 18, paddingVertical: 8, borderRadius: 20, marginHorizontal: 5 },
  filterChipActive: { backgroundColor: '#2196F3' },
  filterText: { color: '#555', fontWeight: 'bold' },
  filterTextActive: { color: 'white' },

  // Lista
  card: { backgroundColor: 'white', padding: 16, marginHorizontal: 12, marginTop: 10, borderRadius: 12, elevation: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { fontSize: 17, fontWeight: 'bold', color: '#333' },
  subtitle: { fontSize: 13, color: '#777', marginTop: 3 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, alignSelf: 'flex-start' },
  statusBadgeText: { color: 'white', fontSize: 12, fontWeight: 'bold' },
  empty: { textAlign: 'center', marginTop: 50, color: 'gray', fontSize: 16 },
  fab: { position: 'absolute', right: 20, bottom: 20, backgroundColor: '#2196F3', width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', elevation: 5 },

  // Modales
  modalCentered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)' },
  modalView: { width: '90%', backgroundColor: 'white', borderRadius: 20, padding: 25, alignItems: 'center', elevation: 5 },
  modalTitle: { fontSize: 22, fontWeight: 'bold', marginBottom: 15, color: '#333' },
  input: { width: '100%', borderBottomWidth: 1, borderColor: '#ccc', marginBottom: 15, padding: 8, fontSize: 16 },
  picker: { height: 50, width: '100%', backgroundColor: '#f9f9f9', marginBottom: 15 },
  dateBtn: { padding: 12, backgroundColor: '#f0f0f0', borderRadius: 8, width: '100%', alignItems: 'center', marginBottom: 10 },
  modalActions: { flexDirection: 'row', marginTop: 20, justifyContent: 'space-between', width: '100%' },
  cancelBtn: { backgroundColor: '#f44336', borderRadius: 12, paddingVertical: 12, alignItems: 'center', justifyContent: 'center', flex: 1 },
  cancelBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  saveBtn: { backgroundColor: '#2196F3', borderRadius: 12, paddingVertical: 12, alignItems: 'center', justifyContent: 'center', flex: 1, flexDirection: 'row' },
  saveBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16 },

  // Detalles del Perfil
  profileHeader: { alignItems: 'center', marginBottom: 20 },
  avatarPlaceholder: { width: 70, height: 70, borderRadius: 35, backgroundColor: '#E3F2FD', justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  avatarText: { fontSize: 26, fontWeight: 'bold', color: '#2196F3' },
  profileName: { fontSize: 22, fontWeight: 'bold', color: '#333', textAlign: 'center' },
  
  infoCard: { backgroundColor: '#f9f9f9', borderRadius: 12, padding: 15, marginBottom: 15, width: '100%', borderWidth: 1, borderColor: '#eee' },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#555', borderBottomWidth: 1, borderBottomColor: '#ddd', paddingBottom: 5, marginBottom: 10 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  boldText: { fontWeight: 'bold', color: '#444' },
  infoText: { color: '#666' },

  // Gráficas circulares CSS
  weeklyStatsText: { fontSize: 15, color: '#555', textAlign: 'center', marginBottom: 15 },
  chartsRow: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  chartContainer: { alignItems: 'center' },
  circleGraph: { width: 80, height: 80, borderRadius: 40, borderWidth: 8, justifyContent: 'center', alignItems: 'center', backgroundColor: 'white' },
  circlePercentage: { fontSize: 18, fontWeight: 'bold', color: '#333' },
  circleLabel: { marginTop: 8, fontSize: 13, color: '#666', fontWeight: 'bold' }
});