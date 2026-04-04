import React, { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Modal, TextInput, Alert, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import db from '../database/database';

export default function MembersScreen({ navigation }) {
  const [miembros, setMiembros] = useState([]);
  const [categorias, setCategorias] = useState([{ id: 'todas', nombre: 'Todas' }]);
  const [filtroCategoria, setFiltroCategoria] = useState('todas');
  // Estado para el buscador
  const [busquedaMiembro, setBusquedaMiembro] = useState('');
  
  const [modalVisible, setModalVisible] = useState(false);
  // Estados para el formulario
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [telefono, setTelefono] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  const cargarDatos = async () => {
    try {
      const todosMiembros = await db.getAllAsync(`
        SELECT m.*, cond.nombre as condicion_nombre, cat.nombre as categoria_nombre
        FROM miembros m 
        JOIN condiciones cond ON m.id_condicion = cond.id
        JOIN categorias cat ON m.id_categoria = cat.id
        ORDER BY m.nombre ASC
      `);
      setMiembros(todosMiembros);

      const todasCategorias = await db.getAllAsync(`SELECT * FROM categorias`);
      setCategorias([{ id: 'todas', nombre: 'Todas' }, ...todasCategorias]);
    } catch (error) {
      console.error("Error cargando miembros:", error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      cargarDatos();
    }, [])
  );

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
    } catch (error) { 
      console.error(error); 
    }
  };

  const getStatusColor = (condicionNombre) => {
    if (condicionNombre === 'Activo') return '#4CAF50';
    if (condicionNombre === 'Pasivo') return '#FF9800';
    if (condicionNombre === 'Crítico') return '#F44336';
    return '#757575';
  };

  // Filtrado por categoría y búsqueda
  const miembrosFiltrados = miembros.filter(m => {
    const coincideCategoria = filtroCategoria === 'todas' ? true : m.id_categoria === filtroCategoria;
    const nombreCompleto = `${m.nombre} ${m.apellido}`.toLowerCase();
    const coincideBusqueda = nombreCompleto.includes(busquedaMiembro.toLowerCase());
    return coincideCategoria && coincideBusqueda;
  });

  return (
    <View style={styles.container}>
      
      {/* FILTROS DE CATEGORÍAS */}
      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {categorias.map(cat => {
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

      {/* LISTA DE MIEMBROS */}
      <FlatList
        data={miembrosFiltrados}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <TouchableOpacity 
            style={styles.card} 
            onPress={() => navigation.navigate('MemberProfile', { miembro: item })}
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
        ListEmptyComponent={<Text style={styles.empty}>No hay miembros registrados.</Text>}
        contentContainerStyle={{ paddingBottom: 80 }}
      />

      {/* MODAL DE REGISTRO */}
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

      {/* BOTÓN FLOTANTE PARA AGREGAR */}
      <TouchableOpacity style={styles.fab} onPress={() => setModalVisible(true)}>
        <Ionicons name="add" size={30} color="white" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', marginHorizontal: 15, marginVertical: 10, paddingHorizontal: 15, borderRadius: 20, height: 45 },
  searchInput: { flex: 1, fontSize: 16, color: '#333' },
  container: { flex: 1, backgroundColor: '#f0f4f7' },
  filterContainer: { backgroundColor: 'white', paddingVertical: 10, paddingHorizontal: 5, elevation: 2 },
  filterChip: { backgroundColor: '#e0e0e0', paddingHorizontal: 18, paddingVertical: 8, borderRadius: 20, marginHorizontal: 5 },
  filterChipActive: { backgroundColor: '#2196F3' },
  filterText: { color: '#555', fontWeight: 'bold' },
  filterTextActive: { color: 'white' },

  card: { backgroundColor: 'white', padding: 16, marginHorizontal: 12, marginTop: 10, borderRadius: 12, elevation: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { fontSize: 17, fontWeight: 'bold', color: '#333' },
  subtitle: { fontSize: 13, color: '#777', marginTop: 3 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, alignSelf: 'flex-start' },
  statusBadgeText: { color: 'white', fontSize: 12, fontWeight: 'bold' },
  empty: { textAlign: 'center', marginTop: 50, color: 'gray', fontSize: 16 },
  
  fab: { position: 'absolute', right: 20, bottom: 20, backgroundColor: '#2196F3', width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', elevation: 5 },

  modalCentered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)' },
  modalView: { width: '90%', backgroundColor: 'white', borderRadius: 20, padding: 25, alignItems: 'center', elevation: 5 },
  modalTitle: { fontSize: 22, fontWeight: 'bold', marginBottom: 15, color: '#333' },
  input: { width: '100%', borderBottomWidth: 1, borderColor: '#ccc', marginBottom: 15, padding: 8, fontSize: 16 },
  dateBtn: { padding: 12, backgroundColor: '#f0f0f0', borderRadius: 8, width: '100%', alignItems: 'center', marginBottom: 10 },
  modalActions: { flexDirection: 'row', marginTop: 20, justifyContent: 'space-between', width: '100%' },
  cancelBtn: { backgroundColor: '#f44336', borderRadius: 12, paddingVertical: 12, alignItems: 'center', justifyContent: 'center', flex: 1 },
  cancelBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  saveBtn: { backgroundColor: '#2196F3', borderRadius: 12, paddingVertical: 12, alignItems: 'center', justifyContent: 'center', flex: 1 },
  saveBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
});