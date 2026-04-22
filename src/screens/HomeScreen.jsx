import React, { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Modal, Alert, TextInput, FlatList } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import db from '../database/database';
import { reporteMiembrosRiesgo, reporteInasistenciasSeguidas, reporteAsistenciaActividad, reporteResumenMensual, reporteDirectorioGeneral, reporteMetricasMinisteriales } from '../util/reportGenerator';

export default function DashboardScreen({ navigation }) {
  const [estadisticas, setEstadisticas] = useState({ total: 0, activos: 0, pasivos: 0, criticos: 0 });
  const [modalReportes, setModalReportes] = useState(false);
  
  const [modalActividadesVisible, setModalActividadesVisible] = useState(false);
  const [actividades, setActividades] = useState([]);
  const [busquedaActividad, setBusquedaActividad] = useState('');
  const [actividadesFiltradas, setActividadesFiltradas] = useState([]);

  // 1. Cargar las actividades desde SQLite al abrir el modal
  const abrirModalActividades = async () => {
    try {
      const data = await db.getAllAsync(`
        SELECT a.id, a.descripcion, a.fecha, c.nombre as categoria
        FROM actividades a
        JOIN categorias c ON a.id_categoria = c.id
        ORDER BY fecha DESC
      `);
      setActividades(data);
      setActividadesFiltradas(data); // Inicialmente muestra todas
      setModalActividadesVisible(true);
    } catch (error) {
      console.error("Error al cargar actividades:", error);
      alert("Hubo un error al cargar la lista de actividades.");
    }
  };

  // 2. Filtrador dinámico (por nombre, ministerio o fecha)
  const manejarBusquedaActividad = (texto) => {
    setBusquedaActividad(texto);
    if (texto === '') {
      setActividadesFiltradas(actividades);
    } else {
      const textoMinuscula = texto.toLowerCase();
      const filtrado = actividades.filter(act => 
        act.descripcion.toLowerCase().includes(textoMinuscula) || 
        act.categoria.toLowerCase().includes(textoMinuscula) ||
        act.fecha.includes(textoMinuscula) 
      );
      setActividadesFiltradas(filtrado);
    }
  };

  // 3. Ejecutar el reporte
  const generarReporteActividadSeleccionada = async (idActividad) => {
    setModalActividadesVisible(false);
    await reporteAsistenciaActividad(estadisticas, idActividad);
  };

  const manejarGeneracionReporte = async (funcionReporte) => {
    setModalReportes(false); // Cierra el modal de inmediato
    await funcionReporte(estadisticas); // Pasa las estadísticas actuales al PDF
  };

  const cargarEstadisticas = async () => {
    try {
      const totalRes = await db.getFirstAsync('SELECT COUNT(*) as count FROM miembros');
      const activosRes = await db.getFirstAsync('SELECT COUNT(*) as count FROM miembros WHERE id_condicion = 1');
      const pasivosRes = await db.getFirstAsync('SELECT COUNT(*) as count FROM miembros WHERE id_condicion = 2');
      const criticosRes = await db.getFirstAsync('SELECT COUNT(*) as count FROM miembros WHERE id_condicion = 3');
      
      setEstadisticas({
        total: totalRes.count,
        activos: activosRes.count,
        pasivos: pasivosRes.count,
        criticos: criticosRes.count
      });
    } catch (error) {
      console.error("Error cargando estadísticas:", error);
    }
  };
  useFocusEffect(
    useCallback(() => {
      // 1. Código que se ejecuta cuando la pantalla ENTRA en foco

      const fetchData = async () => {
        cargarEstadisticas();
      };
      fetchData();

      return () => {
        // 2. Código que se ejecuta cuando la pantalla PIERDE el foco
      };
    }, []))

return (
    <>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      
      {/* Encabezado */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>¡Bienvenida Teresa!</Text>
          <Text style={styles.subtitle}>Resumen de tu congregación</Text>
        </View>
        <TouchableOpacity style={styles.profileIcon}>
          <Ionicons name="person-circle" size={45} color="#2196F3" />
        </TouchableOpacity>
      </View>

      {/* Tarjeta Principal - Total de Miembros */}
      <View style={[styles.mainCard, { backgroundColor: '#2196F3' }]}>
        <Ionicons name="people" size={40} color="white" />
        <View style={styles.mainCardText}>
          <Text style={styles.mainCardTitle}>Total de Miembros</Text>
          <Text style={styles.mainCardNumber}>{estadisticas.total}</Text>
        </View>
      </View>

      {/* Fila de Estadísticas por Condición */}
      <View style={styles.statsRow}>
        <View style={[styles.statBox, { borderTopColor: '#4CAF50' }]}>
          <Text style={styles.statLabel}>Activos</Text>
          <Text style={[styles.statValue, { color: '#4CAF50' }]}>{estadisticas.activos}</Text>
        </View>
        <View style={[styles.statBox, { borderTopColor: '#FF9800' }]}>
          <Text style={styles.statLabel}>Pasivos</Text>
          <Text style={[styles.statValue, { color: '#FF9800' }]}>{estadisticas.pasivos}</Text>
        </View>
        <View style={[styles.statBox, { borderTopColor: '#F44336' }]}>
          <Text style={styles.statLabel}>Críticos</Text>
          <Text style={[styles.statValue, { color: '#F44336' }]}>{estadisticas.criticos}</Text>
        </View>
      </View>

      {/* Sección de Acciones Rápidas */}
      <Text style={styles.sectionTitle}>Acciones Rápidas</Text>
      
      <View style={styles.actionsGrid}>
        {/* Botón Tomar Asistencia */}
        <TouchableOpacity 
          style={styles.actionButton}
          onPress={() => navigation.navigate('Actividades')}
        >
          <View style={[styles.iconContainer, { backgroundColor: '#E3F2FD' }]}>
            <Ionicons name="checkmark-done-circle" size={30} color="#2196F3" />
          </View>
          <Text style={styles.actionText}>Pasar Lista</Text>
        </TouchableOpacity>

        {/* Botón Miembros */}
        <TouchableOpacity 
          style={styles.actionButton}
          onPress={() => navigation.navigate('Miembros')}
        >
          <View style={[styles.iconContainer, { backgroundColor: '#E8F5E9' }]}>
            <Ionicons name="list" size={30} color="#4CAF50" />
          </View>
          <Text style={styles.actionText}>Ver Miembros</Text>
        </TouchableOpacity>

        {/* Botón Reportes PDF */}
        <TouchableOpacity 
          style={styles.actionButton}
          onPress={() => setModalReportes(true)} 
        >
          <View style={[styles.iconContainer, { backgroundColor: '#FFF3E0' }]}>
            <Ionicons name="document-text" size={30} color="#FF9800" />
          </View>
          <Text style={styles.actionText}>Reportes PDF</Text>
        </TouchableOpacity>

        {/* Botón Configuración */}
        <TouchableOpacity 
          style={styles.actionButton}
          onPress={() => console.log("Navegar a Configuración")}
        >
          <View style={[styles.iconContainer, { backgroundColor: '#F3E5F5' }]}>
            <Ionicons name="settings" size={30} color="#9C27B0" />
          </View>
          <Text style={styles.actionText}>Ajustes</Text>
        </TouchableOpacity>
      </View>

    </ScrollView>

      {/* --- MODAL DE REPORTES --- */}
      <Modal visible={modalReportes} animationType="slide" transparent={true}>
        <View style={styles.modalCentered}>
          <View style={styles.modalView}>
            
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Generador de Reportes</Text>
              <TouchableOpacity onPress={() => setModalReportes(false)}>
                <Ionicons name="close-circle" size={28} color="#888" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ width: '100%', maxHeight: 500 }} showsVerticalScrollIndicator={false}>
              
              {/* CATEGORÍA 1: SEGUIMIENTO Y CUIDADO */}
              <Text style={styles.categoryTitle}>1. Seguimiento y Cuidado</Text>
              <View style={styles.cardGroup}>
                <TouchableOpacity 
                  style={styles.reportItem} 
                  onPress={() => manejarGeneracionReporte(reporteMiembrosRiesgo)}
                >
                  <Ionicons name="warning" size={24} color="#F44336" style={styles.reportIcon} />
                  <View style={styles.reportTextContainer}>
                    <Text style={styles.reportTitle}>Miembros en Riesgo</Text>
                    <Text style={styles.reportDescription}>Condición Pasiva y Crítica.</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={styles.reportItem}  
                  onPress={() => manejarGeneracionReporte(reporteInasistenciasSeguidas)}
                >
                  <Ionicons name="alert-circle" size={24} color="#FF9800" style={styles.reportIcon} />
                  <View style={styles.reportTextContainer}>
                    <Text style={styles.reportTitle}>Ausencias Consecutivas</Text>
                    <Text style={styles.reportDescription}>Miembros con 5 o más inasistencias.</Text>
                  </View>
                </TouchableOpacity>
              </View>

              {/* CATEGORÍA 2: ACTIVIDADES */}
              <Text style={styles.categoryTitle}>2. Actividades</Text>
              <View style={styles.cardGroup}>
                <TouchableOpacity style={styles.reportItem} onPress={abrirModalActividades}>
                  <Ionicons name="calendar" size={24} color="#2196F3" style={styles.reportIcon} />
                  <View style={styles.reportTextContainer}>
                    <Text style={styles.reportTitle}>Asistencia por Evento</Text>
                    <Text style={styles.reportDescription}>Pase de lista de una actividad.</Text>
                  </View>
                </TouchableOpacity>

                {/* --- MODAL INTERACTIVO DE ACTIVIDADES --- */}
                <Modal
                  animationType="slide"
                  transparent={true}
                  visible={modalActividadesVisible}
                  onRequestClose={() => setModalActividadesVisible(false)}
                >
                  <View style={styles.modalOverlay}>
                    <View style={styles.modalContainer}>
                      
                      {/* Cabecera del Modal */}
                      <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>Seleccionar Actividad</Text>
                        <TouchableOpacity onPress={() => setModalActividadesVisible(false)}>
                          <Text style={styles.closeButton}>✕</Text>
                        </TouchableOpacity>
                      </View>

                      {/* Barra de Búsqueda */}
                      <TextInput
                        style={styles.searchInput}
                        placeholder="Buscar por nombre, ministerio o fecha"
                        value={busquedaActividad}
                        onChangeText={manejarBusquedaActividad}
                      />

                      {/* Lista de Actividades */}
                      <FlatList
                        data={actividadesFiltradas}
                        keyExtractor={(item) => item.id.toString()}
                        showsVerticalScrollIndicator={false}
                        ListEmptyComponent={
                          <Text style={styles.emptyText}>No se encontraron actividades.</Text>
                        }
                        renderItem={({ item }) => (
                          <View style={styles.actividadCard}>
                            <View style={styles.actividadInfo}>
                              <Text style={styles.actividadNombre}>{item.descripcion}</Text>
                              <Text style={styles.actividadFecha}>
                                <Text style={styles.actividadCategoria}>{item.categoria} </Text> 
                                {new Date(item.fecha).toLocaleDateString('es-ES')}
                              </Text>
                            </View>
                            <TouchableOpacity 
                              style={styles.btnSeleccionar}
                              onPress={() => generarReporteActividadSeleccionada(item.id)}
                            >
                              <Text>
                                <Ionicons name="download" size={25} color="#2563eb" />
                              </Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      />
                    </View>
                  </View>
                </Modal>

                {/* Resumen Mensual */}
                <TouchableOpacity style={styles.reportItem} onPress={() => reporteResumenMensual(estadisticas)}>
                  <Ionicons name="stats-chart" size={24} color="#2196F3" style={styles.reportIcon} />
                  <View style={styles.reportTextContainer}>
                    <Text style={styles.reportTitle}>Resumen Mensual</Text>
                    <Text style={styles.reportDescription}>Métricas por semana y ministerio.</Text>
                  </View>
                </TouchableOpacity>
              </View>

              {/* CATEGORÍA 3: ESTADÍSTICAS */}
              <Text style={styles.categoryTitle}>3. Estadísticas Generales</Text>
              <View style={styles.cardGroup}>
                <TouchableOpacity 
                  style={styles.reportItem} 
                  onPress={() => manejarGeneracionReporte(reporteDirectorioGeneral)}
                >
                  <Ionicons name="people" size={24} color="#4CAF50" style={styles.reportIcon} />
                  <View style={styles.reportTextContainer}>
                    <Text style={styles.reportTitle}>Directorio General</Text>
                    <Text style={styles.reportDescription}>Base de datos completa.</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity style={styles.reportItem} onPress={() => reporteMetricasMinisteriales()}>
                  <Ionicons name="trending-up" size={24} color="#9C27B0" style={styles.reportIcon} />
                  <View style={styles.reportTextContainer}>
                    <Text style={styles.reportTitle}>Métricas Ministerial</Text>
                    <Text style={styles.reportDescription}>Promedios del último trimestre.</Text>
                  </View>
                </TouchableOpacity>
              </View>

            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0f4f7', paddingHorizontal: 20 },
  
  // Encabezado
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 40, marginBottom: 25 },
  greeting: { fontSize: 24, fontWeight: 'bold', color: '#333' },
  subtitle: { fontSize: 14, color: '#777', marginTop: 4 },
  profileIcon: { padding: 5 },

  // Tarjeta Principal
  mainCard: { flexDirection: 'row', alignItems: 'center', padding: 20, borderRadius: 16, elevation: 4, marginBottom: 20 },
  mainCardText: { marginLeft: 15 },
  mainCardTitle: { color: 'rgba(255,255,255,0.8)', fontSize: 14, fontWeight: '600' },
  mainCardNumber: { color: 'white', fontSize: 32, fontWeight: 'bold' },

  // Fila de Estadísticas
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 30 },
  statBox: { flex: 1, backgroundColor: 'white', paddingVertical: 15, borderRadius: 12, alignItems: 'center', marginHorizontal: 4, elevation: 2, borderTopWidth: 4 },
  statLabel: { fontSize: 13, color: '#666', fontWeight: 'bold', marginBottom: 5 },
  statValue: { fontSize: 22, fontWeight: 'bold' },

  // Acciones Rápidas
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: '#333', marginBottom: 15 },
  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  actionButton: { width: '47%', backgroundColor: 'white', padding: 15, borderRadius: 16, alignItems: 'center', marginBottom: 15, elevation: 2 },
  iconContainer: { width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  actionText: { fontSize: 14, fontWeight: '600', color: '#444' },

  modalCentered: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  modalView: { width: '100%', backgroundColor: '#f5f5f5', borderTopLeftRadius: 25, borderTopRightRadius: 25, padding: 20, elevation: 5, paddingBottom: 40 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, paddingHorizontal: 5 },
  modalTitle: { fontSize: 22, fontWeight: 'bold', color: '#333' },
  
  categoryTitle: { fontSize: 15, fontWeight: 'bold', color: '#1565C0', marginTop: 10, marginBottom: 10, textTransform: 'uppercase', paddingHorizontal: 5 },
  cardGroup: { backgroundColor: 'white', borderRadius: 15, padding: 10, marginBottom: 20, elevation: 1 },
  
  reportItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  reportIcon: { width: 40, textAlign: 'center' },
  reportTextContainer: { flex: 1, paddingRight: 10 },
  reportTitle: { fontSize: 16, fontWeight: 'bold', color: '#333' },
  reportDescription: { fontSize: 13, color: '#777', marginTop: 2 },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    width: '90%',
    maxHeight: '80%',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  closeButton: {
    fontSize: 24,
    color: '#6b7280',
    fontWeight: 'bold',
  },
  searchInput: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    marginBottom: 15,
    fontSize: 15,
    color: '#374151',
  },
  actividadCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  actividadInfo: {
    flex: 1,
  },
  actividadNombre: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  actividadFecha: {
    fontSize: 13,
    color: '#6b7280',
  },
  actividadCategoria: {
    fontSize: 12,
    color: '#2563eb',
    fontWeight: 'bold',
  },
  btnSeleccionar: {
    padding: 8,
    borderRadius: 5,
    marginLeft: 10,
  },
  emptyText: {
    textAlign: 'center',
    color: '#9ca3af',
    marginTop: 20,
    fontStyle: 'italic',
  },
});