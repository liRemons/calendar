import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Empty } from 'antd';
import dayjs from 'dayjs';
// 显式带 .js 后缀：本包输出为 ESM，严格解析下请求必须完整指定扩展名
import 'dayjs/locale/zh-cn.js';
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
import type { CalendarProps, ScheduleSeg, ViewMode } from './types';
import './styles/calendar.less';

// 日期/时间面板的月份与星期名取自 dayjs 全局 locale，宿主未引入中文语言包时会显示 Dec / Su 等英文，
// 这里显式注册中文（与既有站点中文界面一致）。
dayjs.locale('zh-cn');

export type { CalendarProps, IconItem, ScheduleSeg, ViewMode, VisibilityRange } from './types';

const WEEK_HEADERS = ['一', '二', '三', '四', '五', '六', '日'];
const EMPTY_TODOS: DailyTodo[] = [];
const EMPTY_SEGS: ScheduleSeg[] = [];
const EMPTY_ICONS: NonNullable<CalendarProps['icons']> = [];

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
  onMonthChange,
  dataLoading,
  initialMonth,
}: CalendarProps) {
  const [cursor, setCursor] = useState<Dayjs>(() => {
    const d = initialMonth ? dayjs(`${initialMonth}-01`) : dayjs();
    return d.isValid() ? d : dayjs();
  });
  const [holidays, setHolidays] = useState<Record<string, HolidayInfo>>({});
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useLocalStorage<ViewMode>(isPreview ? 'calendar_view_preview_mode' : 'calendar_view_mode', isPreview ? 'items' : 'all');
  /** 选中日期（YYYY-MM-DD），默认今天；null 表示未选中（不展示详情面板） */
  const [selectedDate, setSelectedDate] = useState<string | null>(fmt(dayjs()));

  /** 内部自维护的待办（单日）/ 日程（跨天范围）
   * 外部传入的 todos/schedules 仍作为响应式变量：内容真正变化时同步进来（编辑态 / 预览态都生效）；
   * 仅因父组件重渲染而传入同内容的新数组不会覆盖组件内部尚未回写的编辑状态 */
  const [todos, setTodos] = useState<DailyTodo[]>(initialTodos ?? []);
  const [schedules, setSchedules] = useState<ScheduleRange[]>(initialSchedules ?? []);

  // 记录最近一次见到的外部变量内容（按 JSON 比较，避免父组件每次 render 新建同内容数组导致误重置）
  const externalTodosRef = useRef<string>(JSON.stringify(initialTodos ?? []));
  const externalSchedulesRef = useRef<string>(JSON.stringify(initialSchedules ?? []));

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

  // 外部传入的 todos / schedules 变化时同步到内部状态（编辑态与预览态通用）
  // 只有外部内容真的变了才覆盖；内部 onChange 回写父组件后新旧内容一致，不会触发额外重置
  useEffect(() => {
    const next = initialTodos ?? [];
    const serialized = JSON.stringify(next);
    if (serialized === externalTodosRef.current) return;
    externalTodosRef.current = serialized;
    setTodos((prev) => (JSON.stringify(prev) === serialized ? prev : next));
    setTodoModal((m) => (m.open ? { open: false, editing: null } : m));
  }, [initialTodos]);

  useEffect(() => {
    const next = initialSchedules ?? [];
    const serialized = JSON.stringify(next);
    if (serialized === externalSchedulesRef.current) return;
    externalSchedulesRef.current = serialized;
    setSchedules((prev) => (JSON.stringify(prev) === serialized ? prev : next));
    setScheduleModal((m) => (m.open ? { open: false, editing: null } : m));
  }, [initialSchedules]);

  // 编辑态动态切到预览态时，立即关闭可能残留的编辑弹窗
  useEffect(() => {
    if (!isPreview) return;
    setTodoModal({ open: false, editing: null });
    setScheduleModal({ open: false, editing: null });
  }, [isPreview]);

  // 事件处理器：包裹 isPreview 拦截 + 打开内部 Modal（useCallback 保持引用稳定，配合 memo 避免切换日期时整月重渲染）
  const handleEditTodo = useCallback(
    (t: DailyTodo) => {
      if (isPreview) return;
      setTodoModal({ open: true, editing: t });
    },
    [isPreview],
  );
  const handleEditSchedule = useCallback(
    (s: ScheduleRange) => {
      if (isPreview) return;
      setScheduleModal({ open: true, editing: s });
    },
    [isPreview],
  );
  const handleAddTodo = useCallback(
    (date: string) => {
      if (isPreview) return;
      setTodoModal({ open: true, editing: null, initialDate: date });
    },
    [isPreview],
  );
  const handleAddSchedule = useCallback(
    (date: string) => {
      if (isPreview) return;
      setScheduleModal({
        open: true,
        editing: null,
        initialStart: date,
        initialEnd: dayjs(date).add(1, 'day').format('YYYY-MM-DD'),
      });
    },
    [isPreview],
  );
  const closeTodoModal = useCallback(() => setTodoModal({ open: false, editing: null }), []);
  const closeScheduleModal = useCallback(() => setScheduleModal({ open: false, editing: null }), []);

  /** 统一的修改提交点：更新内部 todos/schedules 并通知外部 */
  const commit = useCallback(
    (nextTodos: DailyTodo[], nextSchedules: ScheduleRange[]) => {
      setTodos(nextTodos);
      setSchedules(nextSchedules);
      onChange?.(nextTodos, nextSchedules);
    },
    [onChange],
  );

  /** 保存（新增或编辑）待办：按 id 是否存在决定 upsert */
  const commitSaveTodo = useCallback(
    (t: DailyTodo) => {
      const next = todos.some((x) => x.id === t.id)
        ? todos.map((x) => (x.id === t.id ? t : x))
        : [...todos, t];
      commit(next, schedules);
      onSaveTodo?.(t);
    },
    [todos, schedules, commit, onSaveTodo],
  );

  /** 切换完成状态：待办勾选完成/恢复未完成统一走这里，保持内部状态与外部回调一致 */
  const commitToggleTodo = useCallback(
    (t: DailyTodo) => {
      const updated: DailyTodo = { ...t, done: !t.done };
      const next = todos.map((x) => (x.id === t.id ? updated : x));
      commit(next, schedules);
      onSaveTodo?.(updated);
    },
    [todos, schedules, commit, onSaveTodo],
  );

  const commitDeleteTodo = useCallback(
    (id: string) => {
      const next = todos.filter((x) => x.id !== id);
      commit(next, schedules);
      onDeleteTodo?.(id);
    },
    [todos, schedules, commit, onDeleteTodo],
  );

  /** 保存（新增或编辑）日程：按 id 是否存在决定 upsert */
  const commitSaveSchedule = useCallback(
    (s: ScheduleRange) => {
      const next = schedules.some((x) => x.id === s.id)
        ? schedules.map((x) => (x.id === s.id ? s : x))
        : [...schedules, s];
      commit(todos, next);
      onSaveSchedule?.(s);
    },
    [todos, schedules, commit, onSaveSchedule],
  );

  const commitDeleteSchedule = useCallback(
    (id: string) => {
      const next = schedules.filter((x) => x.id !== id);
      commit(todos, next);
      onDeleteSchedule?.(id);
    },
    [todos, schedules, commit, onDeleteSchedule],
  );

  const year = cursor.year();
  const month = cursor.month();
  const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;

  // 通知外部当前展示月份（首次挂载也会触发，外部可据此按月份拉取数据）
  useEffect(() => {
    onMonthChange?.(monthKey);
  }, [monthKey, onMonthChange]);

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
    // 同一天内：未完成排在已完成前面；同状态按开始时间升序（缺省时间为 00:00，排在最前）
    Object.values(map).forEach((list) =>
      list.sort((a, b) => {
        const doneA = a.done ? 1 : 0;
        const doneB = b.done ? 1 : 0;
        if (doneA !== doneB) return doneA - doneB;
        return startTimeOf(a).localeCompare(startTimeOf(b));
      }),
    );
    return map;
  }, [todos]);

  const weeks = useMemo(() => {
    const rows: (typeof grid)[] = [];
    for (let i = 0; i < grid.length; i += 7) rows.push(grid.slice(i, i + 7));
    return rows;
  }, [grid]);

  // 日程展示顺序：未完成排在已完成前面；同状态按起止时间排序
  const orderedSchedules = useMemo(
    () =>
      (schedules ?? []).slice().sort((a, b) => {
        const doneA = a.done ? 1 : 0;
        const doneB = b.done ? 1 : 0;
        if (doneA !== doneB) return doneA - doneB;
        return a.start.localeCompare(b.start) || a.end.localeCompare(b.end) || a.name.localeCompare(b.name);
      }),
    [schedules],
  );

  // 按周独立分配泳道，确保每周 lane 从 0 开始
  const { scheduleSegs, scheduleLanesByDate, scheduleOverflowByDate } = useMemo(
    () => layoutSchedules(orderedSchedules, grid),
    [orderedSchedules, grid],
  );

  // 预分组每周泳道，保证传给 memo 子组件的数组引用稳定
  const scheduleSegsByWeek = useMemo(() => {
    const rows: ScheduleSeg[][] = weeks.map(() => []);
    scheduleSegs.forEach((seg) => {
      (rows[seg.weekRow] ??= []).push(seg);
    });
    return rows;
  }, [scheduleSegs, weeks]);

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

  const toggleSelect = useCallback((d: string) => {
    setSelectedDate(d);
  }, []);

  /** 日历=纯日历（仅圆点标识）；事项=日历 + 日程横条与待办 */
  const showItems = viewMode === 'items';

  /** 每个日期是否存在日程（纯日历模式下用于圆点标识） */
  const scheduleDates = useMemo(() => {
    const set = new Set<string>();
    if (!Array.isArray(orderedSchedules)) return set;
    orderedSchedules.forEach((s) => {
      if (!s || !s.start || !s.end) return;
      grid.forEach((g) => {
        const ds = fmt(g.date);
        if (s.start <= ds && ds <= s.end) set.add(ds);
      });
    });
    return set;
  }, [orderedSchedules, grid]);

  /** 每个日期是否存在未完成日程（纯日历模式下区分灰色圆点：当天只剩已完成事项） */
  const pendingScheduleDates = useMemo(() => {
    const set = new Set<string>();
    if (!Array.isArray(orderedSchedules)) return set;
    orderedSchedules.forEach((s) => {
      if (!s || s.done || !s.start || !s.end) return;
      grid.forEach((g) => {
        const ds = fmt(g.date);
        if (s.start <= ds && ds <= s.end) set.add(ds);
      });
    });
    return set;
  }, [orderedSchedules, grid]);

  const selectedSchedules = useMemo(
    () => (selectedDate ? orderedSchedules.filter((s) => s.start <= selectedDate && selectedDate <= s.end) : []),
    [orderedSchedules, selectedDate],
  );

  /** 头部标题旁的相对日期：相对今天计算选中日 */
  const relativeLabel = useMemo(() => {
    if (!selectedDate) return '';
    const diff = dayjs(selectedDate).startOf('day').diff(dayjs().startOf('day'), 'day');
    if (diff === 0) return '今天';
    return diff < 0 ? `${-diff}天前` : `${diff}天后`;
  }, [selectedDate]);

  /** 事项视图下：每一周是否有待办或日程（用于隐藏首尾空周、压低中间空周高度） */
  const weekHasItems = useMemo(
    () =>
      weeks.map((week) =>
        week.some(({ date }) => {
          const ds = fmt(date);
          return (todosByDate[ds]?.length ?? 0) > 0 || scheduleDates.has(ds);
        }),
      ),
    [weeks, todosByDate, scheduleDates],
  );
  const hasAnyItemInMonth = weekHasItems.some(Boolean);
  const firstItemWeek = weekHasItems.indexOf(true);
  const lastItemWeek = weekHasItems.lastIndexOf(true);

  return (
    <div className="calendar-container">
      <div className="calendar">
        <CalendarHeader
          isPreview={isPreview}
          year={year}
          month={month}
          viewMode={viewMode}
          loading={loading || !!dataLoading}
          relativeLabel={relativeLabel}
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
        {showItems && !hasAnyItemInMonth ? (
          <div className="calendar-empty">
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="当月暂无待办和日程" />
          </div>
        ) : (
          <div className={`day-grid${showItems ? ' day-grid-items' : ' day-grid-pure'}`}>
            {weeks.map((week, weekRow) => {
              const rowHasItems = weekHasItems[weekRow];
              // 事项视图：整行无待办/日程且位于首尾空周时直接隐藏；夹在有内容的周之间则保留但压成纯日历高度
              if (showItems && !rowHasItems && (weekRow < firstItemWeek || weekRow > lastItemWeek)) {
                return null;
              }
              return (
                <div
                  key={weekRow}
                  className={`day-week${showItems && !rowHasItems ? ' is-empty' : ''}`}
                >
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
                        todos={todosByDate[dateStr] ?? EMPTY_TODOS}
                        showItems={showItems}
                        hasSchedule={scheduleDates.has(dateStr)}
                        hasPendingSchedule={pendingScheduleDates.has(dateStr)}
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
                      segs={scheduleSegsByWeek[weekRow] ?? EMPTY_SEGS}
                      onEditSchedule={handleEditSchedule}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      {selectedDate && (
        <DayPanel
          dateStr={selectedDate}
          holiday={holidayDisplay[selectedDate]}
          schedules={selectedSchedules}
          todos={todosByDate[selectedDate] ?? EMPTY_TODOS}
          onEditSchedule={handleEditSchedule}
          onEditTodo={handleEditTodo}
          onToggleTodo={commitToggleTodo}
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
        icons={icons || EMPTY_ICONS}
        onClose={closeTodoModal}
        onSave={commitSaveTodo}
        onDelete={commitDeleteTodo}
      />
      <AddScheduleModal
        open={scheduleModal.open}
        editing={scheduleModal.editing}
        initialStart={scheduleModal.initialStart}
        initialEnd={scheduleModal.initialEnd}
        onClose={closeScheduleModal}
        onSave={commitSaveSchedule}
        onDelete={commitDeleteSchedule}
      />
    </div>
  );
}