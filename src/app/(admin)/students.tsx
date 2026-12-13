import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { api } from '../../api';
import { BeltChip, Loading, Notice, StatusBadge } from '../../components/UI';
import { COLORS, SHADOWS, getBeltColor } from '../../theme';

const PAGE_LIMIT = 15;

const emptyForm = {
  full_name: '',
  birth_date: '',
  belt_start_date: '',
  current_belt_id: '',
  parent_name: '',
  parent_contact: '',
};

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

function formatDisplayDate(ymd?: string): string {
  if (!ymd) return 'No date recorded';
  const clean = String(ymd).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
  const [y, m, d] = clean.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatTime(recordedAt?: string): string {
  if (!recordedAt) return '';
  const match = String(recordedAt).match(/(\d{2}):(\d{2})/);
  if (!match) return '';
  let hour = Number(match[1]);
  const minute = match[2];
  const ampm = hour >= 12 ? 'PM' : 'AM';
  hour = hour % 12 || 12;
  return `${hour}:${minute} ${ampm}`;
}

function formatPhonePH(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 4) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 7)}-${digits.slice(7)}`;
}

export default function StudentsScreen() {
  const { width } = useWindowDimensions();
  const isWideWeb = Platform.OS === 'web' && width >= 768;

  const [students, setStudents] = useState<any[] | null>(null);
  const [belts, setBelts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [msg, setMsg] = useState({ kind: '', text: '' });
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<any>(emptyForm);
  const [showBirthPicker, setShowBirthPicker] = useState(false);
  const [showBeltPicker, setShowBeltPicker] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const [viewing, setViewing] = useState<any>(null);
  const [viewRecords, setViewRecords] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyErr, setHistoryErr] = useState('');

  const load = useCallback(async () => {
    try {
      const [res, b] = await Promise.all([
        api.list('students.php', { page, limit: PAGE_LIMIT, search }),
        api.get('belt_ranks.php'),
      ]);
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setStudents(list);
      setTotalPages(Math.max(1, res?.pagination?.totalPages || 1));
      setTotal(res?.pagination?.total ?? list.length);
      setBelts(Array.isArray(b) ? b : []);
    } catch (e: any) {
      setMsg({ kind: 'error', text: e.message });
    }
  }, [page, search]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  function openEdit(s?: any) {
    setEditing(s || {});
    setForm(
      s
        ? {
            full_name: s.full_name || '',
            birth_date: s.birth_date || '',
            belt_start_date: s.belt_start_date || '',
            current_belt_id: String(s.current_belt_id || ''),
            parent_name: s.parent_name || '',
            parent_contact: s.parent_contact ? formatPhonePH(s.parent_contact) : '',
          }
        : { ...emptyForm }
    );
    setShowBirthPicker(false);
    setShowBeltPicker(false);
    setErr('');
  }

  async function save() {
    setBusy(true);
    setErr('');
    try {
      const cleanName = form.full_name.replace(/\s+/g, ' ').trim();
      if (!cleanName || !form.current_belt_id || !form.belt_start_date) {
        setErr('Full name, belt, and belt start date are required.');
        setBusy(false);
        return;
      }

      const duplicate = (students || []).some(
        (s) =>
          Number(s.id) !== Number(editing?.id || 0) &&
          String(s.full_name || '').replace(/\s+/g, ' ').trim().toLowerCase() ===
            cleanName.toLowerCase()
      );
      if (duplicate) {
        setErr(`Student "${cleanName}" is already enrolled.`);
        setBusy(false);
        return;
      }

      const payload = { ...form, full_name: cleanName };
      if (editing?.id) {
        await api.put(`students.php?id=${editing.id}`, payload);
      } else {
        await api.post('students.php', payload);
      }
      setMsg({ kind: 'ok', text: `${cleanName} saved.` });
      setEditing(null);
      void load();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function executeWithdraw(s: any) {
    try {
      await api.post(`students.php?action=withdraw&id=${s.id}`, {});
      setMsg({ kind: 'ok', text: `${s.full_name} and all their records were deleted.` });
      if (students && students.length === 1 && page > 1) {
        setPage((p) => p - 1);
      } else {
        void load();
      }
    } catch (e: any) {
      setMsg({ kind: 'error', text: e.message });
    }
  }

  function withdraw(s: any) {
    if (Platform.OS === 'web') {
      if (
        window.confirm(
          `Withdraw ${s.full_name}? This deletes their record, attendance history, test results, and login account.`
        )
      ) {
        void executeWithdraw(s);
      }
      return;
    }

    Alert.alert(
      `Withdraw ${s.full_name}?`,
      'This deletes their record, attendance history, test results, and login account.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Withdraw', style: 'destructive', onPress: () => void executeWithdraw(s) },
      ]
    );
  }

  async function openHistory(s: any) {
    setViewing(s);
    setViewRecords([]);
    setHistoryErr('');
    setLoadingHistory(true);
    try {
      const data = await api.get(`attendance.php?student_id=${s.id}`);
      setViewRecords(Array.isArray(data) ? data : []);
    } catch (e: any) {
      setHistoryErr(e.message || 'Failed to load attendance history.');
    } finally {
      setLoadingHistory(false);
    }
  }

  if (!students) return <Loading />;

  const beltById: Record<number, any> = {};
  belts.forEach((b) => {
    beltById[Number(b.id)] = b;
  });
  const presentCount = viewRecords.filter((r) => r.status === 'present').length;


  return (
    <View style={styles.container}>
      <View style={styles.head}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Students</Text>
          <View style={styles.countPill}>
            <Text style={styles.countText}>{total}</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.btn} onPress={() => openEdit()}>
          <Text style={styles.btnText}>+ Add student</Text>
        </TouchableOpacity>
      </View>

      <Notice kind={msg.kind} text={msg.text} onDismiss={() => setMsg({ kind: '', text: '' })} />

      <View style={styles.searchWrap}>
        <TextInput
          style={[styles.searchInput, Platform.OS === 'web' && ({ outlineStyle: 'none' } as any)]}
          placeholder="Search student by name..."
          placeholderTextColor={COLORS.muted}
          value={search}
          onChangeText={(txt) => {
            setSearch(txt);
            setPage(1);
          }}
        />
        {search ? (
          <TouchableOpacity
            style={styles.clearBtn}
            onPress={() => {
              setSearch('');
              setPage(1);
            }}
          >
            <Text style={styles.clearText}>×</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <FlatList
        key={isWideWeb ? 'grid-2' : 'list-1'}
        numColumns={isWideWeb ? 2 : 1}
        columnWrapperStyle={isWideWeb ? styles.gridRow : undefined}
        data={students}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ paddingBottom: 30 }}
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Text style={styles.empty}>No students found.</Text>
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
        renderItem={({ item: s }) => {
          const beltObj = beltById[Number(s.current_belt_id)];
          const stripeColor = beltObj?.color || getBeltColor(beltObj?.name);
          return (
            <View style={[styles.card, isWideWeb && styles.gridCard]}>
              <View style={[styles.beltStripe, { backgroundColor: stripeColor }]} />
              <View style={styles.cardBody}>
                <View style={styles.cardTop}>
                  <TouchableOpacity style={{ flex: 1, paddingRight: 8 }} onPress={() => openHistory(s)}>
                    <Text style={styles.nameLink}>{s.full_name}</Text>
                  </TouchableOpacity>
                  <BeltChip name={beltObj?.name} color={beltObj?.color} />
                </View>
                <Text style={styles.meta}>
                  Belt since: {s.belt_start_date} · Birth: {s.birth_date || '—'}
                </Text>
                {s.parent_contact ? (
                  <Text style={styles.meta}>
                    Guardian: {s.parent_name || ''} {formatPhonePH(s.parent_contact)}
                  </Text>
                ) : null}
                <View style={styles.actions}>
                  <TouchableOpacity style={styles.btnSm} onPress={() => openHistory(s)}>
                    <Text style={styles.btnSmText}>Attendance</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.btnSm} onPress={() => openEdit(s)}>
                    <Text style={styles.btnSmText}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.btnSm, styles.btnDanger]} onPress={() => withdraw(s)}>
                    <Text style={[styles.btnSmText, { color: COLORS.cinnabar }]}>Withdraw</Text>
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
            <Text style={styles.modalTitle}>
              {editing?.id ? `Edit ${editing.full_name}` : 'New Student'}
            </Text>

            <Text style={styles.label}>Full name *</Text>
            <TextInput
              style={styles.input}
              placeholder="Student full name"
              placeholderTextColor={COLORS.muted}
              value={form.full_name}
              onChangeText={(v) => setForm({ ...form, full_name: v })}
            />

            <Text style={styles.label}>Birth date</Text>
            {Platform.OS === 'web' ? (
              <input
                type="date"
                max={formatYMD(new Date())}
                value={form.birth_date}
                onChange={(e) => setForm({ ...form, birth_date: e.target.value })}
                style={webDateStyle}
              />
            ) : (
              <>
                <TouchableOpacity
                  style={styles.dateInput}
                  onPress={() => {
                    setShowBeltPicker(false);
                    setShowBirthPicker((prev) => !prev);
                  }}
                >
                  <Text style={{ color: form.birth_date ? COLORS.ink : COLORS.muted, fontSize: 14, fontWeight: '600' }}>
                    {form.birth_date || 'Select birth date'}
                  </Text>
                  <Text style={{ fontSize: 14 }}>📅</Text>
                </TouchableOpacity>
                {showBirthPicker && (
                  <DateTimePicker
                    value={parseYMD(form.birth_date)}
                    mode="date"
                    display="default"
                    maximumDate={new Date()}
                    onChange={(event: DateTimePickerEvent, selected?: Date) => {
                      if (Platform.OS === 'android') setShowBirthPicker(false);
                      if (event.type === 'set' && selected) {
                        setForm({ ...form, birth_date: formatYMD(selected) });
                      }
                    }}
                  />
                )}
              </>
            )}

            <Text style={styles.label}>Belt start date *</Text>
            {Platform.OS === 'web' ? (
              <input
                type="date"
                value={form.belt_start_date}
                onChange={(e) => setForm({ ...form, belt_start_date: e.target.value })}
                style={webDateStyle}
              />
            ) : (
              <>
                <TouchableOpacity
                  style={styles.dateInput}
                  onPress={() => {
                    setShowBirthPicker(false);
                    setShowBeltPicker((prev) => !prev);
                  }}
                >
                  <Text style={{ color: form.belt_start_date ? COLORS.ink : COLORS.muted, fontSize: 14, fontWeight: '600' }}>
                    {form.belt_start_date || 'Select belt start date'}
                  </Text>
                  <Text style={{ fontSize: 14 }}>📅</Text>
                </TouchableOpacity>
                {showBeltPicker && (
                  <DateTimePicker
                    value={parseYMD(form.belt_start_date)}
                    mode="date"
                    display="default"
                    onChange={(event: DateTimePickerEvent, selected?: Date) => {
                      if (Platform.OS === 'android') setShowBeltPicker(false);
                      if (event.type === 'set' && selected) {
                        setForm({ ...form, belt_start_date: formatYMD(selected) });
                      }
                    }}
                  />
                )}
              </>
            )}


            <Text style={styles.label}>Current belt *</Text>
            <View style={styles.pillRow}>
              {belts.map((b) => {
                const active = String(form.current_belt_id) === String(b.id);
                return (
                  <TouchableOpacity
                    key={b.id}
                    style={[styles.pill, active && styles.pillActive]}
                    onPress={() => setForm({ ...form, current_belt_id: String(b.id) })}
                  >
                    <View style={[styles.pillDot, { backgroundColor: b.color || getBeltColor(b.name) }]} />
                    <Text style={[styles.pillText, active && { color: '#fff' }]}>{b.name}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>Parent/guardian name</Text>
            <TextInput
              style={styles.input}
              placeholder="Optional"
              placeholderTextColor={COLORS.muted}
              value={form.parent_name}
              onChangeText={(v) => setForm({ ...form, parent_name: v })}
            />

            <Text style={styles.label}>Parent/guardian contact</Text>
            <TextInput
              style={styles.input}
              placeholder="0922-233-5084"
              placeholderTextColor={COLORS.muted}
              value={form.parent_contact}
              onChangeText={(v) => setForm({ ...form, parent_contact: formatPhonePH(v) })}
              keyboardType="phone-pad"
              maxLength={13}
            />

            {err ? <Text style={styles.err}>{err}</Text> : null}

            <View style={[styles.actions, { marginTop: 20 }]}>
              <TouchableOpacity style={[styles.btn, { flex: 1 }]} onPress={save} disabled={busy}>
                <Text style={styles.btnText}>{busy ? 'Saving...' : 'Save student'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnSm} onPress={() => setEditing(null)} disabled={busy}>
                <Text style={styles.btnSmText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={!!viewing}
        animationType={Platform.OS === 'web' ? 'fade' : 'slide'}
        transparent={Platform.OS === 'web'}
        onRequestClose={() => setViewing(null)}
      >
        <View style={Platform.OS === 'web' ? styles.webModalBackdrop : styles.modal}>
          <View style={Platform.OS === 'web' ? styles.webModalCard : styles.modal}>
            <View style={styles.histHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>{viewing?.full_name}</Text>
                <Text style={styles.meta}>
                  {presentCount} present out of {viewRecords.length} total classes
                </Text>
              </View>
              <TouchableOpacity style={styles.btnSm} onPress={() => setViewing(null)}>
                <Text style={styles.btnSmText}>Close</Text>
              </TouchableOpacity>
            </View>

            {historyErr ? <Text style={[styles.err, { margin: 20 }]}>{historyErr}</Text> : null}

            {loadingHistory ? (
              <Loading />
            ) : (
              <FlatList
                data={viewRecords}
                keyExtractor={(item, idx) => String(item.id ?? idx)}
                contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
                ListEmptyComponent={
                  <View style={styles.emptyCard}>
                    <Text style={styles.empty}>No attendance records found.</Text>
                  </View>
                }
                renderItem={({ item }) => {
                  const rawDate = item.class_date || item.date || '';
                  return (
                    <View style={styles.historyRow}>
                      <View>
                        <Text style={styles.historyDate}>{formatDisplayDate(rawDate)}</Text>
                        {item.recorded_at ? (
                          <Text style={styles.historyTime}>{formatTime(item.recorded_at)}</Text>
                        ) : null}
                      </View>
                      <StatusBadge status={item.status || 'unknown'} />
                    </View>
                  );
                }}
              />
            )}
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
  searchInput: { flex: 1, paddingHorizontal: 12, paddingVertical: 11, color: COLORS.ink, fontSize: 14.5 },
  clearBtn: { paddingHorizontal: 10, paddingVertical: 6 },
  clearText: { fontSize: 18, fontWeight: '700', color: COLORS.muted },
  gridRow: { gap: 12 },
  card: { flexDirection: 'row', backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.line, borderRadius: 12, marginBottom: 10, overflow: 'hidden', ...SHADOWS.soft },
  gridCard: { flex: 1, maxWidth: '49.2%' },
  beltStripe: { width: 6 },
  cardBody: { flex: 1, padding: 14 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  nameLink: { fontSize: 16.5, fontWeight: '800', color: COLORS.ink },
  meta: { fontSize: 13, color: COLORS.muted, marginBottom: 3 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  btn: { backgroundColor: COLORS.ink, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  btnSm: { backgroundColor: COLORS.mat, borderWidth: 1, borderColor: COLORS.lineStrong, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 7, justifyContent: 'center' },
  btnSmText: { fontSize: 12.5, fontWeight: '700', color: COLORS.ink },
  btnDanger: { backgroundColor: COLORS.cinnabarTint, borderColor: '#e3c1ba' },
  pager: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginBottom: 12 },
  pageBtn: { backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.lineStrong, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  pageBtnDisabled: { opacity: 0.4 },
  pageBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
  pageInfo: { fontSize: 13, fontWeight: '600', color: COLORS.muted },
  emptyCard: { backgroundColor: COLORS.floor, borderRadius: 12, padding: 24, borderWidth: 1, borderColor: COLORS.line },
  empty: { textAlign: 'center', color: COLORS.muted, fontSize: 13.5 },
  modal: { flex: 1, backgroundColor: COLORS.mat },
  webModalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  webModalCard: { width: '100%', maxWidth: 560, maxHeight: '88%', backgroundColor: COLORS.mat, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, overflow: 'hidden', ...SHADOWS.card },
  histHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.line, backgroundColor: COLORS.floor },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.ink, marginTop: 14, marginBottom: 5 },
  input: { backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.lineStrong, borderRadius: 10, padding: 11, color: COLORS.ink, fontSize: 14.5 },
  dateInput: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.lineStrong, borderRadius: 10, padding: 12 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 99, borderWidth: 1, borderColor: COLORS.lineStrong, backgroundColor: COLORS.floor },
  pillActive: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  pillDot: { width: 10, height: 10, borderRadius: 5, borderWidth: 0.5, borderColor: COLORS.lineStrong },
  pillText: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
  historyRow: { backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.line, borderRadius: 10, padding: 14, marginTop: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', ...SHADOWS.soft },
  historyDate: { fontSize: 14.5, fontWeight: '700', color: COLORS.ink },
  historyTime: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  err: { color: COLORS.cinnabar, marginTop: 10, fontWeight: '600' },
});


