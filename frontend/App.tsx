import 'react-native-gesture-handler';
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';

import DogsScreen from './src/screens/DogsScreen';
import AddDogScreen from './src/screens/AddDogScreen';
import DogDetailScreen from './src/screens/DogDetailScreen';
import AddLogScreen from './src/screens/AddLogScreen';

export type RootStackParamList = {
  Dogs: undefined;
  AddDog: undefined;
  DogDetail: { dogId: number; dogName: string };
  AddLog: { dogId: number };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  return (
    <NavigationContainer>
      <StatusBar style="dark" />
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: '#fff' },
          headerTitleStyle: { fontWeight: '600' },
        }}
      >
        <Stack.Screen
          name="Dogs"
          component={DogsScreen}
          options={{ title: '🐕 My Dogs' }}
        />
        <Stack.Screen
          name="AddDog"
          component={AddDogScreen}
          options={{ title: 'Add Dog' }}
        />
        <Stack.Screen
          name="DogDetail"
          component={DogDetailScreen}
          options={({ route }) => ({ title: route.params.dogName })}
        />
        <Stack.Screen
          name="AddLog"
          component={AddLogScreen}
          options={{ title: 'New Health Log' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
