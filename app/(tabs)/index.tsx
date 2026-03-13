import React, { useEffect } from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { initDatabase } from '../../src/database/database';

export default function App() {
  useEffect(() => {
    initDatabase(); 
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Control de Asistencia</Text>
      <Text>La base de datos está lista.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
  }
});