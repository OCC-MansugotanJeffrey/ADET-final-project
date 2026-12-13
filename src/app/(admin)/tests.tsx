import React, { useState, useCallback } from 'react';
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
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { api } from '../../api';
import { COLORS, SHADOWS, getBeltColor } from '../../theme';
import { Notice, Loading, BeltChip, StatusBadge } from '../../components/UI';
import { useFocusEffect } from 'expo-router';

const PAGE_LIMIT = 15;

function parseYMD(ymd?: string): Date {
  if (ymd && /^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
    const [y, m, d] = ymd.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date();
}

function formatYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function TestsScreen() {
  const { width } = useWindowDimensions();
  const isWideWeb = Platform.OS === 'web' && width >= 768;

  const [tests, setTests] = useState<any[] | null>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [belts, setBelts] = useState<any[]>([]);
  const [pendingIdsList, setPendingIdsList] = useState<number[]>([]);
  const [msg, setMsg] = useState({ kind: '', text: '' });

  const [listSearch, setListSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [open, setOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [studentQuery, setStudentQuery] = useState('');
  const [form, setForm] = useState({ student_id: '', belt_rank_id: '', test_date: '' });
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [tRes, s, b] = await Promise.all([
        api.list('promotion_tests.php', { page, limit: PAGE_LIMIT, search: listSearch }),
        api.get('students.php'),
        api.get('belt_ranks.php'),
      ]);
      const list = Array.isArray(tRes?.data) ? tRes.data : Array.isArray(tRes) ? tRes : [];
      setTests(list);
      setTotalPages(Math.max(1, tRes?.pagination?.totalPages || 1));
      setTotal(tRes?.pagination?.total ?? list.length);
      setPendingIdsList(
        Array.isArray(tRes?.pendingStudentIds)
          ? tRes.pendingStudentIds.map(Number)
          : list.filter((t: any) => t.result === 'pending').map((t: any) => Number(t.student_id))
      );
      setStudents(Array.isArray(s) ? s : Array.isArray(s?.data) ? s.data : []);
      const beltList = Array.isArray(b) ? b : [];
      setBelts([...beltList].sort((a, z) => Number(a.sequence) - Number(z.sequence)));
    } catch (e: any) {
      setMsg({ kind: 'error', text: e.message });
    }
  }, [page, listSearch]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const studentName = (id: number) =>
    students.find((s) => Number(s.id) === Number(id))?.full_name || 'Unknown';
  const beltObj = (id: number) =>
    belts.find((b) => Number(b.id) === Number(id));
  const beltName = (id: number) => beltObj(id)?.name || 'Unknown';

  const pendingStudentIds = new Set(pendingIdsList);

  function selectStudent(st: any) {
    if (pendingStudentIds.has(Number(st.id))) return;

    const currentBelt = belts.find((b) => Number(b.id) === Number(st.current_belt_id));
    const nextBelt = currentBelt
      ? belts.find((b) => Number(b.sequence) === Number(currentBelt.sequence) + 1)
      : null;

    setForm({
      ...form,
      student_id: String(st.id),
      belt_rank_id: nextBelt ? String(nextBelt.id) : form.belt_rank_id,
    });
    setErr('');
    setPickerOpen(false);
  }

  async function schedule() {
    if (!form.student_id || !form.belt_rank_id || !form.test_date) {
      setErr('Please select a student, target belt, and test date.');
      return;
    }
    if (pendingStudentIds.has(Number(form.student_id))) {
      setErr('This student already has a pending promotion test scheduled.');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      await api.post('promotion_tests.php', {
        student_id: Number(form.student_id),
        belt_rank_id: Number(form.belt_rank_id),
        test_date: form.test_date,
      });
      setMsg({ kind: 'ok', text: 'Test scheduled.' });
      setOpen(false);
      void load();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function executeRecordResult(t: any, result: 'pass' | 'fail') {
    try {
      const res = await api.put(`promotion_tests.php?id=${t.id}`, { result });
      setMsg({
        kind: 'ok',
        text: res?.promoted ? `${studentName(t.student_id)} promoted!` : 'Result saved.',
      });
      void load();
    } catch (e: any) {
      setMsg({ kind: 'error', text: e.message });
    }
  }

  function recordResult(t: any, result: 'pass' | 'fail') {
    const promptText =
      result === 'pass'
        ? `Promotes ${studentName(t.student_id)} to ${beltName(t.belt_rank_id)} belt.`
        : 'Record failed test?';

    if (Platform.OS === 'web') {
      if (window.confirm(`Mark as ${result}? ${promptText}`)) {
        void executeRecordResult(t, result);
      }
      return;
    }

    Alert.alert(`Mark as ${result}?`, promptText, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm', onPress: () => void executeRecordResult(t, result) },
    ]);
  }

  if (!tests) return <Loading />;
  const activeStudentIds = new Set(students.map((s) => Number(s.id)));
  const filteredModalStudents = students.filter((s) =>
    s.full_name.toLowerCase().includes(studentQuery.trim().toLowerCase())
  );
  const selectedStudent = students.find(
    (s) => String(s.id) === String(form.student_id)
  );
  const visibleTests = tests.filter((t) => activeStudentIds.has(Number(t.student_id)));

  return (
    <View style={styles.container}>
      <View style={styles.head}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Promotion Tests</Text>
          <View style={styles.countPill}>
            <Text style={styles.countText}>{total}</Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.btn}
          onPress={() => {
            void load();
            setForm({ student_id: '', belt_rank_id: '', test_date: formatYMD(new Date()) });
            setStudentQuery('');
            setShowDatePicker(false);
            setErr('');
            setOpen(true);
          }}
        >
          <Text style={styles.btnText}>+ Schedule</Text>
        </TouchableOpacity>
      </View>

      <Notice kind={msg.kind} text={msg.text} onDismiss={() => setMsg({ kind: '', text: '' })} />

      <View style={styles.searchWrap}>
        <TextInput
          style={[styles.searchField, Platform.OS === 'web' && ({ outlineStyle: 'none' } as any)]}
          placeholder="Search scheduled tests by student name..."
          placeholderTextColor={COLORS.muted}
          value={listSearch}
          onChangeText={(txt) => {
            setListSearch(txt);
            setPage(1);
          }}
        />
        {listSearch ? (
          <TouchableOpacity style={styles.clearBtn} onPress={() => { setListSearch(''); setPage(1); }}>
            <Text style={styles.clearText}>×</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <FlatList
        key={isWideWeb ? 'grid-2' : 'list-1'}
        numColumns={isWideWeb ? 2 : 1}
        columnWrapperStyle={isWideWeb ? styles.gridRow : undefined}
        data={visibleTests}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ paddingBottom: 30 }}
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Text style={styles.empty}>No promotion tests found.</Text>
          </View>
        }
        ListFooterComponent={
          totalPages > 1 ? (
            <View style={styles.pager}>
              <TouchableOpacity
                style={[styles.pageBtn, page <= 1 && styles.pageBtnDisabled]}
                disabled={page <= 1}
                onPress={() => setPage((p) => Math.max(1, p - 1))}
              >
                <Text style={styles.pageBtnText}>Prev</Text>
              </TouchableOpacity>
              <Text style={styles.pageInfo}>
                Page {page} of {totalPages}
              </Text>
              <TouchableOpacity
                style={[styles.pageBtn, page >= totalPages && styles.pageBtnDisabled]}
                disabled={page >= totalPages}
                onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <Text style={styles.pageBtnText}>Next</Text>
              </TouchableOpacity>
            </View>
          ) : undefined
        }
        renderItem={({ item: t }) => {
          const targetBelt = beltObj(t.belt_rank_id);
          const stripeColor = targetBelt?.color || getBeltColor(targetBelt?.name);
          return (
            <View style={[styles.card, isWideWeb && styles.gridCard]}>
              <View style={[styles.beltStripe, { backgroundColor: stripeColor }]} />
              <View style={styles.cardBody}>
                <View style={styles.row}>
                  <Text style={styles.name}>{studentName(t.student_id)}</Text>
                  <StatusBadge status={t.result} />
                </View>
                <View style={styles.targetRow}>
                  <BeltChip name={targetBelt?.name} color={targetBelt?.color} />
                  <Text style={styles.meta}>· Date: {t.test_date}</Text>
                </View>
                {t.result === 'pending' && (
                  <View style={styles.actions}>
                    <TouchableOpacity
                      style={[styles.btnSm, styles.btnPass]}
                      onPress={() => recordResult(t, 'pass')}
                    >
                      <Text style={[styles.btnSmText, { color: COLORS.forest }]}>✓ Pass & Promote</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.btnSm, styles.btnFail]}
                      onPress={() => recordResult(t, 'fail')}
                    >
                      <Text style={[styles.btnSmText, { color: COLORS.cinnabar }]}>✕ Fail</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>
          );
        }}
      />

      <Modal
        visible={open}
        animationType={Platform.OS === 'web' ? 'fade' : 'slide'}
        transparent={Platform.OS === 'web'}
        onRequestClose={() => setOpen(false)}
      >
        <View style={Platform.OS === 'web' ? styles.webModalBackdrop : styles.modal}>
          <ScrollView
            style={Platform.OS === 'web' ? styles.webModalCard : styles.modal}
            contentContainerStyle={{ padding: 20, paddingBottom: 32 }}
          >
            <Text style={styles.modalTitle}>Schedule Promotion Test</Text>
            <Text style={styles.label}>Select student *</Text>
            <TouchableOpacity
              style={styles.dropdownTrigger}
              onPress={() => {
                setStudentQuery('');
                setPickerOpen(true);
              }}
            >
              <Text style={[styles.dropdownText, !selectedStudent && { color: COLORS.muted }]}>
                {selectedStudent
                  ? `${selectedStudent.full_name} (${beltName(selectedStudent.current_belt_id)})`
                  : students.length === 0
                  ? 'No active students available'
                  : 'Search and select a student...'}
              </Text>
              <Text style={styles.dropdownArrow}>▼</Text>
            </TouchableOpacity>

            <Text style={styles.label}>Target belt *</Text>
            <View style={styles.pillRow}>
              {belts.map((b) => {
                const active = form.belt_rank_id === String(b.id);
                return (
                  <TouchableOpacity
                    key={b.id}
                    style={[styles.pill, active && styles.pillActive]}
                    onPress={() => setForm({ ...form, belt_rank_id: String(b.id) })}
                  >
                    <View style={[styles.pillDot, { backgroundColor: b.color || getBeltColor(b.name) }]} />
                    <Text style={[styles.pillText, active && { color: '#fff' }]}>{b.name}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>Test date *</Text>
            {Platform.OS === 'web' ? (
              <input
                type="date"
                value={form.test_date}
                onChange={(e) => setForm({ ...form, test_date: e.target.value })}
                style={webDateStyle}
              />
            ) : (
              <>
                <TouchableOpacity style={styles.dateInput} onPress={() => setShowDatePicker((prev) => !prev)}>
                  <Text style={{ color: form.test_date ? COLORS.ink : COLORS.muted, fontSize: 14, fontWeight: '600' }}>
                    {form.test_date || 'Select test date'}
                  </Text>
                  <Text style={{ fontSize: 14 }}>📅</Text>
                </TouchableOpacity>
                {showDatePicker && (
                  <DateTimePicker
                    value={parseYMD(form.test_date)}
                    mode="date"
                    display="default"
                    onChange={(event: DateTimePickerEvent, selected?: Date) => {
                      if (Platform.OS === 'android') setShowDatePicker(false);
                      if (event.type === 'set' && selected) {
                        setForm({ ...form, test_date: formatYMD(selected) });
                      }
                    }}
                  />
                )}
              </>
            )}

            {err ? <Text style={styles.err}>{err}</Text> : null}
            <View style={[styles.actions, { marginTop: 18 }]}>
              <TouchableOpacity style={[styles.btn, { flex: 1 }]} onPress={schedule} disabled={busy}>
                <Text style={styles.btnText}>{busy ? 'Scheduling...' : 'Schedule Test'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnSm} onPress={() => setOpen(false)}>
                <Text style={styles.btnSmText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>
 <Modal visible={pickerOpen} transparent animationType="fade" onRequestClose={() => setPickerOpen(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, Platform.OS === 'web' && { width: '100%', maxWidth: 480, alignSelf: 'center' }]}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>Select active student</Text>
              <TouchableOpacity onPress={() => setPickerOpen(false)}>
                <Text style={styles.closeLink}>Close</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.searchInput}
              placeholder="Search student by name..."
              placeholderTextColor={COLORS.muted}
              value={studentQuery}
              onChangeText={setStudentQuery}
              autoCapitalize="none"
            />
            <FlatList
              data={filteredModalStudents}
              keyExtractor={(item) => String(item.id)}
              style={{ maxHeight: 320 }}
              ListEmptyComponent={<Text style={styles.empty}>No active students found.</Text>}
              renderItem={({ item: s }) => {
                const active = String(form.student_id) === String(s.id);
                const hasPending = pendingStudentIds.has(Number(s.id));
                return (
                  <TouchableOpacity
                    style={[styles.optionRow, active && styles.optionRowActive, hasPending && styles.optionRowDisabled]}
                    disabled={hasPending}
                    onPress={() => selectStudent(s)}
                  >
                    <Text style={[styles.optionText, active && { color: '#fff', fontWeight: '700' }, hasPending && { color: COLORS.muted }]}>
                      {s.full_name}
                    </Text>
                    <Text style={[styles.optionSub, active && { color: '#e0e0e0' }, hasPending && { color: COLORS.cinnabar, fontWeight: '600' }]}>
                      {hasPending ? 'Already has a pending test scheduled' : `Current: ${beltName(s.current_belt_id)}`}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const webDateStyle: React.CSSProperties = {
  backgroundColor: COLORS.floor,
  border: `1px solid ${COLORS.lineStrong}`,
  borderRadius: 10,
  padding: '11px 12px',
  color: COLORS.ink,
  fontSize: 14.5,
  fontFamily: 'inherit',
  width: '100%',
  boxSizing: 'border-box',
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.mat, padding: 16 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 24, fontWeight: '900', color: COLORS.ink },
  modalTitle: { fontSize: 22, fontWeight: '900', color: COLORS.ink },
  countPill: { backgroundColor: COLORS.ink, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99 },
  countText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  searchWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.lineStrong, borderRadius: 10, marginBottom: 12, paddingRight: 6 },
  searchField: { flex: 1, paddingHorizontal: 12, paddingVertical: 11, color: COLORS.ink, fontSize: 14.5 },
  clearBtn: { paddingHorizontal: 10, paddingVertical: 6 },
  clearText: { fontSize: 18, fontWeight: '700', color: COLORS.muted },
  gridRow: { gap: 12 },
  card: { flexDirection: 'row', backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.line, borderRadius: 12, marginBottom: 10, overflow: 'hidden', ...SHADOWS.soft },
  gridCard: { flex: 1, maxWidth: '49.2%' },
  beltStripe: { width: 6 },
  cardBody: { flex: 1, padding: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  targetRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontSize: 16.5, fontWeight: '800', color: COLORS.ink, flex: 1, paddingRight: 8 },
  meta: { fontSize: 13, color: COLORS.muted, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  btn: { backgroundColor: COLORS.ink, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  btnSm: { backgroundColor: COLORS.mat, borderWidth: 1, borderColor: COLORS.lineStrong, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 7, justifyContent: 'center' },
  btnPass: { backgroundColor: COLORS.forestTint, borderColor: '#cdddcf' },
  btnFail: { backgroundColor: COLORS.cinnabarTint, borderColor: '#e3c1ba' },
  btnSmText: { fontSize: 12.5, fontWeight: '700', color: COLORS.ink },
  pager: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginBottom: 12 },
  pageBtn: { backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.lineStrong, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  pageBtnDisabled: { opacity: 0.4 },
  pageBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
  pageInfo: { fontSize: 13, fontWeight: '600', color: COLORS.muted },
  emptyCard: { backgroundColor: COLORS.floor, borderRadius: 12, padding: 24, borderWidth: 1, borderColor: COLORS.line },
  empty: { textAlign: 'center', color: COLORS.muted, fontSize: 13.5 },
  modal: { flex: 1, backgroundColor: COLORS.mat },
  webModalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  webModalCard: { width: '100%', maxWidth: 520, maxHeight: '88%', backgroundColor: COLORS.mat, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, overflow: 'hidden', ...SHADOWS.card },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.ink, marginTop: 14, marginBottom: 6 },
  dropdownTrigger: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.lineStrong, borderRadius: 10, padding: 12 },
  dropdownText: { fontSize: 14, fontWeight: '600', color: COLORS.ink, flex: 1 },
  dropdownArrow: { fontSize: 12, color: COLORS.muted, marginLeft: 8 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 20 },
  sheet: { backgroundColor: COLORS.floor, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: COLORS.line },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sheetTitle: { fontSize: 17, fontWeight: '800', color: COLORS.ink },
  closeLink: { fontSize: 14, fontWeight: '700', color: COLORS.cinnabar },
  searchInput: { backgroundColor: COLORS.mat, borderWidth: 1, borderColor: COLORS.lineStrong, borderRadius: 8, padding: 10, marginBottom: 10, color: COLORS.ink },
  optionRow: { padding: 12, borderRadius: 8, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.mat, marginBottom: 6 },
  optionRowActive: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  optionRowDisabled: { opacity: 0.55 },
  optionText: { fontSize: 14, color: COLORS.ink },
  optionSub: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  dateInput: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.lineStrong, borderRadius: 10, padding: 12 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 99, borderWidth: 1, borderColor: COLORS.lineStrong, backgroundColor: COLORS.floor },
  pillActive: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  pillDot: { width: 10, height: 10, borderRadius: 5, borderWidth: 0.5, borderColor: COLORS.lineStrong },
  pillText: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
  err: { color: COLORS.cinnabar, marginTop: 10, fontWeight: '600' },
});