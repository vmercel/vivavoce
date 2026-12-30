import React, { useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Flame, Sparkles } from 'lucide-react-native';
import { FONTS, haptics, RADII, useTheme } from '../../core';

export interface ActivityHeatmapDay {
  date: string;
  count: number;
  hasSRank?: boolean;
}

export interface ActivityHeatmapProps {
  data: ActivityHeatmapDay[];
  days?: number;
  title?: string;
  streakDays?: number;
  accentColor?: string;
  onDayPress?: (day: ActivityHeatmapDay) => void;
  style?: StyleProp<ViewStyle>;
}

const DAY_HEADERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatReadableDate(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const monthNames = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const mIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  return `${monthNames[mIdx] ?? parts[1]} ${day}`;
}

export function ActivityHeatmap({
  data,
  days = 28,
  title = '28-Day Mastery Consistency',
  streakDays,
  accentColor,
  onDayPress,
  style,
}: ActivityHeatmapProps) {
  const { colors, isDark } = useTheme();
  const [selectedDay, setSelectedDay] = useState<ActivityHeatmapDay | null>(null);

  const primary = accentColor ?? colors.primary;

  // Normalize to exact 28-day window (4 rows x 7 columns)
  const cells = useMemo<ActivityHeatmapDay[]>(() => {
    if (data.length >= days) {
      return data.slice(-days);
    }

    const byDate = new Map<string, ActivityHeatmapDay>();
    for (const item of data) {
      byDate.set(item.date, item);
    }

    const today = new Date();
    const result: ActivityHeatmapDay[] = [];
    for (let offset = days - 1; offset >= 0; offset--) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const iso = formatIsoDate(d);
      result.push(byDate.get(iso) ?? { date: iso, count: 0, hasSRank: false });
    }
    return result;
  }, [data, days]);

  const rows = useMemo(() => {
    const chunked: ActivityHeatmapDay[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      chunked.push(cells.slice(i, i + 7));
    }
    return chunked;
  }, [cells]);

  const getCellFill = (count: number): string => {
    if (count <= 0) {
      return isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.06)';
    }
    if (count === 1) return `${primary}36`;
    if (count <= 3) return `${primary}6E`;
    if (count <= 5) return `${primary}B3`;
    return primary;
  };

  const totalAttempts = useMemo(
    () => cells.reduce((sum, c) => sum + c.count, 0),
    [cells]
  );
  const sRankDays = useMemo(
    () => cells.filter((c) => c.hasSRank).length,
    [cells]
  );

  return (
    <View style={[styles.container, style]}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleBlock}>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {totalAttempts} answers{sRankDays > 0 ? ` · ${sRankDays} S-Rank days` : ''}
          </Text>
        </View>
        {typeof streakDays === 'number' ? (
          <View
            style={[
              styles.streakBadge,
              {
                backgroundColor: 'rgba(245, 158, 11, 0.14)',
                borderColor: 'rgba(245, 158, 11, 0.42)',
              },
            ]}
          >
            <Flame size={13} color="#FBBF24" />
            <Text style={styles.streakText}>{streakDays}d</Text>
          </View>
        ) : null}
      </View>

      {/* Day-of-week column headers */}
      <View style={styles.gridRow}>
        {DAY_HEADERS.map((d, idx) => (
          <Text
            key={`${d}_${idx}`}
            style={[styles.dayHeader, { color: colors.textMuted }]}
          >
            {d}
          </Text>
        ))}
      </View>

      {/* 4 x 7 intensity grid */}
      <View style={styles.gridBody}>
        {rows.map((week, rowIdx) => (
          <View key={`wk_${rowIdx}`} style={styles.gridRow}>
            {week.map((day) => {
              const isSelected = selectedDay?.date === day.date;
              const isSRank = Boolean(day.hasSRank);
              return (
                <Pressable
                  key={day.date}
                  onPress={() => {
                    haptics.tick();
                    setSelectedDay(day);
                    onDayPress?.(day);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${formatReadableDate(day.date)}: ${day.count} attempts${isSRank ? ', S-Rank achieved' : ''}`}
                  style={[
                    styles.cell,
                    {
                      backgroundColor: getCellFill(day.count),
                      borderColor: isSelected
                        ? colors.text
                        : isSRank
                          ? '#FBBF24'
                          : isDark
                            ? 'rgba(255, 255, 255, 0.06)'
                            : 'rgba(15, 23, 42, 0.07)',
                      borderWidth: isSRank || isSelected ? 1.5 : 1,
                    },
                  ]}
                >
                  {isSRank ? (
                    <Sparkles
                      size={11}
                      color={day.count >= 4 ? '#041216' : '#FCD34D'}
                      strokeWidth={2.5}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      {/* Footer legend & interactive tooltip */}
      <View style={styles.footerRow}>
        {selectedDay ? (
          <View
            style={[
              styles.tooltipPill,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: selectedDay.hasSRank ? '#FBBF24' : colors.border,
              },
            ]}
          >
            <Text style={[styles.tooltipText, { color: colors.text }]}>
              {formatReadableDate(selectedDay.date)} · {selectedDay.count}{' '}
              {selectedDay.count === 1 ? 'answer' : 'answers'}
              {selectedDay.hasSRank ? ' · ★ S-Rank' : ''}
            </Text>
          </View>
        ) : (
          <View style={styles.sRankLegend}>
            <View style={styles.sRankSwatch}>
              <Sparkles size={9} color="#FCD34D" />
            </View>
            <Text style={[styles.legendText, { color: colors.textMuted }]}>
              S-Rank day
            </Text>
          </View>
        )}

        <View style={styles.scaleLegend}>
          <Text style={[styles.legendText, { color: colors.textMuted }]}>Less</Text>
          {[0, 1, 2, 4, 6].map((level) => (
            <View
              key={level}
              style={[
                styles.legendSwatch,
                { backgroundColor: getCellFill(level) },
              ]}
            />
          ))}
          <Text style={[styles.legendText, { color: colors.textMuted }]}>More</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleBlock: {
    gap: 2,
  },
  title: {
    fontFamily: FONTS.heading,
    fontSize: 15,
  },
  subtitle: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 12,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  streakText: {
    fontFamily: FONTS.monoBold,
    color: '#FCD34D',
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  gridBody: {
    gap: 7,
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 7,
  },
  dayHeader: {
    flex: 1,
    textAlign: 'center',
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    letterSpacing: 0.4,
  },
  cell: {
    flex: 1,
    aspectRatio: 1,
    maxHeight: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
    gap: 8,
  },
  sRankLegend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  sRankSwatch: {
    width: 14,
    height: 14,
    borderRadius: 4,
    borderWidth: 1.2,
    borderColor: '#FBBF24',
    backgroundColor: 'rgba(251, 191, 36, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scaleLegend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendSwatch: {
    width: 11,
    height: 11,
    borderRadius: 3,
  },
  legendText: {
    fontSize: 11,
    fontWeight: '600',
  },
  tooltipPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  tooltipText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
