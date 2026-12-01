import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BarChart3, Clock, Download, Dumbbell, Flame, Loader2, Play, TrendingUp } from "lucide-react";
import type { CalendarDayEntry, HistoryItem, SessionDetail, StatsRange, StatsSummary } from "@shared/types";
import { discardSession, getCalendar, getExportSnapshot, getHistory, getHistoryDetail, getStatsSummary } from "../lib/api";
import { formatDurationHuman, formatNumber, monthLabel, shiftMonth } from "../lib/date";
import { backupFilename, downloadJson } from "../lib/download";
import { haptic } from "../lib/sound";
import { toast } from "../lib/toast";
import WorkoutCalendar from "../components/WorkoutCalendar";
import WorkoutHistoryList from "../components/WorkoutHistoryList";
import WorkoutDetailSheet from "../components/WorkoutDetailSheet";

const RANGE_OPTIONS: Array<{ key: StatsRange; label: string }> = [
  { key: "week", label: "This Week" },
  { key: "month", label: "This Month" },
  { key: "all", label: "All Time" },
];

const PAGE_SIZE = 20;

export default function StatsPage() {
  const navigate = useNavigate();

  const [range, setRange] = useState<StatsRange>("week");
  const [summary, setSummary] = useState<StatsSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);

  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  });
  const [calendarDays, setCalendarDays] = useState<CalendarDayEntry[]>([]);
  const [calendarLoading, setCalendarLoading] = useState(true);

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyMoreLoading, setHistoryMoreLoading] = useState(false);

  const [detailItem, setDetailItem] = useState<HistoryItem | null>(null);
  const [detailSession, setDetailSession] = useState<SessionDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(async (next: StatsRange) => {
    setSummaryLoading(true);
    try {
      setSummary(await getStatsSummary(next));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load stats");
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const loadCalendar = useCallback(async (year: number, month: number) => {
    setCalendarLoading(true);
    try {
      const response = await getCalendar(year, month);
      setCalendarDays(response.days);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load the calendar");
    } finally {
      setCalendarLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async (date: string | null, offset: number, append: boolean) => {
    if (append) setHistoryMoreLoading(true);
    else setHistoryLoading(true);

    try {
      const response = await getHistory({ date: date ?? undefined, limit: PAGE_SIZE, offset });
      setHistory((current) => (append ? [...current, ...response.sessions] : response.sessions));
      setHistoryTotal(response.total);
      setHasMore(response.hasMore);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load workout history");
    } finally {
      setHistoryLoading(false);
      setHistoryMoreLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSummary(range);
  }, [range, loadSummary]);

  useEffect(() => {
    void loadCalendar(cursor.year, cursor.month);
  }, [cursor, loadCalendar]);

  useEffect(() => {
    void loadHistory(selectedDate, 0, false);
  }, [selectedDate, loadHistory]);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadSummary(range), loadCalendar(cursor.year, cursor.month), loadHistory(selectedDate, 0, false)]);
  }, [range, cursor, selectedDate, loadSummary, loadCalendar, loadHistory]);

  const openDetail = async (item: HistoryItem) => {
    setDetailItem(item);
    setDetailSession(null);
    setDetailLoading(true);
    setError(null);
    try {
      const { session } = await getHistoryDetail(item.id);
      setDetailSession(session);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load the workout");
    } finally {
      setDetailLoading(false);
    }
  };

  const deleteDetail = async () => {
    if (!detailItem) return;
    setDeleting(true);
    try {
      await discardSession(detailItem.id);
      setDetailItem(null);
      setDetailSession(null);
      await refreshAll();
      toast.success("Workout log deleted");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Could not delete the log";
      setError(message);
      toast.error(message);
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const snapshot = await getExportSnapshot();
      downloadJson(backupFilename(), snapshot);
      haptic(15);
      toast.success("Backup downloaded");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Could not export your data";
      setError(message);
      toast.error(message);
    } finally {
      setExporting(false);
    }
  };

  const isCurrentMonth = useMemo(() => {
    const now = new Date();
    return now.getFullYear() === cursor.year && now.getMonth() + 1 === cursor.month;
  }, [cursor]);

  const tiles = [
    { label: "Workouts", value: summary ? String(summary.workoutsCount) : "—", icon: Dumbbell },
    { label: "Total Duration", value: summary ? formatDurationHuman(summary.totalDurationSec) : "—", icon: Clock },
    { label: "Total Volume", value: summary ? `${formatNumber(summary.totalVolumeKg)} kg` : "—", icon: TrendingUp },
    { label: "Total Reps", value: summary ? formatNumber(summary.totalReps) : "—", icon: Flame },
  ];

  const hasAnyWorkout = (summary?.workoutsCount ?? 0) > 0 || historyTotal > 0 || calendarDays.length > 0;

  return (
    <section className="px-4 pt-safe">
      <header className="flex items-center gap-3 py-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent">
          <BarChart3 size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold leading-tight">Stats</h1>
          <p className="truncate text-xs text-text-muted">
            {summary ? `${summary.streakWeeks} week streak · ${summary.activeDaysThisWeek}/7 active days` : "Your training at a glance"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleExport()}
          disabled={exporting}
          aria-label="Export data as JSON"
          title="Export Data (JSON)"
          className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-text-muted disabled:opacity-60"
        >
          {exporting ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
        </button>
      </header>

      {error && <p className="mb-3 rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-400">{error}</p>}

      <div className="rounded-2xl border border-border-subtle bg-surface-raised p-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Progress</h2>
          {summaryLoading && <Loader2 size={14} className="animate-spin text-text-muted" />}
        </div>

        <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-surface p-1">
          {RANGE_OPTIONS.map((option) => (
            <button
              key={option.key}
              type="button"
              onClick={() => setRange(option.key)}
              aria-pressed={range === option.key}
              className={`min-h-11 rounded-lg text-[11px] font-semibold transition-colors ${
                range === option.key ? "bg-accent text-surface" : "text-text-muted"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {tiles.map((tile) => (
            <div key={tile.label} className="rounded-xl bg-surface p-2.5">
              <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-text-muted">
                <tile.icon size={11} /> {tile.label}
              </p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums">{tile.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-3">
          <div className="grid grid-cols-7 gap-1">
            {(summary?.currentWeekDays ?? []).map((day) => (
              <div key={day.date} className="flex flex-col items-center gap-1">
                <span className="text-[9px] uppercase tracking-wide text-text-muted">{day.label.slice(0, 1)}</span>
                <span
                  className={`flex size-8 items-center justify-center rounded-lg text-[10px] font-semibold tabular-nums ${
                    day.hasWorkout ? "bg-accent/20 text-accent ring-1 ring-accent/40" : "bg-surface text-text-muted/60"
                  }`}
                  title={`${day.date}: ${day.sessionCount} workout(s)`}
                >
                  {day.hasWorkout ? day.sessionCount : "·"}
                </span>
              </div>
            ))}
            {!summary && Array.from({ length: 7 }, (_, index) => <div key={index} className="h-8" />)}
          </div>
        </div>
      </div>

      <div className="mt-3">
        {calendarLoading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-border-subtle bg-surface-raised py-10 text-xs text-text-muted">
            <Loader2 size={14} className="animate-spin" /> Loading calendar…
          </div>
        ) : (
          <WorkoutCalendar
            year={cursor.year}
            month={cursor.month}
            days={calendarDays}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            onChangeMonth={(delta) => setCursor((current) => shiftMonth(current.year, current.month, delta))}
            onToday={() => {
              const now = new Date();
              setCursor({ year: now.getFullYear(), month: now.getMonth() + 1 });
            }}
          />
        )}
        <p className="mt-1 text-center text-[10px] text-text-muted">{monthLabel(cursor.year, cursor.month)}</p>
      </div>

      <div className="mt-4">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-text-muted">
            {selectedDate ? "Workouts on this date" : "Workout History"}
          </h2>
          <span className="text-[11px] text-text-muted">{historyTotal}</span>
        </div>

        <WorkoutHistoryList
          sessions={history}
          loading={historyLoading}
          loadingMore={historyMoreLoading}
          hasMore={hasMore}
          dateFilter={selectedDate}
          onOpen={(item) => void openDetail(item)}
          onLoadMore={() => void loadHistory(selectedDate, history.length, true)}
          onClearDate={() => setSelectedDate(null)}
          emptyState={
            !hasAnyWorkout ? (
              <button
                type="button"
                onClick={() => navigate("/")}
                className="mx-auto flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-surface"
              >
                <Play size={14} /> Start your first workout
              </button>
            ) : (
              <p className="text-xs text-text-muted">Finish a session to fill this feed.</p>
            )
          }
        />
      </div>

      {!hasAnyWorkout && !historyLoading && !isCurrentMonth && (
        <p className="mt-2 text-center text-[10px] text-text-muted">Use the Today shortcut to jump back to this month.</p>
      )}

      <WorkoutDetailSheet
        open={Boolean(detailItem)}
        item={detailItem}
        session={detailSession}
        loading={detailLoading}
        deleting={deleting}
        onClose={() => {
          setDetailItem(null);
          setDetailSession(null);
        }}
        onDelete={() => void deleteDetail()}
      />
    </section>
  );
}
