import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, View } from 'react-native';

import { RestTimerNative, type NativeRestStatus, type SettingsTarget } from '../../../modules/rest-timer';
import { ensureNotificationPermission } from '@/services/notifications';
import { useRestTimer } from '@/stores/restTimer';
import { Banner, BigButton, Card, Icon, Row, SectionTitle, Screen, Txt } from '@/ui/components';
import { colors, space } from '@/ui/theme';

interface Check {
  key: SettingsTarget | 'liveUpdates';
  title: string;
  ok: boolean | null;
  why: string;
  target: SettingsTarget;
}

function checksFor(s: NativeRestStatus): Check[] {
  return [
    { key: 'notifications', title: 'Notificaciones', ok: s.notifications, why: 'Para ver la cuenta atrás y el aviso.', target: 'notifications' },
    { key: 'exactAlarms', title: 'Alarmas exactas', ok: s.exactAlarms, why: 'Para que el aviso llegue al segundo aunque el móvil esté en reposo.', target: 'exactAlarms' },
    { key: 'fullScreen', title: 'Avisos a pantalla completa', ok: s.fullScreen, why: 'Para encender la pantalla con el móvil bloqueado (Android 14+).', target: 'fullScreen' },
    { key: 'battery', title: 'Batería sin restricciones', ok: s.batteryUnrestricted, why: 'Algunas marcas (Xiaomi, Samsung, Huawei…) retrasan las alarmas si la app está optimizada.', target: 'battery' },
    {
      key: 'liveUpdates',
      title: 'Live Updates (Android 16)',
      ok: s.liveUpdates,
      why: s.liveUpdates == null ? `Tu Android (API ${s.sdk}) no tiene Live Updates; la cuenta atrás va en la notificación fija.` : 'La cuenta atrás aparece en la barra de estado y en la pantalla de bloqueo.',
      target: 'notifications',
    },
  ];
}

/** Comprobación de permisos y batería del temporizador de descanso, con prueba. */
export default function AjustesDescanso() {
  const [status, setStatus] = useState<NativeRestStatus | null>(null);
  const start = useRestTimer((s) => s.start);
  const rest = useRestTimer((s) => s.rest);

  const refresh = useCallback(() => {
    if (!RestTimerNative) return;
    try {
      setStatus(RestTimerNative.status());
    } catch {
      setStatus(null);
    }
  }, []);
  useFocusEffect(refresh);
  useEffect(() => {
    // Al volver de los ajustes del sistema, actualizar.
    const sub = AppState.addEventListener('change', (st) => st === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  const test = async () => {
    await ensureNotificationPermission();
    start(10, 'Prueba del temporizador');
    refresh();
  };

  return (
    <Screen>
      <Txt color={colors.textDim}>
        Durante el descanso verás una notificación fija con la cuenta atrás y los botones −15 s, +15 s y Saltar. Al terminar suena una alarma con vibración aunque estés en otra app o con el móvil bloqueado.
      </Txt>

      {!RestTimerNative ? (
        <Banner kind="info">
          Estás en Expo Go o en la vista web: aquí se usa una notificación normal al terminar. La cuenta atrás nativa, los botones y la alarma exacta funcionan en el APK.
        </Banner>
      ) : null}

      {status ? (
        <>
          <SectionTitle>Comprobaciones</SectionTitle>
          {checksFor(status).map((c) => (
            <Card key={c.key}>
              <Row>
                <Icon name={c.ok == null ? 'minus-circle-outline' : c.ok ? 'check-circle' : 'alert-circle-outline'} color={c.ok ? colors.success : c.ok == null ? colors.textFaint : colors.warning} />
                <View style={{ flex: 1 }}>
                  <Txt variant="bodyBold">{c.title}</Txt>
                  <Txt variant="small" color={colors.textDim}>
                    {c.why}
                  </Txt>
                </View>
              </Row>
              {c.ok === false ? <BigButton title="Abrir ajustes" icon="cog-outline" kind="secondary" onPress={() => RestTimerNative?.openSettings(c.target)} /> : null}
            </Card>
          ))}
        </>
      ) : null}

      <SectionTitle>Prueba</SectionTitle>
      <BigButton title={rest ? 'Descanso en curso…' : 'Probar descanso de 10 s'} icon="timer-play-outline" onPress={test} disabled={!!rest} />
      <Txt variant="caption" color={colors.textFaint}>
        Pulsa y bloquea el móvil o cambia de app: a los 10 s debe sonar y vibrar. Prueba también los botones de la notificación.
      </Txt>
      {RestTimerNative ? (
        <BigButton
          title="Probar solo el aviso"
          icon="bell-ring-outline"
          kind="ghost"
          onPress={async () => {
            await ensureNotificationPermission();
            RestTimerNative?.testAlert();
          }}
        />
      ) : null}
      <View style={{ gap: space.xs }}>
        <Txt variant="caption" color={colors.textFaint}>
          Si el aviso llega tarde: activa las alarmas exactas, quita la optimización de batería y, en algunas marcas, permite el «inicio automático».
        </Txt>
      </View>
    </Screen>
  );
}
