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
import { api } from '../../api';
import { COLORS, SHADOWS } from '../../theme';
import { Notice, Loading, StatusBadge } from '../../components/UI';
import { useFocusEffect } from 'expo-router';

const PAGE_LIMIT = 15;

const emptyForm = {
  username: '',
  password: '',
  role: 'student' as 'student' | 'head_instructor',
  student_id: '',
};

export default function UsersScreen() {
  const { width } = useWindowDimensions();
  const isWideWeb = Platform.OS === 'web' && width >= 768;

  const [users, setUsers] = useState<any[] | null>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [takenIdsList, setTakenIdsList] = useState<number[]>([]);

  const [roleTab, setRoleTab] = useState<'student' | 'head_instructor'>('student');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [msg, setMsg] = useState({ kind: '', text: '' });
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState(emptyForm);
  const [showPass, setShowPass] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [studentQuery, setStudentQuery] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [uRes, s] = await Promise.all([
        api.list('users.php', { page, limit: PAGE_LIMIT, role: roleTab, search }),
        api.get('students.php'),
      ]);
      const list = Array.isArray(uRes?.data) ? uRes.data : Array.isArray(uRes) ? uRes : [];
      setUsers(list);
      setTotalPages(Math.max(1, uRes?.pagination?.totalPages || 1));
      setTotal(uRes?.pagination?.total ?? list.length);
      setTakenIdsList(
        Array.isArray(uRes?.takenStudentIds)
          ? uRes.takenStudentIds.map(Number)
          : list.filter((u: any) => u.student_id !== null).map((u: any) => Number(u.student_id))
      );
      setStudents(Array.isArray(s) ? s : Array.isArray(s?.data) ? s.data : []);
    } catch (e: any) {
      setMsg({ kind: 'error', text: e.message });
    }
  }, [page, roleTab, search]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  function openCreate() {
    setEditing({});
    setForm({ ...emptyForm, role: roleTab });
    setShowPass(false);
    setStudentQuery('');
    setErr('');
  }

  function openEdit(u: any) {
    setEditing(u);
    setForm({
      username: u.username || '',
      password: '',
      role: u.role || 'student',
      student_id: u.student_id ? String(u.student_id) : '',
    });
    setShowPass(false);
    setErr('');
  }

  async function save() {
    setBusy(true);
    setErr('');
    try {
      if (!form.username.trim()) {
        setErr('Username is required.');
        setBusy(false);
        return;
      }

      if (editing?.id) {
        if (form.password && form.password.length < 8) {
          setErr('New password must be at least 8 characters.');
          setBusy(false);
          return;
        }
        await api.put(`users.php?id=${editing.id}`, {
          username: form.username.trim(),
          password: form.password,
        });
        setMsg({ kind: 'ok', text: `${form.username.trim()} updated.` });
      } else {
        if (form.password.length < 8) {
          setErr('Password must be at least 8 characters.');
          setBusy(false);
          return;
        }
        if (form.role === 'student' && !form.student_id) {
          setErr('Please select which student this account belongs to.');
          setBusy(false);
          return;
        }
        await api.post('users.php', {
          username: form.username.trim(),
          password: form.password,
          role: form.role,
          student_id: form.role === 'student' ? Number(form.student_id) : null,
        });
        setMsg({ kind: 'ok', text: `Account ${form.username.trim()} created.` });
      }

      setEditing(null);
      void load();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function executeRemove(u: any) {
    try {
      await api.del(`users.php?id=${u.id}`);
      setMsg({ kind: 'ok', text: `${u.username} deleted.` });
      if (users && users.length === 1 && page > 1) {
        setPage((p) => p - 1);
      } else {
        void load();
      }
    } catch (e: any) {
      setMsg({ kind: 'error', text: e.message });
    }
  }

  function remove(u: any) {
    if (Platform.OS === 'web') {
      if (
        window.confirm(
          `Delete ${u.username}? They will no longer be able to log in. (Student training records are kept.)`
        )
      ) {
        void executeRemove(u);
      }
      return;
    }

    Alert.alert(
      `Delete ${u.username}?`,
      'They will no longer be able to log in. (Student training records are kept.)',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => void executeRemove(u),
        },
      ]
    );
  }

  if (!users) return <Loading />;

  const takenStudentIds = new Set(takenIdsList);
  const availableStudents = students.filter((s) => !takenStudentIds.has(Number(s.id)));
  const filteredStudents = availableStudents.filter((s) =>
    s.full_name.toLowerCase().includes(studentQuery.trim().toLowerCase())
  );
  const selectedStudent = availableStudents.find(
    (s) => String(s.id) === String(form.student_id)
  );

  return (
    <View style={styles.container}>
      <View style={styles.head}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>User Accounts</Text>
          <View style={styles.countPill}>
            <Text style={styles.countText}>{total}</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.btn} onPress={openCreate}>
          <Text style={styles.btnText}>+ Create account</Text>
        </TouchableOpacity>
      </View>

      <Notice kind={msg.kind} text={msg.text} onDismiss={() => setMsg({ kind: '', text: '' })} />

      <View style={styles.seg}>
        <TouchableOpacity
          style={[styles.segBtn, roleTab === 'student' && styles.segBtnActive]}
          onPress={() => {
            setRoleTab('student');
            setSearch('');
            setPage(1);
          }}
        >
          <Text style={[styles.segText, roleTab === 'student' && { color: '#fff' }]}>
            Student Accounts
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segBtn, roleTab === 'head_instructor' && styles.segBtnActive]}
          onPress={() => {
            setRoleTab('head_instructor');
            setSearch('');
            setPage(1);
          }}
        >
          <Text style={[styles.segText, roleTab === 'head_instructor' && { color: '#fff' }]}>
            Admin Accounts
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchWrap}>
        <TextInput
          style={[styles.searchField, Platform.OS === 'web' && ({ outlineStyle: 'none' } as any)]}
          placeholder={
            roleTab === 'student'
              ? 'Search by student name or username...'
              : 'Search admin username...'
          }
          placeholderTextColor={COLORS.muted}
          value={search}
          onChangeText={(txt) => {
            setSearch(txt);
            setPage(1);
          }}
        />
        {search ? (
          <TouchableOpacity style={styles.clearBtn} onPress={() => { setSearch(''); setPage(1); }}>
            <Text style={styles.clearText}>×</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <FlatList
        key={isWideWeb ? 'grid-2' : 'list-1'}
        numColumns={isWideWeb ? 2 : 1}
        columnWrapperStyle={isWideWeb ? styles.gridRow : undefined}
        data={users}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ paddingBottom: 30 }}
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Text style={styles.empty}>
              {roleTab === 'student' ? 'No student accounts found.' : 'No admin accounts found.'}
            </Text>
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
        renderItem={({ item: u }) => {
          const isAdmin = u.role === 'head_instructor';
          return (
            <View style={[styles.card, isWideWeb && styles.gridCard]}>
              <View style={[styles.roleStripe, { backgroundColor: isAdmin ? COLORS.indigo : COLORS.forest }]} />
              <View style={styles.cardBody}>
                <View style={styles.cardTop}>
                  <Text style={styles.username}>
                    {u.role === 'student' && u.student_name ? u.student_name : u.username}
                  </Text>
                  <StatusBadge status={u.role} />
                </View>
                <Text style={styles.meta}>
                  {u.role === 'student'
                    ? `Username: @${u.username}${u.student_name ? '' : ` · Student #${u.student_id}`}`
                    : `Username: @${u.username} · Full dojo admin access`}
                </Text>
                <View style={styles.actions}>
                  <TouchableOpacity style={styles.btnSm} onPress={() => openEdit(u)}>
                    <Text style={styles.btnSmText}>Update</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.btnSm, styles.btnDanger]} onPress={() => remove(u)}>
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
            <Text style={styles.modalTitle}>
              {editing?.id ? `Update ${editing.username}` : 'Create User Account'}
            </Text>

            <Text style={styles.label}>Username *</Text>
            <TextInput
              style={styles.input}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="e.g. maria_student"
              placeholderTextColor={COLORS.muted}
              value={form.username}
              onChangeText={(v) => setForm({ ...form, username: v })}
            />

            <Text style={styles.label}>
              {editing?.id
                ? 'New password (leave blank to keep current)'
                : 'Password (min 8 characters) *'}
            </Text>
            <View style={styles.passWrap}>
              <TextInput
                style={styles.passInput}
                secureTextEntry={!showPass}
                placeholder="••••••••"
                placeholderTextColor={COLORS.muted}
                value={form.password}
                onChangeText={(v) => setForm({ ...form, password: v })}
              />
              <TouchableOpacity style={styles.eyeBtn} onPress={() => setShowPass((p) => !p)}>
                <Text style={styles.eyeText}>{showPass ? 'Hide' : 'Show'}</Text>
              </TouchableOpacity>
            </View>

            {!editing?.id ? (
              <>
                <Text style={styles.label}>Account role *</Text>
                <View style={styles.pillRow}>
                  <TouchableOpacity
                    style={[styles.pill, form.role === 'student' && styles.pillActive]}
                    onPress={() => setForm({ ...form, role: 'student' })}
                  >
                    <Text style={[styles.pillText, form.role === 'student' && { color: '#fff' }]}>
                      Student
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.pill, form.role === 'head_instructor' && styles.pillActive]}
                    onPress={() => setForm({ ...form, role: 'head_instructor', student_id: '' })}
                  >
                    <Text style={[styles.pillText, form.role === 'head_instructor' && { color: '#fff' }]}>
                      Head Instructor
                    </Text>
                  </TouchableOpacity>
                </View>

                {form.role === 'student' ? (
                  <>
                    <Text style={styles.label}>Link to student *</Text>
                    <TouchableOpacity
                      style={styles.dropdownTrigger}
                      onPress={() => {
                        setStudentQuery('');
                        setPickerOpen(true);
                      }}
                    >
                      <Text style={[styles.dropdownText, !selectedStudent && { color: COLORS.muted }]}>
                        {selectedStudent
                          ? selectedStudent.full_name
                          : availableStudents.length === 0
                          ? 'No unlinked students available'
                          : 'Select a student...'}
                      </Text>
                      <Text style={styles.dropdownArrow}>▼</Text>
                    </TouchableOpacity>
                  </>
                ) : null}
              </>
            ) : null}

            {err ? <Text style={styles.err}>{err}</Text> : null}

            <View style={[styles.actions, { marginTop: 20 }]}>
              <TouchableOpacity style={[styles.btn, { flex: 1 }]} onPress={save} disabled={busy}>
                <Text style={styles.btnText}>{busy ? 'Saving...' : 'Save Account'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnSm} onPress={() => setEditing(null)} disabled={busy}>
                <Text style={styles.btnSmText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>

<Modal visible={pickerOpen} transparent animationType="fade" onRequestClose={() => setPickerOpen(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, Platform.OS === 'web' && { width: '100%', maxWidth: 460, alignSelf: 'center' }]}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>Select a student</Text>
              <TouchableOpacity onPress={() => setPickerOpen(false)}>
                <Text style={styles.closeLink}>Close</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.searchInput}
              placeholder="Search students..."
              placeholderTextColor={COLORS.muted}
              value={studentQuery}
              onChangeText={setStudentQuery}
              autoCapitalize="none"
            />
            <FlatList
              data={filteredStudents}
              keyExtractor={(item) => String(item.id)}
              style={{ maxHeight: 320 }}
              ListEmptyComponent={<Text style={styles.empty}>No students found.</Text>}
              renderItem={({ item: s }) => {
                const active = String(form.student_id) === String(s.id);
                return (
                  <TouchableOpacity
                    style={[styles.optionRow, active && styles.optionRowActive]}
                    onPress={() => {
                      setForm({ ...form, student_id: String(s.id) });
                      setPickerOpen(false);
                    }}
                  >
                    <Text style={[styles.optionText, active && { color: '#fff', fontWeight: '700' }]}>
                      {s.full_name}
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.mat, padding: 16 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 24, fontWeight: '900', color: COLORS.ink },
  modalTitle: { fontSize: 22, fontWeight: '900', color: COLORS.ink },
  countPill: { backgroundColor: COLORS.ink, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99 },
  countText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  seg: { flexDirection: 'row', backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.lineStrong, borderRadius: 99, padding: 3, marginBottom: 10 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 99, alignItems: 'center' },
  segBtnActive: { backgroundColor: COLORS.ink },
  segText: { fontSize: 13, fontWeight: '700', color: COLORS.muted },
  searchWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.lineStrong, borderRadius: 10, marginBottom: 12, paddingRight: 6 },
  searchField: { flex: 1, paddingHorizontal: 12, paddingVertical: 11, color: COLORS.ink, fontSize: 14.5 },
  clearBtn: { paddingHorizontal: 10, paddingVertical: 6 },
  clearText: { fontSize: 18, fontWeight: '700', color: COLORS.muted },
  gridRow: { gap: 12 },
  card: { flexDirection: 'row', backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.line, borderRadius: 12, marginBottom: 10, overflow: 'hidden', ...SHADOWS.soft },
  gridCard: { flex: 1, maxWidth: '49.2%' },
  roleStripe: { width: 6 },
  cardBody: { flex: 1, padding: 14 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  username: { fontSize: 16.5, fontWeight: '800', color: COLORS.ink, flex: 1, paddingRight: 8 },
  meta: { fontSize: 13, color: COLORS.muted, marginBottom: 2 },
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
  webModalCard: { width: '100%', maxWidth: 500, maxHeight: '88%', backgroundColor: COLORS.mat, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, overflow: 'hidden', ...SHADOWS.card },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.ink, marginTop: 14, marginBottom: 6 },
  input: { backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.lineStrong, borderRadius: 10, padding: 11, color: COLORS.ink, fontSize: 14.5 },
  passWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.lineStrong, borderRadius: 10 },
  passInput: { flex: 1, paddingHorizontal: 12, paddingVertical: 11, color: COLORS.ink, fontSize: 14.5 },
  eyeBtn: { paddingHorizontal: 14, paddingVertical: 11 },
  eyeText: { fontSize: 12.5, fontWeight: '700', color: COLORS.muted },
  pillRow: { flexDirection: 'row', gap: 8 },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, borderWidth: 1, borderColor: COLORS.lineStrong, backgroundColor: COLORS.floor },
  pillActive: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  pillText: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
  dropdownTrigger: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.lineStrong, borderRadius: 10, padding: 12 },
  dropdownText: { fontSize: 14, fontWeight: '600', color: COLORS.ink },
  dropdownArrow: { fontSize: 12, color: COLORS.muted },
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