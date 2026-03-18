import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Modal, TextInput, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import db from '../database/database';

export default function MembersScreen() {
  const [miembros, setMiembros] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalVisible_2, setModalVisible_2 ] = useState(false);
  
  // NUEVO ESTADO: Para controlar el Modal de Detalles y guardar la información del miembro tocado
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

  const cargarMiembros = async () => {
    const todos = await db.getAllAsync(`
      SELECT m.*, cond.nombre as condicion_nombre, cat.nombre as categoria_nombre
      FROM miembros m 
      JOIN condiciones cond ON m.id_condicion = cond.id
      JOIN categorias cat ON m.id_categoria = cat.id
    `);
    setMiembros(todos);
  };

  useEffect(() => { cargarMiembros(); }, []);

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
      cargarMiembros(); 
    } catch (error) {
      console.error(error);
    }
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
      cargarMiembros(); 
    } catch (error) {
      console.error(error);
    }
  }

  // Función para abrir el modal de edición desde el modal de detalles
  const abrirEdicion = () => {
    setSelectedMemberId(miembroSeleccionado.id);
    setNombre(miembroSeleccionado.nombre);
    setApellido(miembroSeleccionado.apellido);
    setTelefono(miembroSeleccionado.telefono || '');
    setFechaNacimiento(new Date(miembroSeleccionado.fecha_nacimiento));
    setCondicion(miembroSeleccionado.id_condicion);
    
    setModalVisible_2(true); // Abrimos edición
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={miembros}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          // Cambiamos View por TouchableOpacity y onTouchStart por onPress
          <TouchableOpacity style={styles.card} 
            onPress={() => {
              setMiembroSeleccionado(item); // Guardamos toda la info del miembro
              setModalVisible_Detalles(true); // Mostramos el modal de detalles
            }}
          >
            <Text style={styles.name}>{item.nombre} {item.apellido} ({item.edad} años) - {item.categoria_nombre}</Text>
            <Text style={styles.status}>{item.condicion_nombre}</Text>
          </TouchableOpacity>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No hay miembros registrados.</Text>}
      />

      {/* MODAL 1: REGISTRO */}
      <Modal visible={modalVisible} animationType='slide' transparent={true}>
        {/* ... (Tu código del modal de registro sigue igual) ... */}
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
            <View style={{ flexDirection: 'row', marginTop: 20 }}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <View style={{ width: 20 }} />
              <TouchableOpacity style={styles.saveBtn} onPress={registrarMiembro}>
                <Text style={styles.saveBtnText}>Guardar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL 2: VER DETALLES */}
      <Modal visible={modalVisible_Detalles} animationType='fade' transparent={true}>
        <View style={styles.modalCentered}>
          <View style={styles.modalView}>
            <Text style={styles.modalTitle}>Detalles del Miembro</Text>
            
            {miembroSeleccionado && (
              <View style={styles.detailsContainer}>
                <Text style={styles.detailText}><Text style={styles.boldText}>Nombre:</Text> {miembroSeleccionado.nombre}</Text>
                <Text style={styles.detailText}><Text style={styles.boldText}>Apellido:</Text> {miembroSeleccionado.apellido}</Text>
                <Text style={styles.detailText}><Text style={styles.boldText}>Edad:</Text> {miembroSeleccionado.edad} años</Text>
                <Text style={styles.detailText}><Text style={styles.boldText}>Fecha Nac.:</Text> {miembroSeleccionado.fecha_nacimiento}</Text>
                <Text style={styles.detailText}><Text style={styles.boldText}>Categoría:</Text> {miembroSeleccionado.categoria_nombre}</Text>
                <Text style={styles.detailText}><Text style={styles.boldText}>Teléfono:</Text> {miembroSeleccionado.telefono || 'No registrado'}</Text>
                <Text style={styles.detailText}><Text style={styles.boldText}>Estado:</Text> {miembroSeleccionado.condicion_nombre}</Text>
                <Text style={styles.detailText}><Text style={styles.boldText}>Registrado el:</Text> {miembroSeleccionado.fecha_ingreso}</Text>
              </View>
            )}

            <View style={{ flexDirection: 'row', marginTop: 20, justifyContent: 'space-between', width: '100%' }}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible_Detalles(false)}>
                <Text style={styles.cancelBtnText}>Cerrar</Text>
              </TouchableOpacity>
              <View style={{ width: 20 }} />
              <TouchableOpacity style={styles.saveBtn} onPress={abrirEdicion}>
                <Ionicons name="pencil" size={18} color="white" />
                <Text style={[styles.saveBtnText, {marginLeft: 5}]}>Editar</Text>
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
              <Picker.Item label="Activo" value="1" />
              <Picker.Item label="Pasivo" value="2" />
              <Picker.Item label="Crítico" value="3" />
            </Picker>
            <TouchableOpacity style={styles.dateBtn} onPress={() => setShowDatePicker(true)}>
              <Text>Fecha Nac: {fechaNacimiento.toLocaleDateString()}</Text>
            </TouchableOpacity>
            {showDatePicker && (
              <DateTimePicker value={fechaNacimiento} mode="date" display="default" onChange={(e, date) => { setShowDatePicker(false); if (date) setFechaNacimiento(date); }} />
            )}
            <View style={{ flexDirection: 'row', marginTop: 20 }}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => { setModalVisible_2(false); setNombre(''); setApellido(''); setTelefono(''); setFechaNacimiento(new Date()); setCondicion(1); }}>
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <View style={{ width: 20 }} />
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
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  card: { backgroundColor: 'white', padding: 15, margin: 10, borderRadius: 10, elevation: 3 },
  name: { fontSize: 16, fontWeight: 'bold' },
  status: { color: '#2196F3', fontWeight: 'bold', marginTop: 5 },
  fab: { position: 'absolute', right: 20, bottom: 20, backgroundColor: '#2196F3', width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center' },
  modalCentered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.5)' },
  modalView: { width: '90%', backgroundColor: 'white', borderRadius: 20, padding: 25, alignItems: 'center', elevation: 5 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 15 },
  input: { width: '100%', borderBottomWidth: 1, borderColor: '#ccc', marginBottom: 15, padding: 8 },
  picker: { height: 50, width: '100%', backgroundColor: '#eee', padding: 10, marginBottom: 15 },
  dateBtn: { padding: 10, backgroundColor: '#eee', borderRadius: 5, width: '100%', alignItems: 'center' },
  empty: { textAlign: 'center', marginTop: 50, color: 'gray' },
  cancelBtn: { backgroundColor: 'red', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center', flex: 1 },
  cancelBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  saveBtn: { backgroundColor: '#2196F3', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center', flex: 1, flexDirection: 'row' },
  saveBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  detailsContainer: { width: '100%', marginBottom: 15, padding: 8 },
  detailText: { fontSize: 14, color: '#525252', marginBottom: 12, borderBottomWidth: 1, borderBottomColor: '#f0f0f0', paddingBottom: 8 },
  boldText: { fontWeight: 'bold', color: '#333' }
});