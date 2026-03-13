import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

// Importamos las pantallas que acabamos de crear
import HomeScreen from '../screens/HomeScreen';
import MembersScreen from '../screens/MembersScreen';
import AttendanceScreen from '../screens/AttendanceScreen';

const Tab = createBottomTabNavigator();

export default function AppNavigator() {
  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          tabBarIcon: ({ focused, color, size }) => {
            let iconName;
            if (route.name === 'Inicio') {
              iconName = focused ? 'home' : 'home-outline';
            } else if (route.name === 'Miembros') {
              iconName = focused ? 'people' : 'people-outline';
            } else if (route.name === 'Asistencia') {
              iconName = focused ? 'checkmark-circle' : 'checkmark-circle-outline';
            }
            return <Ionicons name={iconName} size={size} color={color} />;
          },
          tabBarActiveTintColor: '#2196F3', // Un azul amigable
          tabBarInactiveTintColor: 'gray',
        })}
      >
        <Tab.Screen name="Inicio" component={HomeScreen} />
        <Tab.Screen name="Miembros" component={MembersScreen} />
        <Tab.Screen name="Asistencia" component={AttendanceScreen} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}