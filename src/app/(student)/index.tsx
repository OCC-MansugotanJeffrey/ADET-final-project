import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { api } from '../../api';
import { BeltChip, BeltStrip, Loading, StatusBadge } from '../../components/UI';
import { COLORS, SHADOWS, getBeltColor } from '../../theme';

const ATTENDANCE_LIMIT = 10;

function monthsBetween(startStr: string) {
  if (!startStr) return 0;
  const start = new Date(`${startStr}T00:00:00`);
  const diffDays = Math.floor((Date.now() - start.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, Math.floor(diffDays / 30));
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

export default function StudentRecordScreen() {
  const { width } = useWindowDimensions();
  const isWideWeb = Platform.OS === 'web' && width >= 768;

  const [user, setUser] = useState<any>(null);
  const [student, setStudent] = useState<any>(null);
  const [belts, setBelts] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [attPage, setAttPage] = useState(1);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem('user');
      if (!raw) return;
      const u = JSON.parse(raw);
      setUser(u);

      if (!u?.student_id) {
        setErr('Your login is not linked to a student record. Ask your instructor.');
        setLoading(false);
        return;
      }

      const [st, b, att] = await Promise.all([
        api.get(`students.php?student_id=${u.student_id}`),
        api.get('belt_ranks.php'),
        api.get(`attendance.php?student_id=${u.student_id}`),
      ]);

      setStudent(st);
      setBelts(Array.isArray(b) ? b : []);
      setAttendance(Array.isArray(att) ? att : []);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  if (loading) return <Loading />;

  const sortedBelts = [...belts].sort((a, b) => a.sequence - b.sequence);
  const currentBelt = sortedBelts.find(
    (b) => Number(b.id) === Number(student?.current_belt_id)
  );
  const nextBelt = currentBelt
    ? sortedBelts.find((b) => Number(b.sequence) === Number(currentBelt.sequence) + 1)
    : null;

  const presentClasses = attendance.filter(
    (a) =>
      a.status === 'present' &&
      student?.belt_start_date &&
      a.class_date >= student.belt_start_date
  ).length;

  const totalPresent = attendance.filter((a) => a.status === 'present').length;
  const totalAbsent = attendance.filter((a) => a.status === 'absent').length;
  const totalExcused = attendance.filter((a) => a.status === 'excused').length;

  const monthsAtBelt = monthsBetween(student?.belt_start_date);
  const reqClasses = nextBelt ? Number(nextBelt.min_classes) : 0;
  const reqMonths = nextBelt ? Number(nextBelt.min_months) : 0;
  const eligible =
    !!nextBelt && presentClasses >= reqClasses && monthsAtBelt >= reqMonths;

  const classPct = reqClasses > 0 ? Math.min(100, Math.round((presentClasses / reqClasses) * 100)) : 100;
  const monthPct = reqMonths > 0 ? Math.min(100, Math.round((monthsAtBelt / reqMonths) * 100)) : 100;
  const activeBeltColor = currentBelt?.color || getBeltColor(currentBelt?.name);

  const attTotalPages = Math.max(1, Math.ceil(attendance.length / ATTENDANCE_LIMIT));
  const safeAttPage = Math.min(attPage, attTotalPages);
  const paginatedAttendance = attendance.slice(
    (safeAttPage - 1) * ATTENDANCE_LIMIT,
    safeAttPage * ATTENDANCE_LIMIT
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.scrollBody,
        Platform.OS === 'web' && styles.webShell,
      ]}
    >
      <View style={styles.headerRow}>
        <Text style={styles.title}>My Record</Text>
        <Text style={styles.subHeader}>Student Portal</Text>
      </View>

      {err ? (
        <View style={styles.errCard}>
          <Text style={styles.errText}>{err}</Text>
        </View>
      ) : null}

      {student ? (
        <>
          <View style={isWideWeb ? styles.topGrid : undefined}>
            <View style={[styles.heroCard, isWideWeb && styles.gridColCard]}>
              <View style={[styles.beltAccentBar, { backgroundColor: activeBeltColor }]} />
              <View style={styles.rowBetween}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={styles.heroLabel}>DOJO MEMBER</Text>
                  <Text style={styles.name}>{student.full_name}</Text>
                </View>
                <BeltChip name={currentBelt?.name} color={currentBelt?.color} />
              </View>

              <View style={{ marginTop: 12, marginBottom: 14 }}>
                <BeltStrip belts={sortedBelts} currentBelt={currentBelt} nextBelt={nextBelt} />
              </View>

              <View style={styles.pillRow}>
                <View style={styles.infoPill}>
                  <Text style={styles.infoPillLabel}>Belt Since</Text>
                  <Text style={styles.infoPillVal}>{student.belt_start_date || '—'}</Text>
                </View>
                <View style={styles.infoPill}>
                  <Text style={styles.infoPillLabel}>Username</Text>
                  <Text style={styles.infoPillVal}>{user?.username || '—'}</Text>
                </View>
              </View>
            </View>

            <View style={[styles.card, isWideWeb && styles.gridColCard]}>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionTitle}>Promotion Eligibility</Text>
                <View style={[styles.badge, eligible ? styles.badgeOk : styles.badgePending]}>
                  <Text style={[styles.badgeText, { color: eligible ? COLORS.forest : COLORS.gold }]}>
                    {!nextBelt ? 'Highest rank' : eligible ? 'Eligible to test' : 'In progress'}
                  </Text>
                </View>
              </View>

              {nextBelt ? (
                <>
                  <Text style={styles.nextTarget}>Target Rank: {nextBelt.name}</Text>

                  <View style={styles.progBlock}>
                    <View style={styles.progHead}>
                      <Text style={styles.progLabel}>Classes Attended</Text>
                      <Text style={styles.progVal}>{presentClasses} / {reqClasses}</Text>
                    </View>
                    <View style={styles.track}>
                      <View style={[styles.fill, { width: `${classPct}%` }]} />
                    </View>
                  </View>

                  <View style={styles.progBlock}>
                    <View style={styles.progHead}>
                      <Text style={styles.progLabel}>Months at Current Belt</Text>
                      <Text style={styles.progVal}>{monthsAtBelt} / {reqMonths}</Text>
                    </View>
                    <View style={styles.track}>
                      <View style={[styles.fill, { width: `${monthPct}%` }]} />
                    </View>
                  </View>

                  <View style={[styles.hintBox, eligible && styles.hintBoxOk]}>
                    <Text style={[styles.hint, eligible && { color: COLORS.forest, fontWeight: '700' }]}>
                      {eligible
                        ? 'Ready! Ask your instructor to schedule your promotion test.'
                        : `Needs ${Math.max(0, reqClasses - presentClasses)} more class(es) and ${Math.max(0, reqMonths - monthsAtBelt)} more month(s).`}
                    </Text>
                  </View>
                </>
              ) : (
                <Text style={styles.meta}>You have reached the highest belt rank.</Text>
              )}
            </View>
          </View>

          <View style={styles.sectionHeadRow}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>Attendance History</Text>
              <View style={styles.countPill}>
                <Text style={styles.countText}>{attendance.length}</Text>
              </View>
            </View>
            <View style={styles.statSummaryRow}>
              <View style={[styles.statChip, { backgroundColor: COLORS.forestTint }]}>
                <Text style={[styles.statChipText, { color: COLORS.forest }]}>{totalPresent} P</Text>
              </View>
              <View style={[styles.statChip, { backgroundColor: COLORS.cinnabarTint }]}>
                <Text style={[styles.statChipText, { color: COLORS.cinnabar }]}>{totalAbsent} A</Text>
              </View>
              <View style={[styles.statChip, { backgroundColor: COLORS.goldTint }]}>
                <Text style={[styles.statChipText, { color: COLORS.gold }]}>{totalExcused} E</Text>
              </View>
            </View>
          </View>

          {paginatedAttendance.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.empty}>No attendance records yet.</Text>
            </View>
          ) : (
            <View style={isWideWeb ? styles.attGrid : undefined}>
              {paginatedAttendance.map((item) => {
                const timeStr = formatTime(item.recorded_at);
                return (
                  <View
                    key={String(item.id)}
                    style={[styles.attRow, isWideWeb && styles.attRowGrid]}
                  >
                    <View>
                      <Text style={styles.attDate}>{item.class_date}</Text>
                      {timeStr ? <Text style={styles.attTime}>Recorded at {timeStr}</Text> : null}
                    </View>
                    <StatusBadge status={item.status} />
                  </View>
                );
              })}
            </View>
          )}

          {attTotalPages > 1 && (
            <View style={styles.pager}>
              <TouchableOpacity
                style={[styles.pageBtn, safeAttPage <= 1 && styles.pageBtnDisabled]}
                disabled={safeAttPage <= 1}
                onPress={() => setAttPage((p) => Math.max(1, p - 1))}
              >
                <Text style={styles.pageBtnText}>Prev</Text>
              </TouchableOpacity>
              <Text style={styles.pageInfo}>
                Page {safeAttPage} of {attTotalPages}
              </Text>
              <TouchableOpacity
                style={[styles.pageBtn, safeAttPage >= attTotalPages && styles.pageBtnDisabled]}
                disabled={safeAttPage >= attTotalPages}
                onPress={() => setAttPage((p) => Math.min(attTotalPages, p + 1))}
              >
                <Text style={styles.pageBtnText}>Next</Text>
              </TouchableOpacity>
            </View>
          )}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.mat },
  scrollBody: { padding: 16, paddingBottom: 40 },
  webShell: { width: '100%', maxWidth: 960, alignSelf: 'center', paddingTop: 24, paddingHorizontal: 24 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 14 },
  title: { fontSize: 24, fontWeight: '900', color: COLORS.ink, letterSpacing: 0.3 },
  subHeader: { fontSize: 12.5, fontWeight: '700', color: COLORS.muted },
  errCard: { backgroundColor: COLORS.cinnabarTint, borderWidth: 1, borderColor: '#d8b6af', borderRadius: 12, padding: 14, marginBottom: 12 },
  errText: { color: COLORS.cinnabar, fontWeight: '600', fontSize: 13.5 },
  topGrid: { flexDirection: 'row', gap: 16, alignItems: 'stretch', marginBottom: 18 },
  gridColCard: { flex: 1, marginBottom: 0, justifyContent: 'space-between' },
  heroCard: { backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.line, borderRadius: 16, padding: 18, marginBottom: 14, overflow: 'hidden', ...SHADOWS.card },
  beltAccentBar: { position: 'absolute', top: 0, left: 0, right: 0, height: 6 },
  heroLabel: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1.2, color: COLORS.muted, marginTop: 4 },
  name: { fontSize: 20, fontWeight: '900', color: COLORS.ink, marginTop: 2 },
  pillRow: { flexDirection: 'row', gap: 10 },
  infoPill: { flex: 1, backgroundColor: COLORS.mat, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: COLORS.line },
  infoPillLabel: { fontSize: 11, fontWeight: '700', color: COLORS.muted },
  infoPillVal: { fontSize: 13.5, fontWeight: '800', color: COLORS.ink, marginTop: 2 },
  card: { backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.line, borderRadius: 14, padding: 16, marginBottom: 16, ...SHADOWS.soft },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionHeadRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 8 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 16.5, fontWeight: '800', color: COLORS.ink },
  countPill: { backgroundColor: COLORS.ink, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99 },
  countText: { color: '#fff', fontSize: 11.5, fontWeight: '800' },
  statSummaryRow: { flexDirection: 'row', gap: 5 },
  statChip: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 99 },
  statChipText: { fontSize: 11.5, fontWeight: '800' },
  nextTarget: { fontSize: 13.5, fontWeight: '700', color: COLORS.muted, marginTop: 6, marginBottom: 12 },
  progBlock: { marginBottom: 12 },
  progHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  progLabel: { fontSize: 13, fontWeight: '600', color: COLORS.ink },
  progVal: { fontSize: 13, fontWeight: '800', color: COLORS.ink },
  track: { height: 8, backgroundColor: COLORS.mat, borderRadius: 99, overflow: 'hidden', borderWidth: 0.5, borderColor: COLORS.lineStrong },
  fill: { height: '100%', backgroundColor: COLORS.forest, borderRadius: 99 },
  hintBox: { backgroundColor: COLORS.mat, borderRadius: 10, padding: 10, marginTop: 4 },
  hintBoxOk: { backgroundColor: COLORS.forestTint, borderWidth: 1, borderColor: '#cdddcf' },
  hint: { fontSize: 12.5, color: COLORS.muted, lineHeight: 18 },
  meta: { fontSize: 13, color: COLORS.muted, marginTop: 6 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  badgeOk: { backgroundColor: COLORS.forestTint },
  badgePending: { backgroundColor: COLORS.goldTint },
  badgeText: { fontSize: 12, fontWeight: '700' },
  attGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  attRow: { backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.line, borderRadius: 10, padding: 13, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', ...SHADOWS.soft },
  attRowGrid: { width: '49.2%', marginBottom: 0 },
  attDate: { fontSize: 14, fontWeight: '700', color: COLORS.ink },
  attTime: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  pager: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, marginBottom: 12 },
  pageBtn: { backgroundColor: COLORS.floor, borderWidth: 1, borderColor: COLORS.lineStrong, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  pageBtnDisabled: { opacity: 0.4 },
  pageBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
  pageInfo: { fontSize: 13, fontWeight: '600', color: COLORS.muted },
  emptyCard: { backgroundColor: COLORS.floor, borderRadius: 12, padding: 20, borderWidth: 1, borderColor: COLORS.line },
  empty: { textAlign: 'center', color: COLORS.muted, fontSize: 13.5 },
});

