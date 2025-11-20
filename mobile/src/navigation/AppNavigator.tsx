import React from 'react';
import { NavigationContainer, LinkingOptions } from '@react-navigation/native';
import { createStackNavigator, StackNavigationOptions } from '@react-navigation/stack';
import { useAuthStore } from '../stores/authStore';

// Auth Screens
import LoginScreen from '../screens/auth/LoginScreen';
import PhoneVerificationScreen from '../screens/auth/PhoneVerificationScreen';

// Main Screens
import HomeScreen from '../screens/HomeScreen';
import PlayAllScreen from '../screens/messages/PlayAllScreen';
import RecordingScreen from '../screens/messages/RecordingScreen';
import GroupListScreen from '../screens/groups/GroupListScreen';
import CreateGroupScreen from '../screens/groups/CreateGroupScreen';
import GroupChatScreen from '../screens/groups/GroupChatScreen';
import ProfileScreen from '../screens/ProfileScreen';

// Type definitions for navigation params
export type AuthStackParamList = {
  Login: undefined;
  PhoneVerification: {
    phoneNumber: string;
    confirmation: any; // Firebase confirmation result
  };
};

export type MainStackParamList = {
  Home: undefined; // Deprecated - will be removed after full migration
  GroupList: undefined;
  CreateGroup: undefined;
  GroupChat: {
    groupId: string;
  };
  Recording: {
    groupId: string;
  };
  PlayAll: {
    groupId: string;
  };
  Profile: undefined;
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
    <MainStack.Navigator
      screenOptions={defaultScreenOptions}
      initialRouteName="GroupList"
    >
      {/* Group Screens */}
      <MainStack.Screen
        name="GroupList"
        component={GroupListScreen}
      />
      <MainStack.Screen
        name="CreateGroup"
        component={CreateGroupScreen}
      />
      <MainStack.Screen
        name="GroupChat"
        component={GroupChatScreen}
      />

      {/* Profile Screen */}
      <MainStack.Screen
        name="Profile"
        component={ProfileScreen}
      />

      {/* Deprecated Home Screen (keep for backwards compatibility) */}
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
      <MainStack.Screen
        name="Recording"
        component={RecordingScreen}
        options={{
          presentation: 'modal',
          headerShown: false,
        }}
      />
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
// Note: /invite links work as follows:
// - Unauthenticated users land on Login, then auto-join group after signup
// - Authenticated users land on GroupList, group was already auto-joined during auth
const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['afterthetone://', 'https://afterthetone.app'],
  config: {
    screens: {
      Auth: {
        screens: {
          // /invite for unauthenticated users goes to Login
          // After auth, they're auto-joined to the invited group
          Login: {
            path: 'login',
            exact: true,
          },
          PhoneVerification: 'verify',
        },
      },
      Main: {
        screens: {
          PlayAll: 'groups/:groupId/play-all',
          GroupList: 'groups',
          CreateGroup: 'groups/create',
          GroupChat: 'groups/:groupId',
          Home: 'home', // Deprecated
          Recording: 'recording/:groupId',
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
