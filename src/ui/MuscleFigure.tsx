import { View } from 'react-native';
import Body, { type ExtendedBodyPart, type Slug } from 'react-native-body-highlighter';

import { muscleLabel } from '@/data/labels';
import { exerciseHighlights, type BodySlug } from '@/domain/bodyMap';

import { Row, Txt } from './components';
import { chart, colors, space } from './theme';

export interface FigurePart {
  slug: BodySlug;
  /** Color de la zona (fuerte = principal, suave = secundario o poco trabajado). */
  color: string;
}

/**
 * Figura del cuerpo de frente y de espalda (react-native-body-highlighter, MIT).
 * Las zonas sin datos quedan en gris.
 */
export function BodyFigure({ parts, scale = 0.62 }: { parts: FigurePart[]; scale?: number }) {
  const data: ExtendedBodyPart[] = parts.map((p) => ({ slug: p.slug as Slug, color: p.color }));
  const common = {
    data,
    scale,
    border: colors.border,
    defaultFill: chart.bodyBase,
    defaultStroke: colors.bg,
    defaultStrokeWidth: 0.6,
    hiddenParts: ['hair'] as Slug[],
  };
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: space.md }} accessibilityRole="image">
      <View style={{ alignItems: 'center' }}>
        <Body {...common} side="front" />
        <Txt variant="caption" color={colors.textFaint}>
          Frente
        </Txt>
      </View>
      <View style={{ alignItems: 'center' }}>
        <Body {...common} side="back" />
        <Txt variant="caption" color={colors.textFaint}>
          Espalda
        </Txt>
      </View>
    </View>
  );
}

export function Legend({ items }: { items: { color: string; label: string }[] }) {
  return (
    <Row gap={space.lg} style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
      {items.map((i) => (
        <Row key={i.label} gap={space.xs}>
          <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: i.color }} />
          <Txt variant="caption" color={colors.textDim}>
            {i.label}
          </Txt>
        </Row>
      ))}
    </Row>
  );
}

/** Músculos de un ejercicio: principal en color fuerte y secundarios en suave. */
export function ExerciseMuscleFigure({ primary, secondary, scale }: { primary: string[]; secondary: string[]; scale?: number }) {
  const parts = exerciseHighlights(primary, secondary).map((h) => ({ slug: h.slug, color: h.level === 'principal' ? chart.bodyPrimary : chart.bodySecondary }));
  return (
    <View style={{ gap: space.sm }}>
      <BodyFigure parts={parts} scale={scale} />
      <Legend
        items={[
          { color: chart.bodyPrimary, label: `Principal: ${primary.map(muscleLabel).join(', ') || '—'}` },
          ...(secondary.length ? [{ color: chart.bodySecondary, label: `Secundario: ${secondary.map(muscleLabel).join(', ')}` }] : []),
        ]}
      />
    </View>
  );
}
