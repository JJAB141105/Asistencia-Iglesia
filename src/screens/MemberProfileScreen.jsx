import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ScrollView, Modal, TextInput, Alert, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import db from '../database/database';

const NOMBRES_MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

export default function MemberProfileScreen({ route, navigation }) {
  const [miembro, setMiembro] = useState(route.params.miembro); 

  const [tabActual, setTabActual] = useState('resumen'); // resumen | meses | semanas | bitacora
  
  // Estados para estadísticas
  const [statsMesActual, setStatsMesActual] = useState(null);
  const [statsGlobales, setStatsGlobales] = useState(null);
  const [historialMensual, setHistorialMensual] = useState([]);
  const [historialSemanal, setHistorialSemanal] = useState([]);
  const [bitacora, setBitacora] = useState([]);
  
  // Estado para el Calendario del mes actual
  const [datosCalendario, setDatosCalendario] = useState({});

  // Filtros de bitácora
  const [filtroMes, setFiltroMes] = useState(new Date().getMonth() + 1 + '');
  const [filtroAnio, setFiltroAnio] = useState(new Date().getFullYear() + '');

  // Estados Modal Edición
  const [modalVisibleEdicion, setModalVisibleEdicion] = useState(false);
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [telefono, setTelefono] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState(new Date());
  const [condicion, setCondicion] = useState(1);
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Estados para el Modal del Calendario
  const [modalActividadVisible, setModalActividadVisible] = useState(false);
  const [diaSeleccionado, setDiaSeleccionado] = useState(null);

  useEffect(() => {
    cargarDatosPerfil();
  }, [filtroMes, filtroAnio, miembro.id]);

  const cargarDatosPerfil = async () => {
    try {
      const idM = miembro.id;
      const fIngreso = miembro.fecha_ingreso;
      const hoyDateStr = new Date().toISOString().split('T')[0];
      const mesActualStr = (new Date().getMonth() + 1).toString().padStart(2, '0');
      const anioActualStr = new Date().getFullYear().toString();

      // 1. STATS DEL MES ACTUAL
      const mesActual = await db.getFirstAsync(`
        SELECT 
          COUNT(act.id) as total_actividades,
          SUM(CASE WHEN a.asistio = 1 THEN 1 ELSE 0 END) as asistencias
        FROM actividades act
        LEFT JOIN asistencias a ON act.id = a.id_actividad AND a.id_miembro = ?
        WHERE strftime('%Y', act.fecha) = ? 
          AND strftime('%m', act.fecha) = ?
          AND date(act.fecha) >= date(?)
          AND date(act.fecha) <= date(?)
      `, [idM, anioActualStr, mesActualStr, fIngreso, hoyDateStr]);

      const totalMes = mesActual?.total_actividades || 0;
      const asistioMes = mesActual?.asistencias || 0;

      setStatsMesActual({
        total_actividades: totalMes,
        asistencias: asistioMes,
        inasistencias: totalMes - asistioMes,
        porcentaje: totalMes > 0 ? Math.round((asistioMes / totalMes) * 100) : 0
      });

      // 2. STATS GLOBALES
      const global = await db.getFirstAsync(`
        SELECT 
          COUNT(act.id) as total_actividades,
          SUM(CASE WHEN a.asistio = 1 THEN 1 ELSE 0 END) as asistencias
        FROM actividades act
        LEFT JOIN asistencias a ON act.id = a.id_actividad AND a.id_miembro = ?
        WHERE date(act.fecha) >= date(?)
          AND date(act.fecha) <= date(?)
      `, [idM, fIngreso, hoyDateStr]);

      const total = global?.total_actividades || 0;
      const asistio = global?.asistencias || 0;

      setStatsGlobales({
        total_actividades: total,
        asistencias: asistio,
        inasistencias: total - asistio,
        porcentaje: total > 0 ? Math.round((asistio / total) * 100) : 0
      });

      // 3. HISTORIAL MENSUAL
      const meses = await db.getAllAsync(`
        SELECT 
          strftime('%Y-%m', act.fecha) as mes_anio,
          COUNT(act.id) as total_acts,
          COALESCE(SUM(CASE WHEN a.asistio = 1 THEN 1 ELSE 0 END), 0) as asistencias
        FROM actividades act
        LEFT JOIN asistencias a ON act.id = a.id_actividad AND a.id_miembro = ?
        WHERE date(act.fecha) >= date(?)
          AND date(act.fecha) <= date(?)
        GROUP BY mes_anio
        ORDER BY act.fecha DESC
      `, [idM, fIngreso, hoyDateStr]);
      
      setHistorialMensual(meses || []);

      // 4. HISTORIAL SEMANAL DEL MES ACTUAL
      const semanas = await db.getAllAsync(`
        SELECT 
          strftime('%W', act.fecha) as semana_anio,
          MIN(date(act.fecha)) as inicio_semana,
          COUNT(act.id) as total_acts,
          COALESCE(SUM(CASE WHEN a.asistio = 1 THEN 1 ELSE 0 END), 0) as asistencias
        FROM actividades act
        LEFT JOIN asistencias a ON act.id = a.id_actividad AND a.id_miembro = ?
        WHERE strftime('%Y', act.fecha) = ? 
          AND strftime('%m', act.fecha) = ?
          AND date(act.fecha) >= date(?)
          AND date(act.fecha) <= date(?)
        GROUP BY semana_anio
        ORDER BY act.fecha ASC
      `, [idM, anioActualStr, mesActualStr, fIngreso, hoyDateStr]);

      setHistorialSemanal(semanas || []);

      // 5. DATOS PARA EL CALENDARIO (Trae detalles para el modal)
      const calData = await db.getAllAsync(`
        SELECT 
          date(act.fecha) as fecha_corta,
          act.descripcion,
          cat.nombre as categoria_nombre,
          COALESCE(a.asistio, 0) as asistio
        FROM actividades act
        LEFT JOIN categorias cat ON act.id_categoria = cat.id
        LEFT JOIN asistencias a ON act.id = a.id_actividad AND a.id_miembro = ?
        WHERE strftime('%Y', act.fecha) = ? 
          AND strftime('%m', act.fecha) = ?
      `, [idM, anioActualStr, mesActualStr]);

      const dictCalendario = {};
      calData.forEach(row => {
        const esFuturo = row.fecha_corta > hoyDateStr;
        
        if (!dictCalendario[row.fecha_corta]) {
          dictCalendario[row.fecha_corta] = { 
            estado: esFuturo ? 'futuro' : (row.asistio ? 'presente' : 'ausente'),
            actividades: [] 
          };
        }
        
        dictCalendario[row.fecha_corta].actividades.push({
          descripcion: row.descripcion || 'Sin tema',
          categoria: row.categoria_nombre || 'Sin categoría',
          asistio: row.asistio,
          esFuturo
        });
      });
      setDatosCalendario(dictCalendario);

      // 6. BITÁCORA DETALLADA
      const mesBusqueda = filtroMes.padStart(2, '0');
      const detalles = await db.getAllAsync(`
        SELECT 
          act.*, 
          cat.nombre as categoria_nombre,
          COALESCE(a.asistio, 0) as asistio
        FROM actividades act
        LEFT JOIN categorias cat ON act.id_categoria = cat.id
        LEFT JOIN asistencias a ON act.id = a.id_actividad AND a.id_miembro = ?
        WHERE strftime('%Y', act.fecha) = ? 
          AND strftime('%m', act.fecha) = ?
          AND date(act.fecha) >= date(?)
        ORDER BY act.fecha DESC
      `, [idM, filtroAnio, mesBusqueda, miembro.fecha_ingreso]);
      
      setBitacora(detalles || []);

    } catch (error) {
      console.error("Error cargando perfil profundo:", error);
    }
  };

  const abrirDetallesDia = (fechaStr, datosDia) => {
    if (datosDia && datosDia.actividades.length > 0) {
      setDiaSeleccionado({ fecha: fechaStr, ...datosDia });
      setModalActividadVisible(true);
    }
  };

  // --- COMPONENTE DE CALENDARIO ---
  const renderCalendarioMes = () => {
    const hoy = new Date();
    const anio = hoy.getFullYear();
    const mes = hoy.getMonth();
    const diasMes = new Date(anio, mes + 1, 0).getDate();
    let primerDia = new Date(anio, mes, 1).getDay(); 
    primerDia = primerDia === 0 ? 6 : primerDia - 1;

    const semanas = [];
    let semanaActual = Array(primerDia).fill(null); 
    for (let dia = 1; dia <= diasMes; dia++) {
      semanaActual.push(dia);
      if (semanaActual.length === 7) {
        semanas.push(semanaActual);
        semanaActual = [];
      }
    }
    if (semanaActual.length > 0) {
      while (semanaActual.length < 7) semanaActual.push(null);
      semanas.push(semanaActual);
    }

    const diasSemana = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

    return (
      <View style={styles.calendarContainer}>
        <Text style={styles.calendarTitle}>{NOMBRES_MESES[mes]} {anio}</Text>
        <View style={styles.calendarLegend}>
          <View style={styles.legendItem}><View style={[styles.legendDot, {backgroundColor: '#F0F0F0'}]}/><Text style={styles.legendText}>Sin Act.</Text></View>
          <View style={styles.legendItem}><View style={[styles.legendDot, {backgroundColor: '#4CAF50'}]}/><Text style={styles.legendText}>Asistió</Text></View>
          <View style={styles.legendItem}><View style={[styles.legendDot, {backgroundColor: '#F44336'}]}/><Text style={styles.legendText}>Faltó</Text></View>
          <View style={styles.legendItem}><View style={[styles.legendDot, {backgroundColor: '#2196F3'}]}/><Text style={styles.legendText}>Futuro</Text></View>
        </View>
        <View style={styles.calendarGrid}>
          {diasSemana.map((d, index) => (
            <View key={`header-${index}`} style={styles.calendarCell}>
              <Text style={styles.calendarDayHeader}>{d}</Text>
            </View>
          ))}
          {semanas.map((semana, sIdx) => (
            semana.map((dia, dIdx) => {
              if (!dia) return <View key={`empty-${sIdx}-${dIdx}`} style={styles.calendarCell} />;
              
              const fechaStr = `${anio}-${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
              const datosDia = datosCalendario[fechaStr]; 
              const esHoy = fechaStr === hoy.toISOString().split('T')[0];
              
              // Lógica de Renderizado del Día (Multicolor)
              let RenderDia;
              if (!datosDia || datosDia.actividades.length === 0) {
                // Sin actividades
                RenderDia = (
                  <View style={[styles.dayCircle, { backgroundColor: '#F0F0F0' }, esHoy && styles.todayCircle]}>
                    <Text style={[styles.calendarDayText, { color: '#333', fontWeight: esHoy ? 'bold' : 'normal' }]}>{dia}</Text>
                  </View>
                );
              } else if (datosDia.actividades.length === 1) {
                // 1 Actividad (Color sólido)
                const act = datosDia.actividades[0];
                let bgColor = act.esFuturo ? '#2196F3' : (act.asistio ? '#4CAF50' : '#F44336');
                RenderDia = (
                  <View style={[styles.dayCircle, { backgroundColor: bgColor }, esHoy && styles.todayCircle]}>
                    <Text style={[styles.calendarDayText, { color: 'white', fontWeight: esHoy ? 'bold' : 'normal' }]}>{dia}</Text>
                  </View>
                );
              } else {
                // Múltiples Actividades (Dividir el círculo)
                RenderDia = (
                  <View style={[styles.dayCircle, { flexDirection: 'row', overflow: 'hidden' }, esHoy && styles.todayCircle]}>
                    {datosDia.actividades.map((act, index) => {
                      let bgColor = act.esFuturo ? '#2196F3' : (act.asistio ? '#4CAF50' : '#F44336');
                      return <View key={index} style={{ flex: 1, backgroundColor: bgColor }} />
                    })}
                    {/* Número sobrepuesto y centrado con sombra para legibilidad */}
                    <View style={{...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center'}}>
                      <Text style={[styles.calendarDayText, { color: 'white', fontWeight: 'bold', textShadowColor: 'rgba(0, 0, 0, 0.7)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }]}>
                        {dia}
                      </Text>
                    </View>
                  </View>
                );
              }
              
              return (
                <TouchableOpacity 
                  key={`day-${sIdx}-${dIdx}`} 
                  style={styles.calendarCell}
                  onPress={() => abrirDetallesDia(fechaStr, datosDia)}
                  activeOpacity={datosDia ? 0.6 : 1}
                >
                  {RenderDia}
                </TouchableOpacity>
              );
            })
          ))}
        </View>
      </View>
    );
  };

  const eliminarMiembro = () => {
    Alert.alert("Confirmar", `¿Eliminar a ${miembro.nombre}? Esta acción no se puede deshacer.`, [
      { text: "Cancelar", style: "cancel" },
      { text: "Eliminar", style: "destructive", onPress: async () => {
          try {
            await db.runAsync(`DELETE FROM miembros WHERE id=?`, [miembro.id]);
            navigation.goBack();
          } catch (error) { console.error("Error eliminando:", error); }
        }
      }
    ]);
  };

  const abrirEdicion = () => {
    setNombre(miembro.nombre);
    setApellido(miembro.apellido);
    setTelefono(miembro.telefono || '');
    setFechaNacimiento(new Date(miembro.fecha_nacimiento));
    setCondicion(miembro.id_condicion);
    setModalVisibleEdicion(true);
  };

  const actualizarMiembro = async () => {
    if (!nombre || !apellido) {
      Alert.alert("Error", "Nombre y Apellido son obligatorios");
      return;
    }

    const hoy = new Date();
    let edad = hoy.getFullYear() - fechaNacimiento.getFullYear();
    const diferenciaMeses = hoy.getMonth() - fechaNacimiento.getMonth();
    if (diferenciaMeses < 0 || (diferenciaMeses === 0 && hoy.getDate() < fechaNacimiento.getDate())) edad--;
    
    let id_categoria = 4; 
    if (edad <= 35) id_categoria = 3;
    if (edad <= 17) id_categoria = 2;
    if (edad <= 12) id_categoria = 1;

    try {
      await db.runAsync(`
        UPDATE miembros 
        SET nombre = ?, apellido = ?, fecha_nacimiento = ?, edad = ?, id_categoria = ?, telefono = ?, id_condicion = ?
        WHERE id = ?`,
        [nombre, apellido, fechaNacimiento.toISOString().split('T')[0], edad, id_categoria, telefono, condicion, miembro.id]
      );

      const miembroActualizado = await db.getFirstAsync(`
        SELECT m.*, cond.nombre as condicion_nombre, cat.nombre as categoria_nombre
        FROM miembros m 
        JOIN condiciones cond ON m.id_condicion = cond.id
        JOIN categorias cat ON m.id_categoria = cat.id
        WHERE m.id = ?
      `, [miembro.id]);

      setMiembro(miembroActualizado);
      setModalVisibleEdicion(false);
      Alert.alert("Éxito", "Datos actualizados correctamente.");
    } catch (error) { console.error(error); }
  };

  const getStatusColor = (condicionNombre) => {
    if (condicionNombre === 'Activo') return '#4CAF50';
    if (condicionNombre === 'Pasivo') return '#FF9800';
    if (condicionNombre === 'Crítico') return '#F44336';
    return '#757575';
  };

  const getBadgeVisuals = (item) => {
    const hoyDateStr = new Date().toISOString().split('T')[0];
    const esFuturo = (item.fecha || item.esFuturo) && (item.fecha > hoyDateStr || item.esFuturo);
    if (esFuturo) return { text: 'Pendiente', color: '#9E9E9E', bg: '#F5F5F5' };
    return item.asistio 
      ? { text: 'Presente', color: '#4CAF50', bg: '#E8F5E9' }
      : { text: 'Ausente', color: '#F44336', bg: '#FFEBEE' };
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={28} color="white" />
          </TouchableOpacity>
          <View style={styles.headerActions}>
            <TouchableOpacity onPress={abrirEdicion} style={{marginRight: 20}}>
              <Ionicons name="pencil" size={24} color="white" />
            </TouchableOpacity>
            <TouchableOpacity onPress={eliminarMiembro}>
              <Ionicons name="trash" size={24} color="#FFCDD2" />
            </TouchableOpacity>
          </View>
        </View>
        
        <View style={styles.profileInfoArea}>
          <View style={styles.avatarPlaceholder}>
            <Text style={styles.avatarText}>{miembro.nombre.charAt(0)}{miembro.apellido.charAt(0)}</Text>
          </View>
          <Text style={styles.headerName}>{miembro.nombre} {miembro.apellido}</Text>
          <Text style={styles.headerSubtitle}>{miembro.categoria_nombre} • {miembro.edad} años</Text>
          
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(miembro.condicion_nombre) }]}>
            <Text style={styles.statusBadgeText}>{miembro.condicion_nombre}</Text>
          </View>
        </View>
      </View>

      <View style={styles.tabsContainer}>
        {['resumen', 'meses', 'semanas', 'bitacora'].map((tab) => (
          <TouchableOpacity 
            key={tab} 
            style={[styles.tab, tabActual === tab && styles.tabActive]} 
            onPress={() => setTabActual(tab)}
          >
            <Text style={[styles.tabText, tabActual === tab && styles.tabTextActive]}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* CONTENIDO SEGÚN TAB */}
      {tabActual === 'resumen' && statsGlobales && statsMesActual && (
        <ScrollView style={styles.content}>
          {/* Tarjeta Rendimiento del Mes */}
          <View style={[styles.card, { borderColor: 'transparent', borderWidth: 1 }]}>
            <Text style={styles.cardTitle}>Rendimiento del Mes Actual</Text>
            <View style={{alignItems: 'center', marginVertical: 20}}>
              <View style={[styles.circleGraph, {borderColor: statsMesActual.porcentaje >= 70 ? '#4CAF50' : (statsMesActual.porcentaje >= 40 ? '#FF9800' : '#F44336')}]}>
                <Text style={styles.circlePercentage}>{statsMesActual.porcentaje}%</Text>
              </View>
            </View>
            <View style={styles.rowBetween}>
              <Text style={styles.statLabel}>Actividades (hasta hoy):</Text>
              <Text style={styles.statValue}>{statsMesActual.total_actividades}</Text>
            </View>
            <View style={styles.rowBetween}>
              <Text style={styles.statLabel}>Asistencias:</Text>
              <Text style={[styles.statValue, {color: '#4CAF50'}]}>{statsMesActual.asistencias}</Text>
            </View>
            <View style={styles.rowBetween}>
              <Text style={styles.statLabel}>Faltas:</Text>
              <Text style={[styles.statValue, {color: '#F44336'}]}>{statsMesActual.inasistencias}</Text>
            </View>
          </View>

          {/* Tarjeta Datos Personales */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Datos Personales</Text>
            <View style={styles.rowBetween}>
              <Text style={styles.statLabel}>Teléfono:</Text>
              <Text style={styles.statValue}>{miembro.telefono || 'No registrado'}</Text>
            </View>
            <View style={styles.rowBetween}>
              <Text style={styles.statLabel}>Fecha de Nacimiento:</Text>
              <Text style={styles.statValue}>{miembro.fecha_nacimiento}</Text>
            </View>
            <View style={styles.rowBetween}>
              <Text style={styles.statLabel}>Fecha de Ingreso:</Text>
              <Text style={styles.statValue}>{miembro.fecha_ingreso}</Text>
            </View>
          </View>

          {/* Tarjeta Resumen Global */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Resumen Global (Desde ingreso)</Text>
            <View style={{alignItems: 'center', marginVertical: 20}}>
              <View style={[styles.circleGraph, {borderColor: statsGlobales.porcentaje >= 70 ? '#4CAF50' : (statsGlobales.porcentaje >= 40 ? '#FF9800' : '#F44336')}]}>
                <Text style={styles.circlePercentage}>{statsGlobales.porcentaje}%</Text>
              </View>
            </View>
            <View style={styles.rowBetween}>
              <Text style={styles.statLabel}>Total Actividades:</Text>
              <Text style={styles.statValue}>{statsGlobales.total_actividades}</Text>
            </View>
            <View style={styles.rowBetween}>
              <Text style={styles.statLabel}>Asistencias:</Text>
              <Text style={[styles.statValue, {color: '#4CAF50'}]}>{statsGlobales.asistencias}</Text>
            </View>
            <View style={styles.rowBetween}>
              <Text style={styles.statLabel}>Faltas:</Text>
              <Text style={[styles.statValue, {color: '#F44336'}]}>{statsGlobales.inasistencias}</Text>
            </View>
          </View>
        </ScrollView>
      )}

      {tabActual === 'meses' && (
        <FlatList
          data={historialMensual}
          keyExtractor={(item) => item.mes_anio}
          contentContainerStyle={{padding: 15}}
          ListEmptyComponent={<Text style={{textAlign: 'center', marginTop: 20, color: 'gray'}}>No hay historial disponible aún.</Text>}
          renderItem={({ item }) => {
            const pct = item.total_acts > 0 ? Math.round((item.asistencias / item.total_acts) * 100) : 0;
            return (
              <View style={styles.cardRow}>
                <Text style={styles.monthText}>{item.mes_anio}</Text>
                <View style={{flex: 1, marginHorizontal: 15}}>
                  <View style={styles.barBackground}>
                    <View style={[styles.barFill, {width: `${pct}%`, backgroundColor: pct >= 70 ? '#4CAF50' : (pct >= 40 ? '#FF9800' : '#F44336')}]} />
                  </View>
                  <Text style={{fontSize: 12, color: '#777', marginTop: 3}}>{item.asistencias} de {item.total_acts} asistencias</Text>
                </View>
                <Text style={[styles.statValue, {width: 45, textAlign: 'right'}]}>{pct}%</Text>
              </View>
            );
          }}
        />
      )}

      {tabActual === 'semanas' && (
        <FlatList
          data={historialSemanal}
          keyExtractor={(item, index) => index.toString()}
          contentContainerStyle={{padding: 15}}
          ListHeaderComponent={renderCalendarioMes} 
          ListEmptyComponent={<Text style={{textAlign: 'center', marginTop: 20, color: 'gray'}}>No hay historial disponible aún.</Text>}
          renderItem={({ item, index }) => {
            const pct = item.total_acts > 0 ? Math.round((item.asistencias / item.total_acts) * 100) : 0;
            return (
              <View style={styles.cardRow}>
                <View style={{ width: 85 }}>
                  <Text style={{fontSize: 14, fontWeight: 'bold'}}>Semana {index + 1}</Text>
                  <Text style={{fontSize: 10, color: '#666'}}>Inició: {item.inicio_semana}</Text>
                </View>
                <View style={{flex: 1, marginHorizontal: 15}}>
                  <View style={styles.barBackground}>
                    <View style={[styles.barFill, {width: `${pct}%`, backgroundColor: pct >= 70 ? '#4CAF50' : (pct >= 40 ? '#FF9800' : '#F44336')}]} />
                  </View>
                  <Text style={{fontSize: 12, color: '#777', marginTop: 3}}>{item.asistencias} de {item.total_acts} asistencias</Text>
                </View>
                <Text style={[styles.statValue, {width: 45, textAlign: 'right'}]}>{pct}%</Text>
              </View>
            );
          }}
        />
      )}

      {tabActual === 'bitacora' && (
        <View style={{flex: 1}}>
          <View style={styles.filtersRow}>
            <View style={[styles.pickerContainer, { flexDirection: 'row', alignItems: 'center' }]}>  

              {/* Filtro Mes */}
              <View style={{ flex: 1 }}>
                <Picker selectedValue={filtroMes} onValueChange={(val) => setFiltroMes(val)}>
                  {NOMBRES_MESES.map((mes, index) => (
                    <Picker.Item key={index} label={mes} value={(index + 1).toString()} />
                  ))}
                </Picker>
              </View>
              <View style={{ width: 10 }}></View>
              {/* Filtro Año */}
              <View style={{ flex: 1 }}>
                <Picker selectedValue={filtroAnio} onValueChange={(val) => setFiltroAnio(val)}>
                  {(() => {
                    const anioActual = new Date().getFullYear();
                    const anioInicio = 2026;
                    const anios = [];
                    for (let a = anioActual; a >= anioInicio; a--) {
                      anios.push(a);
                    }
                    return anios.map((anio) => (
                      <Picker.Item key={anio} label={anio.toString()} value={anio.toString()} />
                    ));
                  })()}
                </Picker>
              </View>
            </View>
          </View>

          <FlatList
            data={bitacora}
            keyExtractor={(item) => item.id.toString()}
            contentContainerStyle={{padding: 15}}
            ListEmptyComponent={<Text style={{textAlign: 'center', color: '#777', marginTop: 20}}>No hay actividades en este mes.</Text>}
            renderItem={({ item }) => {
              const visuals = getBadgeVisuals(item);
              return (
                <View style={[styles.cardRow, {borderLeftWidth: 5, borderLeftColor: visuals.color}]}>
                  <View style={{flex: 1}}>
                    <Text style={{fontWeight: 'bold', fontSize: 16}}>{item.descripcion || 'Actividad sin tema'}</Text>
                    <Text style={{color: '#666'}}>{item.fecha} • {item.categoria_nombre}</Text>
                  </View>
                  <View style={[styles.badge, {backgroundColor: visuals.bg}]}>
                    <Text style={{color: visuals.color, fontWeight: 'bold'}}>
                      {visuals.text}
                    </Text>
                  </View>
                </View>
              );
            }}
          />
        </View>
      )}

      {/* MODAL DETALLE DE ACTIVIDAD DEL CALENDARIO */}
      <Modal 
        visible={modalActividadVisible} 
        animationType='fade' 
        transparent={true}
        onRequestClose={() => setModalActividadVisible(false)} // Soporta botón atrás en Android
      >
        <View style={styles.modalCentered}>
          <View style={[styles.modalView, { padding: 20 }]}>
            {/* BOTÓN CERRAR (X) */}
            <TouchableOpacity 
              style={styles.closeIcon} 
              onPress={() => setModalActividadVisible(false)}
            >
              <Ionicons name="close" size={28} color="#777" />
            </TouchableOpacity>

            <Text style={styles.modalTitle}>Detalles del Día</Text>
            {diaSeleccionado && <Text style={{marginBottom: 15, color: '#555'}}>{diaSeleccionado.fecha}</Text>}
            
            <ScrollView style={{width: '100%', maxHeight: 300}}>
              {diaSeleccionado?.actividades.map((act, idx) => {
                const visuals = getBadgeVisuals(act);
                return (
                  <View key={idx} style={[styles.cardRow, {borderLeftWidth: 4, borderLeftColor: visuals.color, padding: 10, elevation: 0, backgroundColor: '#f9f9f9', marginBottom: 8}]}>
                    <View style={{flex: 1}}>
                      <Text style={{fontWeight: 'bold', fontSize: 14}}>{act.descripcion}</Text>
                      <Text style={{color: '#666', fontSize: 12}}>{act.categoria}</Text>
                    </View>
                    <View style={[styles.badge, {backgroundColor: visuals.bg, paddingVertical: 3, paddingHorizontal: 8}]}>
                      <Text style={{color: visuals.color, fontWeight: 'bold', fontSize: 10}}>{visuals.text}</Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* MODAL DE EDICIÓN */}
      <Modal visible={modalVisibleEdicion} animationType='slide' transparent={true}>
        <View style={styles.modalCentered}>
          <View style={styles.modalView}>
            <Text style={styles.modalTitle}>Editar Miembro</Text>
            <TextInput placeholder="Nombre" style={styles.input} value={nombre} onChangeText={setNombre} />
            <TextInput placeholder="Apellido" style={styles.input} value={apellido} onChangeText={setApellido} />
            
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisibleEdicion(false)}>
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={actualizarMiembro}>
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
  container: { flex: 1, backgroundColor: '#f0f4f7' },
  header: { backgroundColor: '#2196F3', paddingTop: 50, paddingBottom: 20, paddingHorizontal: 20 },
  headerTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  profileInfoArea: { alignItems: 'center', marginTop: 10 },
  avatarPlaceholder: { width: 70, height: 70, borderRadius: 35, backgroundColor: 'white', justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  avatarText: { fontSize: 28, fontWeight: 'bold', color: '#2196F3' },
  headerName: { fontSize: 22, fontWeight: 'bold', color: 'white' },
  headerSubtitle: { fontSize: 14, color: '#E3F2FD', marginTop: 2, marginBottom: 10 },
  statusBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, width: '100%', alignItems: 'center', justifyContent: 'center' },
  statusBadgeText: { color: 'white', fontSize: 15, fontWeight: 'bold' },
  
  tabsContainer: { flexDirection: 'row', backgroundColor: 'white', elevation: 2 },
  tab: { flex: 1, paddingVertical: 15, alignItems: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: '#2196F3' },
  tabText: { color: '#777', fontWeight: 'bold', fontSize: 13 },
  tabTextActive: { color: '#2196F3' },

  content: { padding: 15 },
  card: { backgroundColor: 'white', padding: 20, borderRadius: 12, elevation: 2, marginBottom: 20 },
  cardTitle: { fontSize: 18, fontWeight: 'bold', color: '#333', borderBottomWidth: 1, borderBottomColor: '#eee', paddingBottom: 10, marginBottom: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10, paddingVertical: 5 },
  statLabel: { fontSize: 16, color: '#555' },
  statValue: { fontSize: 16, fontWeight: 'bold', color: '#333' },

  circleGraph: { width: 120, height: 120, borderRadius: 60, borderWidth: 10, justifyContent: 'center', alignItems: 'center', backgroundColor: 'white' },
  circlePercentage: { fontSize: 28, fontWeight: 'bold', color: '#333' },

  cardRow: { backgroundColor: 'white', padding: 15, borderRadius: 10, marginBottom: 10, flexDirection: 'row', alignItems: 'center', elevation: 1 },
  monthText: { fontSize: 16, fontWeight: 'bold', width: 80, textTransform: 'capitalize' },
  barBackground: { height: 12, backgroundColor: '#eee', borderRadius: 6, overflow: 'hidden', flex: 1 },
  barFill: { height: '100%', borderRadius: 6 },
  
  filtersRow: { flexDirection: 'row', padding: 10, backgroundColor: 'white', elevation: 1 },
  pickerContainer: { flex: 1, backgroundColor: '#f9f9f9', borderRadius: 8, marginHorizontal: 5, borderWidth: 1, borderColor: '#ddd' },
  badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },

  calendarContainer: { backgroundColor: 'white', padding: 15, borderRadius: 12, elevation: 2, marginBottom: 20 },
  calendarTitle: { fontSize: 18, fontWeight: 'bold', color: '#333', textAlign: 'center', marginBottom: 10, textTransform: 'capitalize' },
  calendarLegend: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 15, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 5 },
  legendDot: { width: 12, height: 12, borderRadius: 6, marginRight: 5 },
  legendText: { fontSize: 12, color: '#555' },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  calendarCell: { width: '13%', alignItems: 'center', marginVertical: 4 },
  calendarDayHeader: { fontSize: 12, fontWeight: 'bold', color: '#888', marginBottom: 5 },
  dayCircle: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  todayCircle: { borderWidth: 2, borderColor: '#333' },
  calendarDayText: { fontSize: 14 },

  modalCentered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)' },
  modalView: { width: '90%', backgroundColor: 'white', borderRadius: 20, padding: 25, alignItems: 'center', elevation: 5 },
  closeIcon: { position: 'absolute', top: 15, right: 15, zIndex: 1 },
  modalTitle: { fontSize: 22, fontWeight: 'bold', marginBottom: 15, color: '#333' },
  input: { width: '100%', borderBottomWidth: 1, borderColor: '#ccc', marginBottom: 15, padding: 8, fontSize: 16 },
  modalActions: { flexDirection: 'row', marginTop: 20, justifyContent: 'space-between', width: '100%' },
  cancelBtn: { backgroundColor: '#f44336', borderRadius: 12, paddingVertical: 12, alignItems: 'center', justifyContent: 'center', flex: 1 },
  cancelBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  saveBtn: { backgroundColor: '#2196F3', borderRadius: 12, paddingVertical: 12, alignItems: 'center', justifyContent: 'center', flex: 1, marginLeft: 10 },
  saveBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16 }
});