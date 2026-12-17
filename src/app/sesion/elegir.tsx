import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { CATEGORY_LABEL, SESSION_CATEGORIES, type SessionCategory } from '@/data/sessionLibrary';
import { db } from '@/db/client';
import { diffDays } from '@/domain/dates';
import { GROUP_LABEL } from '@/domain/sessionPicker';
import { useAsyncQuery } from '@/hooks/useDb';
import { useWeekPlan } from '@/hooks/useWeekPlan';
import { getActiveRoutineId } from '@/repositories/routines';
import { duplicateDay, listSessions, sessionSuggestions, type SessionInfo } from '@/repositories/sessions';
import { ActionSheet } from '@/ui/ActionSheet';
import { Banner, Card, Chip, Icon, ListRow, Row, SectionTitle, Screen, Txt } from '@/ui/components';
import { startSession } from '@/ui/sessionStart';
import { colors, radius, space } from '@/ui/theme';

type Filter = 'todas' | 'rutina' | 'biblioteca' | SessionCategory;

function lastText(last: string | null, today: string) {
  if (!last) return 'nunca hecha';
  const d = diffDays(last, today);
  return d === 0 ? 'hecha hoy' : d === 1 ? 'hace 1 día' : `hace ${d} días`;
}

/**
 * Elegir sesión: la que toca, sugerencias por músculos descansados, tu rutina y la
 * biblioteca (variantes A/B/C). Si eliges otra, la que tocaba queda pendiente.
 */
export default function ElegirSesion() {
  const { plan, profile, today } = useWeekPlan();
  const { data: sessions } = useAsyncQuery('sessions-list', () => listSessions(db));
  const due = plan?.nextSessionNow ?? null;
  const { data: sug } = useAsyncQuery(`session-sug-${today}-${sessions?.length ?? 0}-${due?.id ?? 0}`, () =>
    sessions ? sessionSuggestions(db, today, sessions, due ? [due.id] : []) : Promise.resolve(null),
  );
  const [filter, setFilter] = useState<Filter>('todas');
  const [menu, setMenu] = useState<SessionInfo | null>(null);

  const list = useMemo(
    () =>
      (sessions ?? []).filter((s) =>
        filter === 'todas' ? true : filter === 'rutina' ? s.isActiveRoutine : filter === 'biblioteca' ? s.isLibrary : s.category === filter,
      ),
    [sessions, filter],
  );

  const start = (s: SessionInfo) => {
    if (!profile) return;
    router.back();
    startSession(profile, s.id);
  };

  const duplicate = async (s: SessionInfo, toActive: boolean) => {
    const target = toActive ? await getActiveRoutineId(db) : null;
    const r = await duplicateDay(db, s.id, target);
    router.replace({ pathname: '/rutina/[id]', params: { id: r.routineId } });
  };

  const row = (s: SessionInfo, extra?: string) => (
    <ListRow
      key={s.id}
      icon={s.id === due?.id ? 'star-circle' : s.isLibrary ? 'bookshelf' : 'clipboard-list-outline'}
      title={`${s.name}${s.id === due?.id ? ' · toca' : ''}`}
      subtitle={[extra, `~${s.minutes} min · ${s.exerciseCount} ejercicios`, lastText(s.lastDone, today), s.isLibrary || s.isActiveRoutine ? null : s.routineName].filter(Boolean).join(' · ')}
      onPress={() => setMenu(s)}
    />
  );

  return (
    <Screen>
      {due ? (
        <Card style={{ borderColor: colors.accent, borderWidth: 1 }}>
          <Txt variant="label" color={colors.accentText}>
            Toca
          </Txt>
          <Txt variant="h2">{due.name}</Txt>
          <Txt variant="small" color={colors.textDim}>
            Si eliges otra sesión, esta queda pendiente y será la siguiente de tu rutina.
          </Txt>
        </Card>
      ) : null}

      {sug?.suggestions.length ? (
        <>
          <SectionTitle>Sugeridas por músculos descansados</SectionTitle>
          <View style={{ borderRadius: radius.lg, overflow: 'hidden', gap: 1 }}>{sug.suggestions.map((x) => row(x.session, x.reason))}</View>
          <Txt variant="caption" color={colors.textFaint}>
            {`Días sin entrenar: ${[...sug.rest.entries()]
              .map(([g, d]) => `${GROUP_LABEL[g] ?? g} ${d == null ? '—' : d}`)
              .join(' · ')}`}
          </Txt>
        </>
      ) : null}

      <SectionTitle>Todas las sesiones</SectionTitle>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, alignItems: 'center' }} style={{ flexGrow: 0 }}>
          <Chip label="Todas" active={filter === 'todas'} onPress={() => setFilter('todas')} />
          <Chip label="Mi rutina" active={filter === 'rutina'} onPress={() => setFilter('rutina')} />
          <Chip label="Biblioteca A/B/C" active={filter === 'biblioteca'} onPress={() => setFilter('biblioteca')} />
          {SESSION_CATEGORIES.map((c) => (
            <Chip key={c.key} label={c.label} active={filter === c.key} onPress={() => setFilter(c.key)} />
          ))}
        </ScrollView>
      </View>
      {list.length ? (
        <View style={{ borderRadius: radius.lg, overflow: 'hidden', gap: 1 }}>{list.map((s) => row(s, s.category ? CATEGORY_LABEL[s.category as SessionCategory] : undefined))}</View>
      ) : sessions ? (
        <Banner kind="info">No hay sesiones con este filtro.</Banner>
      ) : null}
      <Row gap={space.xs}>
        <Icon name="information-outline" size={16} color={colors.textFaint} />
        <Txt variant="caption" color={colors.textFaint} style={{ flex: 1 }}>
          Toca una sesión para empezarla, duplicarla o editarla. La biblioteca se edita como cualquier rutina.
        </Txt>
      </Row>

      <ActionSheet
        visible={menu != null}
        title={menu ? `${menu.name} · ~${menu.minutes} min` : undefined}
        actions={
          menu
            ? [
                { label: 'Empezar ahora', icon: 'play', onPress: () => start(menu) },
                ...(menu.isActiveRoutine ? [] : [{ label: 'Duplicar en mi rutina y editar', icon: 'content-copy' as const, onPress: () => duplicate(menu, true) }]),
                { label: 'Duplicar y editar la copia', icon: 'content-duplicate', onPress: () => duplicate(menu, false) },
                { label: 'Ver o editar', icon: 'pencil-outline', onPress: () => router.push({ pathname: '/rutina/[id]', params: { id: menu.routineId } }) },
              ]
            : []
        }
        onClose={() => setMenu(null)}
      />
    </Screen>
  );
}
