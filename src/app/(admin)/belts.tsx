import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Modal,
  ScrollView,
  Alert,
  Platform,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { api } from '../../api';
import { COLORS, SHADOWS, getBeltColor } from '../../theme';
import { Notice, Loading, BeltChip, BeltStrip } from '../../components/UI';

const BELT_COLORS = [
  { label: 'White', hex: '#F7F6F0' },
  { label: 'Yellow', hex: '#F4C430' },
  { label: 'Orange', hex: '#EA580C' },
  { label: 'Green', hex: '#2E7D32' },
  { label: 'Blue', hex: '#1D4ED8' },
  { label: 'Purple', hex: '#6D28D9' },
  { label: 'Brown', hex: '#78350F' },
  { label: 'Red', hex: '#B91C1C' },
  { label: 'Black', hex: '#1A1A18' },
];

export default function BeltRanksScreen() {
  const { width } = useWindowDimensions();
  const isWideWeb = Platform.OS === 'web' && width >= 768;

  const [belts, setBelts] = useState<any[] | null>(null);
  const [msg, setMsg] = useState({ kind: '', text: '' });
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ name: '', color: '#F7F6F0', sequence: '', min_classes: '', min_months: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api.get('belt_ranks.php');
      setBelts(Array.isArray(data) ? data : []);
    } catch (e: any) { setMsg({ kind: 'error', text: e.message }); }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  function openEdit(b?: any) {
    setEditing(b || {});
    setForm(
      b
        ? {
            name: b.name,
            color: b.color || getBeltColor(b.name) || '#F7F6F0',
            sequence: String(b.sequence),
            min_classes: String(b.min_classes),
            min_months: String(b.min_months),
          }
        : { name: '', color: '#F7F6F0', sequence: '', min_classes: '', min_months: '' }
    );
    setErr('');
  }

  async function save() {
    setBusy(true);
    setErr('');
    try {
      const payload = {
        name: form.name.trim(),
        color: form.color.trim().toUpperCase(),
        sequence: Number(form.sequence),
        min_classes: Number(form.min_classes),
        min_months: Number(form.min_months),
      };
      if (editing.id) await api.put(`belt_ranks.php?id=${editing.id}`, payload);
      else await api.post('belt_ranks.php', payload);
      setMsg({ kind: 'ok', text: `${payload.name} belt saved.` });
      setEditing(null);
      void load();
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  }

  async function executeRemove(b: any) {
    try {
      await api.del(`belt_ranks.php?id=${b.id}`);
      setMsg({ kind: 'ok', text: `${b.name} belt deleted.` });
      void load();
    } catch (e: any) {
      setMsg({ kind: 'error', text: e.message });
    }
  }

  function remove(b: any) {
    if (Platform.OS === 'web') {
      if (window.confirm(`Delete ${b.name} belt? Fails if any student holds or tested for this belt.`)) {
        void executeRemove(b);
      }
      return;
    }
    Alert.alert(`Delete ${b.name} belt?`, 'Fails if any student holds or tested for this belt.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void executeRemove(b) },
    ]);
  }

  if (!belts) return <Loading />;

  return (
    <View style={styles.container}>
      <View style={styles.head}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Belt Ranks</Text>
          <View style={styles.countPill}>
            <Text style={styles.countText}>{belts.length}</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.btn} onPress={() => openEdit()}>
          <Text style={styles.btnText}>+ Add belt</Text>
        </TouchableOpacity>
      </View>

      <Notice kind={msg.kind} text={msg.text} onDismiss={() => setMsg({ kind: '', text: '' })} />

      {belts.length > 0 ? (
        <View style={styles.ladderCard}>
          <Text style={styles.ladderLabel}>DOJO BELT PROGRESSION</Text>
          <BeltStrip belts={belts} />
        </View>
      ) : null}

      <FlatList
        key={isWideWeb ? 'grid-2' : 'list-1'}
        numColumns={isWideWeb ? 2 : 1}
        columnWrapperStyle={isWideWeb ? styles.gridRow : undefined}
        data={belts}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ paddingBottom: 30 }}
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Text style={styles.empty}>No belt ranks configured yet.</Text>
          </View>
        }
        renderItem={({ item: b }) => {
          const stripeColor = b.color || getBeltColor(b.name);
          return (
            <View style={[styles.card, isWideWeb && styles.gridCard]}>
              <View style={[styles.beltStripe, { backgroundColor: stripeColor }]} />
              <View style={styles.cardBody}>
                <View style={styles.row}>
                  <BeltChip name={b.name} color={b.color} />
                  <View style={styles.seqPill}>
                    <Text style={styles.seq}>Rank #{b.sequence}</Text>
                  </View>
                </View>

                <View style={styles.reqRow}>
                  <View style={styles.reqBox}>
                    <Text style={styles.reqLabel}>Min Classes</Text>
                    <Text style={styles.reqVal}>{b.min_classes}</Text>
                  </View>
                  <View style={styles.reqBox}>
                    <Text style={styles.reqLabel}>Min Months</Text>
                    <Text style={styles.reqVal}>{b.min_months}</Text>
                  </View>
                </View>

                <View style={styles.actions}>
                  <TouchableOpacity style={styles.btnSm} onPress={() => openEdit(b)}>
                    <Text style={styles.btnSmText}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.btnSm, styles.btnDanger]} onPress={() => remove(b)}>
                    <Text style={[styles.btnSmText, { color: COLORS.cinnabar }]}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        }}
      />

      <Modal
        visible={!!editing}
        animationType={Platform.OS === 'web' ? 'fade' : 'slide'}
        transparent={Platform.OS === 'web'}
        onRequestClose={() => setEditing(null)}
      >
        <View style={Platform.OS === 'web' ? styles.webModalBackdrop : styles.modal}>
          <ScrollView
            style={Platform.OS === 'web' ? styles.webModalCard : styles.modal}
            contentContainerStyle={{ padding: 20, paddingBottom: 32 }}
          >
            <Text style={styles.modalTitle}>{editing?.id ? `Edit ${editing.name}` : 'New Belt Rank'}</Text>

            <Text style={styles.label}>Belt name *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Yellow, Green, Black"
              placeholderTextColor={COLORS.muted}
              value={form.name}
              onChangeText={(v) => setForm({ ...form, name: v })}
            />

            <Text style={styles.label}>Belt display color</Text>
            <View style={styles.previewBox}>
              <Text style={styles.previewLabel}>Live Preview</Text>
              <BeltChip name={form.name || 'New Belt'} color={form.color} />
            </View>
            <View style={styles.swatchGrid}>
              {BELT_COLORS.map((c) => {
                const selected = form.color.toUpperCase() === c.hex.toUpperCase();
                return (
                  <TouchableOpacity
                    key={c.hex}
                    style={[styles.swatchBtn, selected && styles.swatchBtnActive]}
                    onPress={() => setForm({ ...form, color: c.hex })}
                  >
                    <View style={[styles.swatchDot, { backgroundColor: c.hex }]} />
                    <Text style={[styles.swatchText, selected && { fontWeight: '800' }]}>{c.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>Sequence (1 = first belt) *</Text>
            <TextInput style={styles.input} keyboardType="numeric" value={form.sequence} onChangeText={(v) => setForm({ ...form, sequence: v })} />

            <Text style={styles.label}>Minimum classes *</Text>
            <TextInput style={styles.input} keyboardType="numeric" value={form.min_classes} onChangeText={(v) => setForm({ ...form, min_classes: v })} />

            <Text style={styles.label}>Minimum months *</Text>
            <TextInput style={styles.input} keyboardType="numeric" value={form.min_months} onChangeText={(v) => setForm({ ...form, min_months: v })} />

            {err ? <Text style={styles.err}>{err}</Text> : null}
            <View style={styles.actions}>
              <TouchableOpacity style={[styles.btn, { flex: 1 }]} onPress={save} disabled={busy}>
                <Text style={styles.btnText}>{busy ? 'Saving...' : 'Save Belt'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnSm} onPress={() => setEditing(null)}>
                <Text style={styles.btnSmText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.mat, padding: 16 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 24, fontWeight: '900', color: COLORS.ink },
  modalTitle: { fontSize: 22, fontWeight: '900', color: COLORS.ink },
  countPill: { backgroundColor: COLORS.ink, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99 },
  countText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  ladderCard: { backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.line, borderRadius: 12, padding: 12, marginBottom: 12, ...SHADOWS.soft },
  ladderLabel: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1.1, color: COLORS.muted, marginBottom: 8 },
  gridRow: { gap: 12 },
  card: { flexDirection: 'row', backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.line, borderRadius: 12, marginBottom: 10, overflow: 'hidden', ...SHADOWS.soft },
  gridCard: { flex: 1, maxWidth: '49.2%' },
  beltStripe: { width: 6 },
  cardBody: { flex: 1, padding: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  seqPill: { backgroundColor: COLORS.mat, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99, borderWidth: 1, borderColor: COLORS.line },
  seq: { fontSize: 11.5, fontWeight: '800', color: COLORS.muted },
  reqRow: { flexDirection: 'row', gap: 8 },
  reqBox: { flex: 1, backgroundColor: COLORS.mat, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7, borderWidth: 1, borderColor: COLORS.line },
  reqLabel: { fontSize: 11, fontWeight: '700', color: COLORS.muted },
  reqVal: { fontSize: 14.5, fontWeight: '800', color: COLORS.ink, marginTop: 1 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  btn: { backgroundColor: COLORS.ink, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  btnSm: { backgroundColor: COLORS.mat, borderWidth: 1, borderColor: COLORS.lineStrong, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 7, justifyContent: 'center' },
  btnSmText: { fontSize: 12.5, fontWeight: '700', color: COLORS.ink },
  btnDanger: { backgroundColor: COLORS.cinnabarTint, borderColor: '#e3c1ba' },
  emptyCard: { backgroundColor: COLORS.floor, borderRadius: 12, padding: 24, borderWidth: 1, borderColor: COLORS.line },
  empty: { textAlign: 'center', color: COLORS.muted, fontSize: 13.5 },
  modal: { flex: 1, backgroundColor: COLORS.mat },
  webModalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  webModalCard: { width: '100%', maxWidth: 520, maxHeight: '88%', backgroundColor: COLORS.mat, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, overflow: 'hidden', ...SHADOWS.card },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.ink, marginTop: 14, marginBottom: 5 },
  input: { backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.lineStrong, borderRadius: 10, padding: 11, color: COLORS.ink, fontSize: 14.5 },
  previewBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.line, borderRadius: 10, padding: 12, marginBottom: 10 },
  previewLabel: { fontSize: 12.5, fontWeight: '700', color: COLORS.muted },
  swatchGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatchBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.lineStrong, borderRadius: 99, paddingHorizontal: 11, paddingVertical: 7 },
swatchBtnActive: { borderColor: COLORS.ink, borderWidth: 2 },
swatchDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 0.5, borderColor: COLORS.lineStrong },
swatchText: { fontSize: 12.5, color: COLORS.ink },
err: { color: COLORS.cinnabar, marginTop: 10, fontWeight: '600' },
});