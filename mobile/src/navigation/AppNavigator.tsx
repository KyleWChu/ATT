import React from 'react';
import { NavigationContainer, LinkingOptions } from '@react-navigation/native';
import { createStackNavigator, StackNavigationOptions } from '@react-navigation/stack';
import { useAuthStore } from '../stores/authStore';

// Screens
import LoginScreen from '../screens/auth/LoginScreen';
import PhoneVerificationScreen from '../screens/auth/PhoneVerificationScreen';
import HomeScreen from '../screens/HomeScreen';
import PlayAllScreen from '../screens/messages/PlayAllScreen';

// Type definitions for navigation params
export type AuthStackParamList = {
  Login: undefined;
  PhoneVerification: {
    phoneNumber: string;
    confirmation: any; // Firebase confirmation result
  };
};

export type MainStackParamList = {
  Home: undefined;
  PlayAll: { groupId: string };
  // Future screens will be added here (GroupList, CreateGroup, GroupChat, Recording, etc.)
};

export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
};

// Create stack navigators
const AuthStack = createStackNavigator<AuthStackParamList>();
const MainStack = createStackNavigator<MainStackParamList>();
const RootStack = createStackNavigator<RootStackParamList>();

// Default screen options for all stacks
const defaultScreenOptions: StackNavigationOptions = {
  headerShown: false,
  cardStyle: { backgroundColor: '#ffffff' },
};

// Auth flow navigator
function AuthNavigator() {
  return (
    <AuthStack.Navigator screenOptions={defaultScreenOptions}>
      <AuthStack.Screen
        name="Login"
        component={LoginScreen}
      />
      <AuthStack.Screen
        name="PhoneVerification"
        component={PhoneVerificationScreen}
      />
    </AuthStack.Navigator>
  );
}

// Main app navigator (after authentication)
function MainNavigator() {
  return (
    <MainStack.Navigator screenOptions={defaultScreenOptions}>
      <MainStack.Screen
        name="Home"
        component={HomeScreen}
      />
      <MainStack.Screen
        name="PlayAll"
        component={PlayAllScreen}
        options={{
          headerShown: true,
          title: 'Play All',
          presentation: 'modal',
        }}
      />
      {/* Future screens: GroupList, CreateGroup, GroupChat, Recording */}
    </MainStack.Navigator>
  );
}

// Root navigator - switches between Auth and Main based on auth state
function RootNavigator() {
  const { isAuthenticated } = useAuthStore();

  return (
    <RootStack.Navigator screenOptions={defaultScreenOptions}>
      {!isAuthenticated ? (
        <RootStack.Screen
          name="Auth"
          component={AuthNavigator}
        />
      ) : (
        <RootStack.Screen
          name="Main"
          component={MainNavigator}
        />
      )}
    </RootStack.Navigator>
  );
}

// Deep linking configuration
const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['afterthetone://', 'https://afterthetone.app'],
  config: {
    screens: {
      Auth: {
        screens: {
          Login: 'login',
          PhoneVerification: 'verify',
        },
      },
      Main: {
        screens: {
          Home: 'home',
          PlayAll: 'groups/:groupId/play-all',
          // Future deep links will be added here
        },
      },
    },
  },
};

// Main app navigator component
export default function AppNavigator() {
  return (
    <NavigationContainer linking={linking}>
      <RootNavigator />
    </NavigationContainer>
  );
}
