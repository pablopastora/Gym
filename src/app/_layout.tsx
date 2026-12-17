import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { DarkTheme, router, ThemeProvider, type Href } from 'expo-router';
import { Stack } from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';

import { db, initDb } from '@/db/client';
import migrationBundle from '@/db/migrations';
import { profile } from '@/db/schema';
import { runSeed } from '@/db/seed';
import { checkAndroidRestore, checkpointDb, syncBackupReminder } from '@/services/backupSafety';
import { setupMediaCache } from '@/services/mediaCache';
import { setupNotifications } from '@/services/notifications';
import { Txt } from '@/ui/components';
import { RestTimerWatcher } from '@/ui/RestTimerWatcher';
import { colors, fontAssets, fonts, nav } from '@/ui/theme';

SplashScreen.preventAutoHideAsync();

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.bg,
    card: colors.bg,
    border: colors.border,
    primary: colors.accent,
    text: colors.text,
    notification: colors.accent,
  },
  fonts: {
    regular: { fontFamily: fonts.regular, fontWeight: 'normal' as const },
    medium: { fontFamily: fonts.medium, fontWeight: 'normal' as const },
    bold: { fontFamily: fonts.bold, fontWeight: 'normal' as const },
    heavy: { fontFamily: fonts.bold, fontWeight: 'normal' as const },
  },
};

function DbError({ error }: { error: Error }) {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, padding: 24, justifyContent: 'center', gap: 12 }}>
      <Txt variant="h2">No se pudo abrir la base de datos</Txt>
      <Txt color={colors.textDim}>{error.message}</Txt>
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const [opened, setOpened] = useState(false);
  const [openError, setOpenError] = useState<Error | null>(null);
  useEffect(() => {
    initDb()
      .then(() => setOpened(true))
      .catch((e: Error) => setOpenError(e));
    setupNotifications().catch(() => {});
    setupMediaCache().catch(() => {});
  }, []);
  if (openError) return <DbError error={openError} />;
  // Si las fuentes fallan, seguimos con las del sistema en vez de bloquear la app.
  if (!opened || (!fontsLoaded && !fontError)) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  return <MigratedApp />;
}

function MigratedApp() {
  const { success, error: migrationError } = useMigrations(db, migrationBundle);
  const [ready, setReady] = useState(false);
  const [seedError, setSeedError] = useState<Error | null>(null);

  useEffect(() => {
    if (!success) return;
    runSeed(db)
      .then(() => setReady(true))
      .catch((e: Error) => setSeedError(e));
  }, [success]);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  // Seguridad de datos: restauración desde la copia de Android, recordatorio de copia y
  // checkpoint de la base de datos al pasar a segundo plano (la copia de Android lo necesita).
  useEffect(() => {
    if (!ready) return;
    checkAndroidRestore().catch(() => {});
    db.select()
      .from(profile)
      .then(([p]) => p && syncBackupReminder(p))
      .catch(() => {});
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background') checkpointDb();
    });
    return () => sub.remove();
  }, [ready]);

  // Notificaciones con enlace (recordatorio de copia): abrir la pantalla correspondiente.
  useEffect(() => {
    if (!ready || Platform.OS === 'web') return;
    const open = (r: Notifications.NotificationResponse | null) => {
      const url = r?.notification.request.content.data?.url;
      if (typeof url === 'string') router.push(url as Href);
    };
    Notifications.getLastNotificationResponseAsync().then(open).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [ready]);

  const error = migrationError ?? seedError;
  if (error) return <DbError error={error} />;
  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style="light" />
      <RestTimerWatcher />
      <Stack
        screenOptions={{
          headerStyle: nav.headerStyle,
          headerTintColor: colors.text,
          headerTitleStyle: nav.headerTitleStyle,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="sesion/index" options={{ title: 'Entrenando', gestureEnabled: false }} />
        <Stack.Screen name="sesion/resumen/[id]" options={{ title: 'Resumen' }} />
        <Stack.Screen name="sesion/editar/[id]" options={{ title: 'Editar entreno' }} />
        <Stack.Screen name="sesion/elegir" options={{ title: 'Elegir sesión' }} />
        <Stack.Screen name="rutina/cambios" options={{ title: 'Historial de cambios' }} />
        <Stack.Screen name="selector-ejercicio" options={{ title: 'Elegir ejercicio', presentation: 'modal' }} />
        <Stack.Screen name="cardio/nuevo" options={{ title: 'Registrar cardio' }} />
        <Stack.Screen name="correr/index" options={{ title: 'Plan de correr' }} />
        <Stack.Screen name="correr/sesion" options={{ title: 'Correr', gestureEnabled: false }} />
        <Stack.Screen name="calendario" options={{ title: 'Calendario' }} />
        <Stack.Screen name="comida/anadir" options={{ title: 'Añadir alimento' }} />
        <Stack.Screen name="comida/cantidad" options={{ title: 'Cantidad' }} />
        <Stack.Screen name="comida/alimento" options={{ title: 'Alimento' }} />
        <Stack.Screen name="comida/receta" options={{ title: 'Receta' }} />
        <Stack.Screen name="comida/rapidas" options={{ title: 'Calorías rápidas' }} />
        <Stack.Screen name="comida/escanear" options={{ title: 'Escanear código' }} />
        <Stack.Screen name="comida/sugerencias" options={{ title: '¿Qué como?' }} />
        <Stack.Screen name="comida/preferencias" options={{ title: 'Preferencias de comida' }} />
        <Stack.Screen name="ajustes/index" options={{ title: 'Ajustes' }} />
        <Stack.Screen name="ajustes/perfil" options={{ title: 'Perfil y objetivo' }} />
        <Stack.Screen name="ajustes/entrenamiento" options={{ title: 'Entrenamiento' }} />
        <Stack.Screen name="ajustes/nutricion" options={{ title: 'Nutrición y gasto' }} />
        <Stack.Screen name="ajustes/descanso" options={{ title: 'Temporizador de descanso' }} />
        <Stack.Screen name="ajustes/creditos" options={{ title: 'Créditos y licencias' }} />
        <Stack.Screen name="rutina/[id]" options={{ title: 'Rutina' }} />
        <Stack.Screen name="rutina/ejercicio/[id]" options={{ title: 'Ejercicio de la rutina' }} />
        <Stack.Screen name="ejercicio/[id]" options={{ title: '' }} />
        <Stack.Screen name="ejercicio/historial/[id]" options={{ title: 'Historial' }} />
        <Stack.Screen name="ejercicio/editar" options={{ title: 'Nuevo ejercicio' }} />
        <Stack.Screen name="ajustes/almacenamiento" options={{ title: 'Almacenamiento y caché' }} />
        <Stack.Screen name="ajustes/copia" options={{ title: 'Copia de seguridad' }} />
        <Stack.Screen name="ajustes/recordatorios" options={{ title: 'Recordatorios' }} />
        <Stack.Screen name="records" options={{ title: 'Récords personales' }} />
        <Stack.Screen name="cuerpo/peso" options={{ title: 'Peso' }} />
        <Stack.Screen name="cuerpo/medidas" options={{ title: 'Medidas' }} />
        <Stack.Screen name="cuerpo/fotos" options={{ title: 'Fotos de progreso' }} />
        <Stack.Screen name="cuerpo/comparar" options={{ title: 'Comparar fotos' }} />
      </Stack>
    </ThemeProvider>
  );
}
