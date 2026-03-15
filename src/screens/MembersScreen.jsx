import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Modal, TextInput, Button, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import db from '../database/database';

export default function MembersScreen() {
  const [miembros, setMiembros] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalVisible_2, setModalVisible_2 ] = useState(false);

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

  // Cargar miembros al montar el componente
  useEffect(() => { cargarMiembros(); }, []);

  const registrarMiembro = async () => {
    if (!nombre || !apellido) {
      Alert.alert("Error", "Nombre y Apellido son obligatorios");
      return;
    }

    // 1. Calcular Edad
    const hoy = new Date();
    let edad = hoy.getFullYear() - fechaNacimiento.getFullYear();
    
    // 2. Calcular Categoría (ID) según tu tabla 'categorias'
    // 1:Niños (0-12), 2:Adolescentes (13-17), 3:Jóvenes (18-35), 4:Adultos (36+)
    let id_categoria = 4; 
    if (edad <= 35) id_categoria = 3;
    else if (edad <= 17) id_categoria = 2;
    else if (edad <= 12) id_categoria = 1;

    try {
      await db.runAsync(`
        INSERT INTO miembros (nombre, apellido, fecha_nacimiento, edad, id_categoria, telefono, id_condicion, fecha_ingreso)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [nombre, apellido, fechaNacimiento.toISOString().split('T')[0], edad, id_categoria, telefono, 1, hoy.toISOString().split('T')[0]]
      );
      
      Alert.alert("Éxito", "Miembro registrado correctamente");
      setModalVisible(false);
      // Limpiar campos
      setNombre(''); setApellido(''); setTelefono('');
      cargarMiembros(); // Recargar lista
      console.log('Miembro registrado: ', { nombre, apellido, fechaNacimiento, edad, id_categoria, telefono });
    } catch (error) {
      console.error(error);
    }
  };

  const actualizarMiembro = async (id) => {
    if (!nombre || !apellido) {
      Alert.alert("Error", "Nombre y Apellido son obligatorios");
      return;
    }

    // 1. Calcular Edad
    const hoy = new Date();
    let edad = hoy.getFullYear() - fechaNacimiento.getFullYear();
    
    // Obtenemos la diferencia de meses
    const diferenciaMeses = hoy.getMonth() - fechaNacimiento.getMonth();

    if (diferenciaMeses < 0 || (diferenciaMeses === 0 && hoy.getDate() < fechaNacimiento.getDate())) {
        edad--;
    }
    
    // 2. Calcular Categoría (ID) según tu tabla 'categorias'
    // 1:Niños (0-12), 2:Adolescentes (13-17), 3:Jóvenes (18-35), 4:Adultos (36+)
    let id_categoria = 4; 
    if (edad <= 35) id_categoria = 3;
    else if (edad <= 17) id_categoria = 2;
    else if (edad <= 12) id_categoria = 1;

    try {
      await db.runAsync(`
        UPDATE miembros 
        SET nombre = ?, apellido = ?, fecha_nacimiento = ?, edad = ?, id_categoria = ?, telefono = ?, id_condicion = ?
        WHERE id = ?`,
        [nombre, apellido, fechaNacimiento.toISOString().split('T')[0], edad, id_categoria, telefono, condicion, id]
      );

      Alert.alert("Exito", "Miembro actualizado correctamente.");
      setModalVisible_2(false);
      // Limpiar campos
      setNombre(''); setApellido(''); setTelefono(''); setCondicion('1')
      cargarMiembros(); // Recargar lista
      console.log('Miembro actualizado: ', { nombre, apellido, fechaNacimiento, edad, id_categoria, telefono });
    } catch (error) {
      console.error(error);
    }
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={miembros}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <View style={styles.card} 
            onTouchStart={() => {
              setSelectedMemberId(item.id);
              setNombre(item.nombre);
              setApellido(item.apellido);
              setTelefono(item.telefono);
              setFechaNacimiento(new Date(item.fecha_nacimiento));
              setCondicion(item.id_condicion);
              setModalVisible_2(true);
            }}
          >
            <Text style={styles.name}>{item.nombre} {item.apellido} ({item.edad} años) - {item.categoria_nombre}</Text>
            <Text style={styles.status}>{item.condicion_nombre}</Text>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No hay miembros registrados.</Text>}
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
              <DateTimePicker
                value={fechaNacimiento}
                mode="date"
                display="default"
                onChange={(event, date) => {
                  setShowDatePicker(false);
                  if (date) setFechaNacimiento(date);
                }}
              />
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

      {/* MODAL 2 DE ACTUALIZACION */}
      <Modal visible={modalVisible_2} animationType='slide' transparent={true}>
        <View style={styles.modalCentered}>
          <View style={styles.modalView}>
            <Text style={styles.modalTitle}>Editar Miembro</Text>
            <TextInput placeholder="Nombre" style={styles.input} value={nombre} onChangeText={setNombre} />
            <TextInput placeholder="Apellido" style={styles.input} value={apellido} onChangeText={setApellido} />
            <TextInput placeholder="Teléfono" style={styles.input} value={telefono} onChangeText={setTelefono} keyboardType="phone-pad" />

            <TouchableOpacity style={styles.dateBtn} onPress={() => setShowDatePicker(true)}>
              <Text>Fecha Nac: {fechaNacimiento.toLocaleDateString()}</Text>
            </TouchableOpacity>

            {showDatePicker && (
              <DateTimePicker
                value={fechaNacimiento}
                mode="date"
                display="default"
                onChange={(event, date) => {
                  setShowDatePicker(false);
                  if (date) setFechaNacimiento(date);
                }}
              />
            )}

            <View style={{ flexDirection: 'row', marginTop: 20 }}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible_2(false)}>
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
  container: { 
    flex: 1, 
    backgroundColor: '#f5f5f5' 
  },

  card: { 
    backgroundColor: 'white', 
    padding: 15, 
    margin: 10, 
    borderRadius: 10, 
    elevation: 3 
  },

  name: { 
    fontSize: 16, 
    fontWeight: 'bold' 
  },
  status: { 
    color: '#2196F3', 
    fontWeight: 'bold' 
  },

  fab: { 
    position: 'absolute', 
    right: 20, bottom: 20, 
    backgroundColor: '#2196F3', 
    width: 60, 
    height: 60, 
    borderRadius: 30, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },

  modalCentered: { 
    flex: 1, 
    justifyContent: 'center', 
    alignItems: 'center', 
    backgroundColor: 'rgba(0,0,0,0.5)' 
  },

  modalView: { 
    width: '85%', 
    backgroundColor: 'white', 
    borderRadius: 20, 
    padding: 25, 
    alignItems: 'center', 
    elevation: 5 
  },

  modalTitle: { 
    fontSize: 20, 
    fontWeight: 'bold', 
    marginBottom: 15 
  },

  input: { 
    width: '100%', 
    borderBottomWidth: 1, 
    borderColor: '#ccc', 
    marginBottom: 15, 
    padding: 8 
  },

  dateBtn: { 
    padding: 10, 
    backgroundColor: '#eee', 
    borderRadius: 5, 
    width: '100%', 
    alignItems: 'center' 
  },

  empty: { 
    textAlign: 'center', 
    marginTop: 50, 
    color: 'gray' 
  },
  
  cancelBtn: {
    backgroundColor: 'red',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  saveBtn: {
    backgroundColor: '#2196F3',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
    },
});