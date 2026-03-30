import { Ionicons } from "@expo/vector-icons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

// Pantallas
import AttendanceScreen from "../screens/AttendanceScreen";
import HomeScreen from "../screens/HomeScreen";
import MembersScreen from "../screens/MembersScreen"; 
import MemberProfileScreen from '../screens/MemberProfileScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

// --- STACK PARA LOS MIEMBROS ---
function MembersStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="MembersList" component={MembersScreen} options={{ title: 'Listado de Miembros' }} />
      <Stack.Screen name="MemberProfile" component={MemberProfileScreen} options={{ title: 'Detalles del Miembro', headerShown: false }} />
    </Stack.Navigator>
  );
}

// --- NAVEGADOR PRINCIPAL (TABS) ---
export default function AppNavigator() {
  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          tabBarIcon: ({ focused, color, size }) => {
            let iconName;
            if (route.name === "Inicio") {
              iconName = focused ? "home" : "home-outline";
            } else if (route.name === "Miembros") {
              iconName = focused ? "people" : "people-outline";
            } else if (route.name === "Actividades") {
              iconName = focused ? "checkmark-circle" : "checkmark-circle-outline";
            }
            return <Ionicons name={iconName} size={size} color={color} />;
          },
          tabBarActiveTintColor: "#2196F3",
          tabBarInactiveTintColor: "gray",
          headerShown: false, // Ocultamos el header del Tab porque usaremos el del Stack
        })}
      >
        <Tab.Screen name="Inicio" component={HomeScreen} />
        <Tab.Screen name="Miembros" component={MembersStack} />
        <Tab.Screen name="Actividades" component={AttendanceScreen} options={{ headerShown: true }}/>
      </Tab.Navigator>
    </NavigationContainer>
  );
}