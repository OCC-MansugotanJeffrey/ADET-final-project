import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  FlatList,
  Modal,
  Alert,
  Platform,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useFocusEffect } from 'expo-router';
import { api } from '../../api';
import { COLORS, SHADOWS } from '../../theme';
import { Notice, Loading, StatusBadge } from '../../components/UI';

const STATUSES = [
  { value: 'present', label: 'Present', color: COLORS.forest },
  { value: 'absent', label: 'Absent', color: COLORS.cinnabar },
  { value: 'excused', label: 'Excused', color: COLORS.gold },
];

const ROSTER_LIMIT = 10;
const HISTORY_LIMIT = 15;

function formatYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function todayString() {
  return formatYMD(new Date());
}

function yesterdayDate(): Date {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d;
}

function parseYMD(ymd?: string): Date {
  if (ymd && /^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
    const [y, m, d] = ymd.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  return yesterdayDate();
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
export default function AttendanceScreen() {
  const { width } = useWindowDimensions();
  const isWideWeb = Platform.OS === 'web' && width >= 768;

  const [tab, setTab] = useState<'rollcall' | 'history'>('rollcall');
  const [records, setRecords] = useState<any[] | null>(null);
  const [todayRecords, setTodayRecords] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [marks, setMarks] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState({ kind: '', text: '' });
  const [busy, setBusy] = useState(false);

  const [rosterSearch, setRosterSearch] = useState('');
  const [rosterPage, setRosterPage] = useState(1);

  const [histSearch, setHistSearch] = useState('');
  const [histPage, setHistPage] = useState(1);
  const [histTotalPages, setHistTotalPages] = useState(1);
  const [histTotal, setHistTotal] = useState(0);

  const [pastOpen, setPastOpen] = useState(false);
  const [pastDate, setPastDate] = useState(formatYMD(yesterdayDate()));
  const [pastStudentId, setPastStudentId] = useState('all');
  const [pastStatus, setPastStatus] = useState('present');
  const [showPastDatePicker, setShowPastDatePicker] = useState(false);
  const [pastPickerOpen, setPastPickerOpen] = useState(false);
  const [pastStudentQuery, setPastStudentQuery] = useState('');
  const [pastErr, setPastErr] = useState('');
  const [pastBusy, setPastBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const today = todayString();
      const [histRes, todayRes, s] = await Promise.all([
        api.list('attendance.php', { page: histPage, limit: HISTORY_LIMIT, search: histSearch }),
        api.list('attendance.php', { page: 1, limit: 500, class_date: today }),
        api.get('students.php'),
      ]);
      const recs = Array.isArray(histRes?.data) ? histRes.data : Array.isArray(histRes) ? histRes : [];
      const todayList = Array.isArray(todayRes?.data) ? todayRes.data : Array.isArray(todayRes) ? todayRes : [];
      const studs = Array.isArray(s) ? s : Array.isArray(s?.data) ? s.data : [];

      setRecords(recs);
      setTodayRecords(todayList);
      setStudents(studs);
      setHistTotalPages(Math.max(1, histRes?.pagination?.totalPages || 1));
      setHistTotal(histRes?.pagination?.total ?? recs.length);

      const existing: Record<number, string> = {};
      todayList.forEach((a: any) => {
        if (a.class_date === today) existing[a.student_id] = a.status;
      });
      const next: Record<number, string> = {};
      studs.forEach((st: any) => {
        next[st.id] = existing[st.id] || 'present';
      });
      setMarks((prev) => ({ ...next, ...prev }));
    } catch (e: any) {
      setMsg({ kind: 'error', text: e.message });
    }
  }, [histPage, histSearch]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  async function saveToday() {
    if (!records) return;
    setBusy(true);
    try {
      const today = todayString();
      const existing: Record<number, any> = {};
      todayRecords.forEach((a) => {
        if (a.class_date === today) existing[a.student_id] = a;
      });

      await Promise.all(
        students.map(async (st) => {
          const status = marks[st.id] || 'present';
          const rec = existing[st.id];
          if (rec) {
            if (rec.status !== status) {
              await api.put(`attendance.php?id=${rec.id}`, { status });
            }
          } else {
            await api.post('attendance.php', {
              student_id: st.id,
              class_date: today,
              status,
            });
          }
        })
      );
      setMsg({ kind: 'ok', text: `Attendance for ${today} saved.` });
      void load();
    } catch (e: any) {
      setMsg({ kind: 'error', text: e.message });
    } finally {
      setBusy(false);
    }
  }

  function openPastModal() {
    setPastDate(formatYMD(yesterdayDate()));
    setPastStudentId('all');
    setPastStatus('present');
    setShowPastDatePicker(false);
    setPastStudentQuery('');
    setPastErr('');
    setPastOpen(true);
  }

  async function savePastAttendance() {
    if (!pastDate) {
      setPastErr('Please select a past class date.');
      return;
    }
    if (pastDate >= todayString()) {
      setPastErr('Please choose a date before today.');
      return;
    }

    if (pastStudentId !== 'all') {
      const st = students.find((s) => String(s.id) === String(pastStudentId));
      if (!st) {
        setPastErr('Please select a valid student.');
        return;
      }
      if (st.belt_start_date && pastDate < st.belt_start_date) {
        setPastErr(
          `Cannot record attendance on ${pastDate}: ${st.full_name} was not enrolled yet (started ${st.belt_start_date}).`
        );
        return;
      }
    }

    const targets =
      pastStudentId === 'all'
        ? students.filter((st) => !st.belt_start_date || pastDate >= st.belt_start_date)
        : students.filter((st) => String(st.id) === String(pastStudentId));

    if (targets.length === 0) {
      setPastErr(`No students were enrolled on or before ${pastDate}.`);
      return;
    }

    setPastBusy(true);
    setPastErr('');
    try {
      await Promise.all(
        targets.map((st) =>
          api.post('attendance.php', {
            student_id: Number(st.id),
            class_date: pastDate,
            status: pastStatus,
          })
        )
      );
      const skipped = pastStudentId === 'all' ? students.length - targets.length : 0;
      const label =
        pastStudentId === 'all'
          ? `${targets.length} enrolled student(s)${skipped > 0 ? ` (${skipped} not yet enrolled skipped)` : ''}`
          : targets[0].full_name;
      setMsg({
        kind: 'ok',
        text: `Past attendance (${pastStatus}) saved for ${label} on ${pastDate}.`,
      });
      setPastOpen(false);
      setHistPage(1);
      setTab('history');
      void load();
    } catch (e: any) {
      setPastErr(e.message || 'Failed to save past attendance.');
    } finally {
      setPastBusy(false);
    }
  }

  async function executeRemove(a: any) {
    try {
      await api.del(`attendance.php?id=${a.id}`);
      setMsg({ kind: 'ok', text: 'Record deleted.' });
      if (records && records.length === 1 && histPage > 1) {
        setHistPage((p) => p - 1);
      } else {
        void load();
      }
    } catch (e: any) {
      setMsg({ kind: 'error', text: e.message });
    }
  }

  function remove(a: any) {
    if (Platform.OS === 'web') {
      if (window.confirm(`Delete record ${a.class_date} (${a.status})?`)) {
        void executeRemove(a);
      }
      return;
    }
    Alert.alert('Delete record?', `${a.class_date} (${a.status})`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void executeRemove(a) },
    ]);
  }
  if (!records) return <Loading />;

  const studentMap: Record<number, string> = {};
  students.forEach((s) => {
    studentMap[s.id] = s.full_name;
  });

  const presentCnt = students.filter((s) => (marks[s.id] || 'present') === 'present').length;
  const absentCnt = students.filter((s) => marks[s.id] === 'absent').length;
  const excusedCnt = students.filter((s) => marks[s.id] === 'excused').length;

  const filteredRoster = students.filter((st) =>
    st.full_name.toLowerCase().includes(rosterSearch.trim().toLowerCase())
  );
  const rosterTotalPages = Math.max(1, Math.ceil(filteredRoster.length / ROSTER_LIMIT));
  const safeRosterPage = Math.min(rosterPage, rosterTotalPages);
  const paginatedRoster = filteredRoster.slice(
    (safeRosterPage - 1) * ROSTER_LIMIT,
    safeRosterPage * ROSTER_LIMIT
  );

  const visibleRecords = records.filter((a) => Boolean(studentMap[a.student_id]));
  const filteredPastStudents = students.filter((s) =>
    s.full_name.toLowerCase().includes(pastStudentQuery.trim().toLowerCase())
  );
  const selectedPastStudent = students.find(
    (s) => String(s.id) === String(pastStudentId)
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <View style={styles.head}>
        <Text style={styles.title}>Attendance</Text>
        <TouchableOpacity style={styles.headBtn} onPress={openPastModal}>
          <Text style={styles.btnText}>+ Past Attendance</Text>
        </TouchableOpacity>
      </View>

      <Notice kind={msg.kind} text={msg.text} onDismiss={() => setMsg({ kind: '', text: '' })} />

      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'rollcall' && styles.tabBtnActive]}
          onPress={() => setTab('rollcall')}
        >
          <Text style={[styles.tabText, tab === 'rollcall' && styles.tabTextActive]}>
            Today’s Roll Call ({students.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'history' && styles.tabBtnActive]}
          onPress={() => setTab('history')}
        >
          <Text style={[styles.tabText, tab === 'history' && styles.tabTextActive]}>
            History ({histTotal})
          </Text>
        </TouchableOpacity>
      </View>

      {tab === 'rollcall' ? (
        <View style={styles.panel}>
          <View style={styles.panelTop}>
            <View>
              <Text style={styles.panelEyebrow}>DAILY ROLL CALL</Text>
              <Text style={styles.h3}>Today · {todayString()}</Text>
            </View>
            <View style={styles.summaryRow}>
              <View style={[styles.statChip, { backgroundColor: COLORS.forestTint }]}>
                <Text style={[styles.statChipText, { color: COLORS.forest }]}>{presentCnt} P</Text>
              </View>
              <View style={[styles.statChip, { backgroundColor: COLORS.cinnabarTint }]}>
                <Text style={[styles.statChipText, { color: COLORS.cinnabar }]}>{absentCnt} A</Text>
              </View>
              <View style={[styles.statChip, { backgroundColor: COLORS.goldTint }]}>
                <Text style={[styles.statChipText, { color: COLORS.gold }]}>{excusedCnt} E</Text>
              </View>
            </View>
          </View>

          <View style={styles.searchWrap}>
            <TextInput
              style={[styles.searchField, Platform.OS === 'web' && ({ outlineStyle: 'none' } as any)]}
              placeholder="Search student in today's roster..."
              placeholderTextColor={COLORS.muted}
              value={rosterSearch}
              onChangeText={(txt) => {
                setRosterSearch(txt);
                setRosterPage(1);
              }}
            />
            {rosterSearch ? (
              <TouchableOpacity style={styles.clearBtn} onPress={() => { setRosterSearch(''); setRosterPage(1); }}>
                <Text style={styles.clearText}>×</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {paginatedRoster.length === 0 ? (
            <Text style={styles.empty}>No matching students in roster.</Text>
          ) : (
            paginatedRoster.map((st) => (
              <View key={st.id} style={[styles.rosterRow, isWideWeb && styles.rosterRowWide]}>
                <Text style={[styles.rosterName, isWideWeb && { marginBottom: 0, flex: 1 }]}>
                  {st.full_name}
                </Text>
                <View style={[styles.seg, isWideWeb && { width: 320 }]}>
                  {STATUSES.map((s) => {
                    const active = marks[st.id] === s.value;
                    return (
                      <TouchableOpacity
                        key={s.value}
                        style={[styles.segBtn, active && { backgroundColor: s.color }]}
                        onPress={() => setMarks({ ...marks, [st.id]: s.value })}
                      >
                        <Text style={[styles.segText, active && { color: '#fff' }]}>{s.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ))
          )}

          {rosterTotalPages > 1 && (
            <View style={styles.pager}>
              <TouchableOpacity
                style={[styles.pageBtn, safeRosterPage <= 1 && styles.pageBtnDisabled]}
                disabled={safeRosterPage <= 1}
                onPress={() => setRosterPage((p) => Math.max(1, p - 1))}
              >
                <Text style={styles.pageBtnText}>Prev</Text>
              </TouchableOpacity>
              <Text style={styles.pageInfo}>
                Page {safeRosterPage} of {rosterTotalPages} ({filteredRoster.length})
              </Text>
              <TouchableOpacity
                style={[styles.pageBtn, safeRosterPage >= rosterTotalPages && styles.pageBtnDisabled]}
                disabled={safeRosterPage >= rosterTotalPages}
                onPress={() => setRosterPage((p) => Math.min(rosterTotalPages, p + 1))}
              >
                <Text style={styles.pageBtnText}>Next</Text>
              </TouchableOpacity>
            </View>
          )}

          <TouchableOpacity style={styles.btn} onPress={saveToday} disabled={busy}>
            <Text style={styles.btnText}>{busy ? 'Saving...' : 'Save Today’s Attendance'}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View>
          <View style={styles.searchWrap}>
            <TextInput
              style={[styles.searchField, Platform.OS === 'web' && ({ outlineStyle: 'none' } as any)]}
              placeholder="Search history by student name..."
              placeholderTextColor={COLORS.muted}
              value={histSearch}
              onChangeText={(txt) => {
                setHistSearch(txt);
                setHistPage(1);
              }}
            />
            {histSearch ? (
              <TouchableOpacity style={styles.clearBtn} onPress={() => { setHistSearch(''); setHistPage(1); }}>
                <Text style={styles.clearText}>×</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {visibleRecords.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.empty}>No attendance records found.</Text>
            </View>
          ) : (
            <View style={isWideWeb ? styles.histGrid : undefined}>
              {visibleRecords.map((a) => {
                const timeStr = formatTime(a.recorded_at);
                return (
                  <View key={a.id} style={[styles.histCard, isWideWeb && styles.histCardWide]}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={styles.histName}>{studentMap[a.student_id]}</Text>
                      <Text style={styles.histMeta}>
                        {a.class_date}
                        {timeStr ? ` · ${timeStr}` : ''}
                      </Text>
                    </View>
                    <View style={styles.histRight}>
                      <StatusBadge status={a.status} />
                      <TouchableOpacity style={styles.delPill} onPress={() => remove(a)}>
                        <Text style={styles.delText}>Delete</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {histTotalPages > 1 && (
            <View style={styles.pager}>
              <TouchableOpacity
                style={[styles.pageBtn, histPage <= 1 && styles.pageBtnDisabled]}
                disabled={histPage <= 1}
                onPress={() => setHistPage((p) => Math.max(1, p - 1))}
              >
                <Text style={styles.pageBtnText}>Prev</Text>
              </TouchableOpacity>
              <Text style={styles.pageInfo}>
                Page {histPage} of {histTotalPages}
              </Text>
              <TouchableOpacity
                style={[styles.pageBtn, histPage >= histTotalPages && styles.pageBtnDisabled]}
                disabled={histPage >= histTotalPages}
                onPress={() => setHistPage((p) => Math.min(histTotalPages, p + 1))}
              >
                <Text style={styles.pageBtnText}>Next</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      <Modal
        visible={pastOpen}
        animationType={Platform.OS === 'web' ? 'fade' : 'slide'}
        transparent={Platform.OS === 'web'}
        onRequestClose={() => setPastOpen(false)}
      >
        <View style={Platform.OS === 'web' ? styles.webModalBackdrop : styles.modal}>
          <ScrollView
            style={Platform.OS === 'web' ? styles.webModalCard : styles.modal}
            contentContainerStyle={{ padding: 20, paddingBottom: 32 }}
          >
            <Text style={styles.modalTitle}>Add Past Attendance</Text>
            <Text style={styles.modalSub}>Record attendance for a previous class date.</Text>

            <Text style={styles.label}>Class date</Text>
            {Platform.OS === 'web' ? (
              <input
                type="date"
                max={formatYMD(yesterdayDate())}
                value={pastDate}
                onChange={(e) => setPastDate(e.target.value)}
                style={webDateStyle}
              />
            ) : (
              <>
                <TouchableOpacity
                  style={styles.dateInput}
                  onPress={() => setShowPastDatePicker((prev) => !prev)}
                >
                  <Text style={styles.dropdownText}>{pastDate}</Text>
                  <Text style={styles.dropdownArrow}>▾</Text>
                </TouchableOpacity>
                {showPastDatePicker && (
                  <DateTimePicker
                    value={parseYMD(pastDate)}
                    mode="date"
                    display="default"
                    maximumDate={yesterdayDate()}
                    onChange={(event: DateTimePickerEvent, selected?: Date) => {
                      if (Platform.OS === 'android') setShowPastDatePicker(false);
                      if (event.type === 'set' && selected) setPastDate(formatYMD(selected));
                    }}
                  />
                )}
              </>
            )}

            <Text style={styles.label}>Student</Text>
            <TouchableOpacity
              style={styles.dropdownTrigger}
              onPress={() => {
                setPastStudentQuery('');
                setPastPickerOpen(true);
              }}
            >
              <Text style={styles.dropdownText}>
                {selectedPastStudent?.full_name || (pastStudentId === 'all' ? `All Active Students (${students.length})` : 'Select a student')}
              </Text>
              <Text style={styles.dropdownArrow}>▾</Text>
            </TouchableOpacity>

            <Text style={styles.label}>Status</Text>
            <View style={styles.seg}>
              {STATUSES.map((s) => {
                const active = pastStatus === s.value;
                return (
                  <TouchableOpacity
                    key={s.value}
                    style={[styles.segBtn, active && { backgroundColor: s.color }]}
                    onPress={() => setPastStatus(s.value)}
                  >
                    <Text style={[styles.segText, active && { color: '#fff' }]}>{s.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {pastErr ? <Text style={styles.err}>{pastErr}</Text> : null}
            <View style={[styles.actions, { marginTop: 20 }]}>
              <TouchableOpacity
                style={[styles.btn, { flex: 1, marginTop: 0 }]}
                onPress={savePastAttendance}
                disabled={pastBusy}
              >
                <Text style={styles.btnText}>{pastBusy ? 'Saving...' : 'Save Attendance'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.btnSm}
                onPress={() => setPastOpen(false)}
                disabled={pastBusy}
              >
                <Text style={styles.btnSmText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={pastPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPastPickerOpen(false)}
      >
        <View style={styles.backdrop}>
          <View style={[styles.sheet, Platform.OS === 'web' && { width: '100%', maxWidth: 480, alignSelf: 'center' }]}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>Select student(s)</Text>
              <TouchableOpacity onPress={() => setPastPickerOpen(false)}>
                <Text style={styles.closeLink}>Close</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.searchInput}
              placeholder="Search student by name..."
              placeholderTextColor={COLORS.muted}
              value={pastStudentQuery}
              onChangeText={setPastStudentQuery}
              autoCapitalize="none"
            />
            <TouchableOpacity
              style={[styles.optionRow, pastStudentId === 'all' && styles.optionRowActive]}
              onPress={() => {
                setPastStudentId('all');
                setPastPickerOpen(false);
              }}
            >
              <Text
                style={[
                  styles.optionText,
                  { fontWeight: '700' },
                  pastStudentId === 'all' && { color: '#fff' },
                ]}
              >
                All Active Students ({students.length})
              </Text>
            </TouchableOpacity>
            <FlatList
              data={filteredPastStudents}
              keyExtractor={(item) => String(item.id)}
              style={{ maxHeight: 280 }}
              ListEmptyComponent={<Text style={styles.empty}>No matching students.</Text>}
              renderItem={({ item: s }) => {
                const active = String(pastStudentId) === String(s.id);
                const notEnrolledYet = Boolean(s.belt_start_date && pastDate < s.belt_start_date);
                return (
                  <TouchableOpacity
                    style={[
                      styles.optionRow,
                      active && styles.optionRowActive,
                      notEnrolledYet && { opacity: 0.5 },
                    ]}
                    disabled={notEnrolledYet}
                    onPress={() => {
                      setPastStudentId(String(s.id));
                      setPastErr('');
                      setPastPickerOpen(false);
                    }}
                  >
                    <Text style={[styles.optionText, active && { color: '#fff', fontWeight: '700' }]}>
                      {s.full_name}
                    </Text>
                    <Text
                      style={{
                        fontSize: 12,
                        marginTop: 2,
                        color: notEnrolledYet ? COLORS.cinnabar : active ? '#e0e0e0' : COLORS.muted,
                      }}
                    >
                      {notEnrolledYet
                        ? `Not enrolled yet (starts ${s.belt_start_date})`
                        : `Belt start: ${s.belt_start_date || '—'}`}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </ScrollView>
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
  container: { flex: 1, backgroundColor: COLORS.mat },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  title: { fontSize: 24, fontWeight: '900', color: COLORS.ink },
  headBtn: { backgroundColor: COLORS.ink, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 9 },
  tabBar: { flexDirection: 'row', backgroundColor: COLORS.floor, borderRadius: 10, padding: 4, borderWidth: 1, borderColor: COLORS.line, marginBottom: 14 },
  tabBtn: { flex: 1, paddingVertical: 9, borderRadius: 7, alignItems: 'center' },
  tabBtnActive: { backgroundColor: COLORS.ink },
  tabText: { fontSize: 13, fontWeight: '700', color: COLORS.muted },
  tabTextActive: { color: '#fff' },
  panel: { backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.line, borderRadius: 14, padding: 16, ...SHADOWS.soft },
  panelTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 8 },
  panelEyebrow: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1.1, color: COLORS.muted },
  h3: { fontSize: 17, fontWeight: '800', color: COLORS.ink, marginTop: 2 },
  summaryRow: { flexDirection: 'row', gap: 5 },
  statChip: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 99 },
  statChipText: { fontSize: 11.5, fontWeight: '800' },
  searchWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.lineStrong, borderRadius: 10, marginBottom: 10, paddingRight: 6 },
  searchField: { flex: 1, paddingHorizontal: 12, paddingVertical: 10, color: COLORS.ink, fontSize: 14 },
  clearBtn: { paddingHorizontal: 10, paddingVertical: 6 },
  clearText: { fontSize: 18, fontWeight: '700', color: COLORS.muted },
  rosterRow: { paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: COLORS.line },
  rosterRowWide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rosterName: { fontSize: 15, fontWeight: '700', color: COLORS.ink, marginBottom: 7 },
  seg: { flexDirection: 'row', backgroundColor: COLORS.mat, borderRadius: 99, padding: 3, borderWidth: 0.5, borderColor: COLORS.line },
  segBtn: { flex: 1, paddingVertical: 7, borderRadius: 99, alignItems: 'center' },
  segText: { fontSize: 12.5, fontWeight: '700', color: COLORS.muted },
  btn: { backgroundColor: COLORS.ink, padding: 13, borderRadius: 9, alignItems: 'center', marginTop: 14 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 13.5 },
  btnSm: { backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.lineStrong, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 9, justifyContent: 'center' },
  btnSmText: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
  actions: { flexDirection: 'row', gap: 8 },
  histGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  histCard: { backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.line, borderRadius: 11, padding: 13, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', ...SHADOWS.soft },
  histCardWide: { width: '49.2%', marginBottom: 0 },
  histName: { fontSize: 15, fontWeight: '800', color: COLORS.ink },
  histMeta: { fontSize: 12.5, color: COLORS.muted, marginTop: 2 },
  histRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  delPill: { backgroundColor: COLORS.cinnabarTint, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: '#e3c1ba' },
  delText: { color: COLORS.cinnabar, fontWeight: '700', fontSize: 11.5 },
  pager: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, marginBottom: 4 },
  pageBtn: { backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.lineStrong, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  pageBtnDisabled: { opacity: 0.4 },
  pageBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
  pageInfo: { fontSize: 13, fontWeight: '600', color: COLORS.muted },
  emptyCard: { backgroundColor: COLORS.floor, borderRadius: 12, padding: 20, borderWidth: 1, borderColor: COLORS.line },
  empty: { textAlign: 'center', color: COLORS.muted, marginVertical: 12 },
  modal: { flex: 1, backgroundColor: COLORS.mat },
  webModalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  webModalCard: { width: '100%', maxWidth: 520, maxHeight: '88%', backgroundColor: COLORS.mat, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, overflow: 'hidden', ...SHADOWS.card },
  modalTitle: { fontSize: 22, fontWeight: '900', color: COLORS.ink },
  modalSub: { fontSize: 13, color: COLORS.muted, marginTop: 4, marginBottom: 8 },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.ink, marginTop: 14, marginBottom: 6 },
  dateInput: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.lineStrong, borderRadius: 10, padding: 12 },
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
optionText: { fontSize: 14, color: COLORS.ink },
err: { color: COLORS.cinnabar, marginTop: 12, fontWeight: '600' },
});