import React, { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import db from '../database/database';

export default function DashboardScreen({ navigation }) {
  const [estadisticas, setEstadisticas] = useState({
    total: 0,
    activos: 0,
    pasivos: 0,
    criticos: 0
  });

  const cargarEstadisticas = async () => {
    try {
      // Aquí haremos las consultas reales a SQLite para contar los miembros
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
          onPress={() => console.log("Navegar a Reportes")} // navigation.navigate('Reportes')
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
  actionText: { fontSize: 14, fontWeight: '600', color: '#444' }
});