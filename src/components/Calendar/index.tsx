import { useEffect, useMemo, useState } from 'react';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import type { DailyTodo, HolidayInfo, ScheduleRange } from '../../types';
import { getHolidays } from '../../services/holiday';
import { fmt, getMonthGrid, startTimeOf } from '../../utils/date';
import { getHolidayDisplay } from '../../utils/holidayDisplay';
import { useLocalStorage } from '../../hooks/useLocalStorage';
import { AddTodoModal } from '../AddTodoModal';
import { AddScheduleModal } from '../AddScheduleModal';
import { DayCell } from './DayCell';
import { CalendarHeader } from './CalendarHeader';
import { ScheduleLanes } from './ScheduleLanes';
import { DayPanel } from './DayPanel';
import { layoutSchedules } from './layout';
import type { CalendarProps, ViewMode } from './types';
import './styles/calendar.less';

export type { CalendarProps, IconItem, ScheduleSeg, ViewMode, VisibilityRange } from './types';

const WEEK_HEADERS = ['一', '二', '三', '四', '五', '六', '日'];

export function Calendar({
  todos: initialTodos,
  schedules: initialSchedules,
  onChange,
  onSaveTodo,
  onDeleteTodo,
  onSaveSchedule,
  onDeleteSchedule,
  isPreview,
  icons,
}: CalendarProps) {
  const [cursor, setCursor] = useState<Dayjs>(dayjs());
  const [holidays, setHolidays] = useState<Record<string, HolidayInfo>>({});
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useLocalStorage<ViewMode>(isPreview ? 'calendar_view_preview_mode' : 'calendar_view_mode', isPreview ? 'items' : 'all');
  /** 选中日期（YYYY-MM-DD），默认今天；null 表示未选中（不展示详情面板） */
  const [selectedDate, setSelectedDate] = useState<string | null>(fmt(dayjs()));

  /** 内部自维护的待办（单日）/ 日程（跨天范围）（外部传入的 todos/schedules 仅作为初始化值） */
  const [todos, setTodos] = useState<DailyTodo[]>(initialTodos ?? []);
  const [schedules, setSchedules] = useState<ScheduleRange[]>(initialSchedules ?? []);

  const [todoModal, setTodoModal] = useState<{
    open: boolean;
    editing: DailyTodo | null;
    initialDate?: string;
  }>({ open: false, editing: null });
  const [scheduleModal, setScheduleModal] = useState<{
    open: boolean;
    editing: ScheduleRange | null;
    initialStart?: string;
    initialEnd?: string;
  }>({ open: false, editing: null });

  // 事件处理器：包裹 isPreview 拦截 + 打开内部 Modal
  const handleEditTodo = (t: DailyTodo) => {
    if (isPreview) return;
    setTodoModal({ open: true, editing: t });
  };
  const handleEditSchedule = (s: ScheduleRange) => {
    if (isPreview) return;
    setScheduleModal({ open: true, editing: s });
  };
  const handleAddTodo = (date: string) => {
    if (isPreview) return;
    setTodoModal({ open: true, editing: null, initialDate: date });
  };
  const handleAddSchedule = (date: string) => {
    if (isPreview) return;
    setScheduleModal({ open: true, editing: null, initialStart: date, initialEnd: dayjs(date).add(1, 'day').format('YYYY-MM-DD') });
  };

  /** 统一的修改提交点：更新内部 todos/schedules 并通知外部 */
  const commit = (nextTodos: DailyTodo[], nextSchedules: ScheduleRange[]) => {
    setTodos(nextTodos);
    setSchedules(nextSchedules);
    onChange?.(nextTodos, nextSchedules);
  };

  /** 保存（新增或编辑）待办：按 id 是否存在决定 upsert */
  const commitSaveTodo = (t: DailyTodo) => {
    const next = todos.some((x) => x.id === t.id)
      ? todos.map((x) => (x.id === t.id ? t : x))
      : [...todos, t];
    commit(next, schedules);
    onSaveTodo?.(t);
  };

  const commitDeleteTodo = (id: string) => {
    const next = todos.filter((x) => x.id !== id);
    commit(next, schedules);
    onDeleteTodo?.(id);
  };

  /** 保存（新增或编辑）日程：按 id 是否存在决定 upsert */
  const commitSaveSchedule = (s: ScheduleRange) => {
    const next = schedules.some((x) => x.id === s.id)
      ? schedules.map((x) => (x.id === s.id ? s : x))
      : [...schedules, s];
    commit(todos, next);
    onSaveSchedule?.(s);
  };

  const commitDeleteSchedule = (id: string) => {
    const next = schedules.filter((x) => x.id !== id);
    commit(todos, next);
    onDeleteSchedule?.(id);
  };

  const year = cursor.year();
  const month = cursor.month();

  // 切换展示的年份时重新加载节假日（服务内部按年永久缓存）
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getHolidays(year)
      .then((data) => {
        if (!cancelled) setHolidays(data);
      })
      .catch(() => {
        if (!cancelled) setHolidays({});
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [year]);

  const grid = useMemo(() => getMonthGrid(year, month), [year, month]);

  // 计算每日节假日展示数据（"节日名/休/班"文案在 DayCell 渲染层推导）
  const holidayDisplay = useMemo(() => getHolidayDisplay(holidays), [holidays]);

  const todosByDate = useMemo(() => {
    const map: Record<string, DailyTodo[]> = {};
    todos?.forEach((t) => {
      (map[t.date] ??= []).push(t);
    });
    // 同一天内按开始时间升序（缺省时间为 00:00，排在最前）
    Object.values(map).forEach((list) =>
      list.sort((a, b) => startTimeOf(a).localeCompare(startTimeOf(b))),
    );
    return map;
  }, [todos]);

  const weeks = useMemo(() => {
    const rows: (typeof grid)[] = [];
    for (let i = 0; i < grid.length; i += 7) rows.push(grid.slice(i, i + 7));
    return rows;
  }, [grid]);

  // 按周独立分配泳道，确保每周 lane 从 0 开始
  const { scheduleSegs, scheduleLanesByDate, scheduleOverflowByDate } = useMemo(
    () => layoutSchedules(schedules, grid),
    [schedules, grid],
  );

  const todayStr = fmt(dayjs());

  // 日期字符串 -> 月网格内索引（用于定位待办/日程所在周行）
  const dateIndexOf = useMemo(() => {
    const map: Record<string, number> = {};
    grid.forEach((g, i) => {
      map[fmt(g.date)] = i;
    });
    return map;
  }, [grid]);

  // 切换月份后，若选中日已不在展示的网格中，自动重置为今天在该月（否则该月 1 号）
  const monthFirst = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  useEffect(() => {
    if (!selectedDate || dateIndexOf[selectedDate] !== undefined) return;
    const t = todayStr;
    setSelectedDate(dateIndexOf[t] !== undefined && t.startsWith(monthFirst.slice(0, 8)) ? t : monthFirst);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month]);

  const toggleSelect = (d: string) => {
    setSelectedDate(d);
  };

  /** 日历=纯日历（仅圆点标识）；事项=日历 + 日程横条与待办 */
  const showItems = viewMode === 'items';

  /** 每个日期是否存在日程（纯日历模式下用于圆点标识） */
  const scheduleDates = useMemo(() => {
    const set = new Set<string>();
    if (!Array.isArray(schedules)) return set;
    schedules.forEach((s) => {
      if (!s || !s.start || !s.end) return;
      grid.forEach((g) => {
        const ds = fmt(g.date);
        if (s.start <= ds && ds <= s.end) set.add(ds);
      });
    });
    return set;
  }, [schedules, grid]);

  const selectedSchedules = useMemo(
    () => (selectedDate ? schedules.filter((s) => s.start <= selectedDate && selectedDate <= s.end) : []),
    [schedules, selectedDate],
  );

  return (
    <div className="calendar-container">
      <div className="calendar">
        <CalendarHeader
          isPreview={isPreview}
          year={year}
          month={month}
          viewMode={viewMode}
          loading={loading}
          onViewModeChange={setViewMode}
          onToday={() => setCursor(dayjs())}
          onPrevMonth={() => setCursor(cursor.subtract(1, 'month'))}
          onNextMonth={() => setCursor(cursor.add(1, 'month'))}
        />
        <div className="week-row">
          {WEEK_HEADERS.map((w) => (
            <div key={w} className="week-cell">
              {w}
            </div>
          ))}
        </div>
        <div className={`day-grid${showItems ? '' : ' day-grid-pure'}`}>
          {weeks.map((week, weekRow) => (
            <div key={weekRow} className="day-week">
              {week.map(({ date, inMonth }) => {
                const dateStr = fmt(date);
                const dow = date.day();
                const isWeekend = dow === 0 || dow === 6;
                return (
                  <DayCell
                    key={dateStr}
                    dateStr={dateStr}
                    day={date.date()}
                    inMonth={inMonth}
                    isToday={dateStr === todayStr}
                    isWeekend={isWeekend}
                    holiday={holidayDisplay[dateStr]}
                    scheduleLanes={showItems ? scheduleLanesByDate[dateStr] ?? 0 : 0}
                    scheduleOverflow={showItems ? scheduleOverflowByDate[dateStr] ?? 0 : 0}
                    todos={todosByDate[dateStr] ?? []}
                    showItems={showItems}
                    hasSchedule={scheduleDates.has(dateStr)}
                    onEditTodo={handleEditTodo}
                    onEditSchedule={handleEditSchedule}
                    icons={icons}
                    selected={selectedDate === dateStr}
                    onSelect={toggleSelect}
                  />
                );
              })}
              {showItems && (
                <ScheduleLanes
                  segs={scheduleSegs.filter((s) => s.weekRow === weekRow)}
                  onEditSchedule={handleEditSchedule}
                />
              )}
            </div>
          ))}
        </div>
      </div>
      {selectedDate && (
        <DayPanel
          dateStr={selectedDate}
          holiday={holidayDisplay[selectedDate]}
          schedules={selectedSchedules}
          todos={todosByDate[selectedDate] ?? []}
          onEditSchedule={handleEditSchedule}
          onEditTodo={handleEditTodo}
          onAddSchedule={() => handleAddSchedule(selectedDate)}
          onAddTodo={() => handleAddTodo(selectedDate)}
          isPreview={isPreview}
          icons={icons}
        />
      )}
      <AddTodoModal
        open={todoModal.open}
        editing={todoModal.editing}
        initialDate={todoModal.initialDate}
        icons={icons || []}
        onClose={() => setTodoModal({ open: false, editing: null })}
        onSave={commitSaveTodo}
        onDelete={commitDeleteTodo}
      />
      <AddScheduleModal
        open={scheduleModal.open}
        editing={scheduleModal.editing}
        initialStart={scheduleModal.initialStart}
        initialEnd={scheduleModal.initialEnd}
        onClose={() => setScheduleModal({ open: false, editing: null })}
        onSave={commitSaveSchedule}
        onDelete={commitDeleteSchedule}
      />
    </div>
  );
}