import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Text } from 'react-native';
import HomeScreen from './src/screens/HomeScreen';
import DetailScreen from './src/screens/DetailScreen';
import OpportunitiesScreen from './src/screens/OpportunitiesScreen';
import LearningScreen from './src/screens/LearningScreen';

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

function HomeStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Home" component={HomeScreen} />
      <Stack.Screen name="Detail" component={DetailScreen} />
      <Stack.Screen name="Opportunities" component={OpportunitiesScreen} />
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: '#1E1E2E',
            borderTopColor: '#2D2D3F',
            paddingBottom: 4,
          },
          tabBarActiveTintColor: '#7C4DFF',
          tabBarInactiveTintColor: '#555',
        }}
      >
        <Tab.Screen
          name="Piyasa"
          component={HomeStack}
          options={{ tabBarIcon: ({ color }) => <Text style={{ fontSize: 20 }}>📊</Text> }}
        />
        <Tab.Screen
          name="AI Durumu"
          component={LearningScreen}
          options={{ tabBarIcon: ({ color }) => <Text style={{ fontSize: 20 }}>🧠</Text> }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
