import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { COLORS, getBeltColor } from '../theme';

export function BrandMark({ wide = false }: { wide?: boolean }) {
  return (
    <View style={[styles.markWrap, wide && { width: 60, height: 12 }]}>
      <View style={[styles.markLeft, { backgroundColor: '#c8c4b8' }]} />
      <View style={[styles.markKnot, wide && { width: 6, height: 6 }]} />
      <View style={[styles.markRight, { backgroundColor: COLORS.ink }]} />
    </View>
  );
}

export function Notice({ kind, text, onDismiss }: { kind: string; text: string; onDismiss?: () => void }) {
  if (!kind || !text) return null;
  const isErr = kind === 'error';
  return (
    <View style={[styles.notice, isErr ? styles.noticeErr : styles.noticeOk]}>
      <Text style={[styles.noticeText, { color: isErr ? COLORS.cinnabar : '#2c5a38' }]}>{text}</Text>
      {onDismiss && (
        <TouchableOpacity onPress={onDismiss} style={styles.dismissBtn}>
          <Text style={styles.dismissText}>Dismiss</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.loading}>
      <ActivityIndicator size="large" color={COLORS.cinnabar} />
      <Text style={styles.loadingText}>Loading...</Text>
    </View>
  );
}

export function BeltChip({ name, color }: { name?: string; color?: string | null }) {
  return (
    <View style={styles.chip}>
      <View style={[styles.chipBar, { backgroundColor: color || getBeltColor(name) }]} />
      <Text style={styles.chipText}>{name || '—'}</Text>
    </View>
  );
}

export function BeltStrip({ belts, currentBelt, nextBelt }: { belts: any[]; currentBelt?: any; nextBelt?: any }) {
  const sorted = [...belts].sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0));
  const cur = currentBelt?.sequence ?? 0;
  const next = nextBelt?.sequence ?? null;

  return (
    <View style={styles.strip}>
      {sorted.map((b) => {
        const s = b.sequence ?? 0;
        let flex = 1;
        let knot = false;
        if (next) {
          if (s === cur) { flex = 3.5; knot = true; }
          else if (s === next) { flex = 1.6; }
        } else if (s === cur) {
          flex = 4.5;
        }
        const active = s === cur || s === next;
        return (
          <React.Fragment key={b.id}>
            <View
              style={[
                styles.stripSeg,
                { flex, backgroundColor: b.color || getBeltColor(b.name) },
                active && styles.stripSegActive,
              ]}
            />
            {knot && <View style={styles.stripKnot} />}
          </React.Fragment>
        );
      })}
    </View>
  );
}


export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { bg: string; fg: string }> = {
    present: { bg: COLORS.forestTint, fg: '#2c5a38' },
    pass: { bg: COLORS.forestTint, fg: '#2c5a38' },
    absent: { bg: COLORS.cinnabarTint, fg: COLORS.cinnabar },
    fail: { bg: COLORS.cinnabarTint, fg: COLORS.cinnabar },
    excused: { bg: COLORS.goldTint, fg: COLORS.gold },
    pending: { bg: COLORS.goldTint, fg: COLORS.gold },
    head_instructor: { bg: COLORS.indigoTint, fg: COLORS.indigo },
    student: { bg: COLORS.forestTint, fg: '#2c5a38' },
  };
  const c = map[status] || { bg: '#ecebe4', fg: COLORS.muted };
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={[styles.badgeText, { color: c.fg }]}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  markWrap: { flexDirection: 'row', alignItems: 'center', width: 38, height: 10 },
  markLeft: { flex: 1, height: '100%', borderTopLeftRadius: 3, borderBottomLeftRadius: 3 },
  markRight: { flex: 1, height: '100%', borderTopRightRadius: 3, borderBottomRightRadius: 3 },
  markKnot: { width: 5, height: 5, backgroundColor: COLORS.cinnabar, borderRadius: 1.5, marginHorizontal: -1, zIndex: 2 },
  notice: { padding: 12, borderRadius: 8, marginBottom: 14, borderWidth: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  noticeOk: { backgroundColor: COLORS.forestTint, borderColor: '#cdddcf' },
  noticeErr: { backgroundColor: COLORS.cinnabarTint, borderColor: '#e3c1ba' },
  noticeText: { fontSize: 13.5, flex: 1, fontWeight: '500' },
  dismissBtn: { paddingHorizontal: 8, paddingVertical: 4 },
  dismissText: { fontSize: 12, fontWeight: '700', color: COLORS.ink },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  loadingText: { marginTop: 10, color: COLORS.muted, fontSize: 14 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chipBar: { width: 26, height: 8, borderRadius: 2, borderWidth: 0.5, borderColor: COLORS.lineStrong },
  chipText: { fontSize: 14, fontWeight: '600', color: COLORS.ink },
  strip: { flexDirection: 'row', height: 18, borderRadius: 3, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(26,26,24,0.12)' },
  stripSeg: { height: '100%' },
  stripSegActive: { borderWidth: 1.5, borderColor: 'rgba(26,26,24,0.4)' },
  stripKnot: { width: 5, height: '100%', backgroundColor: COLORS.ink },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99, alignSelf: 'flex-start' },
  badgeText: { fontSize: 12, fontWeight: '700', textTransform: 'capitalize' },
});
