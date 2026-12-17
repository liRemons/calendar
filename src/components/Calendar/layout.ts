import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import type { DailyTodo, ScheduleRange } from '../../types';
import { fmt } from '../../utils/date';
import type { DayItem } from '../../utils/date';
import type { ScheduleSeg, VisibilityRange, ViewMode } from './types';

/** 月网格中的一行（7 天） */
export type WeekRow = DayItem[];

/** 实际渲染的周行（保留全量网格中的原始行号，用于日程横条定位） */
export interface VisibleWeek {
  week: WeekRow;
  rowIndex: number;
}

/** 'HH:mm' 转分钟（0-1440） */
function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/** 日程在某一天的时间范围（分钟 0-1440，未设置时间视为整天）；跨天日程首日自 startTime 起、末日止于 endTime、中间整天 */
function scheduleRangeOnDate(s: ScheduleRange, date: Dayjs): [number, number] {
  const start = s.startTime ? toMinutes(s.startTime) : 0;
  const end = s.endTime ? toMinutes(s.endTime) : 1440;
  const d = fmt(date);
  if (s.start === s.end) return [start, end];
  if (d === s.start) return [start, 1440];
  if (d === s.end) return [0, end];
  return [0, 1440];
}

/** 日程泳道行高（与 ScheduleLanes 的横条 top、DayCell 的占位高度保持同一常量） */
export const SCHEDULE_LANE_HEIGHT = 18;

/** 首条横条的顶部偏移（格子 padding 5 + 日期头固定高度 40） */
export const SCHEDULE_BAR_TOP = 45;

/** 单周行最多展示的泳道层数，超出的日程折叠为格内 "+N 日程" */
export const MAX_SCHEDULE_LANES = 3;

/** 日程横条布局：按周行分段 + 每周独立分配泳道（感知时间：仅时间区间冲突才视为冲突） */
export function layoutSchedules(
  rawSchedules: ScheduleRange[],
  grid: DayItem[],
): {
  scheduleSegs: ScheduleSeg[];
  scheduleLanesByDate: Record<string, number>;
  /** 因本周泳道已满被折叠的日程条数（按日期），用于格子内提示 */
  scheduleOverflowByDate: Record<string, number>;
} {
  const dateIdx: Record<string, number> = {};
  grid.forEach((g, i) => {
    dateIdx[fmt(g.date)] = i;
  });
  const visStart = fmt(grid[0].date);
  const visEnd = fmt(grid[grid.length - 1].date);

  // 防御：schedules 来自 localStorage，可能为 null/对象等非数组，展开失败会抛 "TypeError: n is not iterable"
  const schedules: ScheduleRange[] = Array.isArray(rawSchedules) ? rawSchedules : [];

  // 全局泳道占用（用于撑开 DayCell 高度）
  const globalLanesAt = new Array<number>(grid.length).fill(0);
  const overflowAt = new Array<number>(grid.length).fill(0);
  const segs: ScheduleSeg[] = [];

  // 按开始日期、开始时间（缺省 00:00）、结束日期、结束时间排序，泳道装箱更稳定
  const sorted = [...schedules].sort((a, b) => {
    if (a.start !== b.start) return a.start.localeCompare(b.start);
    const ta = a.startTime ?? '00:00';
    const tb = b.startTime ?? '00:00';
    if (ta !== tb) return ta.localeCompare(tb);
    if (a.end !== b.end) return a.end.localeCompare(b.end);
    return (a.endTime ?? '23:59').localeCompare(b.endTime ?? '23:59');
  });

  // 1. 筛选可见范围内的日程并裁剪起止时间
  const visibleSchedules = sorted
    .filter((s) => !(s.end < visStart || s.start > visEnd))
    .map((s) => ({
      original: s,
      cs: s.start < visStart ? visStart : s.start,
      ce: s.end > visEnd ? visEnd : s.end,
    }))
    .filter((s) => {
      const i0 = dateIdx[s.cs];
      const i1 = dateIdx[s.ce];
      return i0 !== undefined && i1 !== undefined;
    });

  // 2. 按周行分组处理，每周独立分配泳道
  const totalWeeks = Math.ceil(grid.length / 7);
  for (let weekRow = 0; weekRow < totalWeeks; weekRow++) {
    const weekStartIdx = weekRow * 7;
    const weekEndIdx = Math.min(weekStartIdx + 6, grid.length - 1);

    // 本周内每列各泳道占用的时间区间：busy[col][lane] = [{s, e}]（分钟 0-1440）
    const busy: { s: number; e: number }[][][] = Array.from({ length: 7 }, () =>
      Array.from({ length: MAX_SCHEDULE_LANES }, () => [] as { s: number; e: number }[]),
    );

    // 找出与本周有交集的日程
    const weekSchedules = visibleSchedules.filter((s) => {
      const i0 = dateIdx[s.cs];
      const i1 = dateIdx[s.ce];
      return i1 >= weekStartIdx && i0 <= weekEndIdx;
    });

    for (const { original: s, cs, ce } of weekSchedules) {
      const i0 = dateIdx[cs];
      const i1 = dateIdx[ce];

      // 裁剪到本周范围内的列索引 (0-6)
      const colStart = Math.max(i0, weekStartIdx) - weekStartIdx;
      const colEnd = Math.min(i1, weekEndIdx) - weekStartIdx;

      // 该日程在每个覆盖列上的时间范围（分钟 0-1440）
      const ranges: [number, number][] = [];
      for (let c = colStart; c <= colEnd; c++) {
        ranges.push(scheduleRangeOnDate(s, grid[weekStartIdx + c].date));
      }

      // 从泳道 0 起寻找第一个在覆盖列上均无时间冲突的泳道
      let lane = -1;
      for (let l = 0; l < MAX_SCHEDULE_LANES; l++) {
        let ok = true;
        for (let c = colStart; c <= colEnd && ok; c++) {
          const [rs, re] = ranges[c - colStart];
          if (rs >= re) continue; // 零长度（如末日 endTime=00:00）视为不占用当日
          ok = !busy[c][l].some((b) => b.s < re && rs < b.e);
        }
        if (ok) {
          lane = l;
          break; // 取第一个无冲突的泳道即停，避免被更高泳道覆盖
        }
      }
      if (lane === -1) {
        // 本周行三层泳道已满：记录被折叠的日程，由格子内"+N"提示，避免静默丢失
        for (let c = colStart; c <= colEnd; c++) {
          overflowAt[weekStartIdx + c] += 1;
        }
        continue;
      }

      // 判断是否为本段真实起点/终点（用于圆角）
      const isRealStart = i0 >= weekStartIdx && cs === s.start;
      const isRealEnd = i1 <= weekEndIdx && ce === s.end;

      // 时间感知的横条边缘（天为单位）：真实起始日左缘自 startTime 起、真实结束日右缘止于 endTime；
      // 未设时间时 s0=0 / e1=1440，退化为整天宽度；末日 endTime=00:00（e1=0）表示不占末日
      const [s0] = ranges[0];
      const [, e1] = ranges[ranges.length - 1];
      const leftEdge = colStart + (isRealStart ? s0 / 1440 : 0);
      const rightEdge = isRealEnd ? colEnd + e1 / 1440 : colEnd + 1;

      segs.push({
        schedule: s,
        weekRow,
        startCol: colStart,
        endCol: colEnd,
        leftEdge,
        rightEdge,
        lane, // 相对于本周的泳道号，每周从 0 开始
        showLabel: false, // 标签在全部段生成后统一分配，见下方"标签分配"
        roundLeft: isRealStart,
        roundRight: isRealEnd,
      });

      // 记录本周泳道占用
      for (let c = colStart; c <= colEnd; c++) {
        const [rs, re] = ranges[c - colStart];
        if (rs < re) busy[c][lane].push({ s: rs, e: re });
      }

      // 同步到全局 lanesAt（用于 DayCell 高度撑开），零长度当日不占用
      for (let c = colStart; c <= colEnd; c++) {
        const [rs, re] = ranges[c - colStart];
        if (rs < re) {
          const globalIdx = weekStartIdx + c;
          if (globalLanesAt[globalIdx] < lane + 1) {
            globalLanesAt[globalIdx] = lane + 1;
          }
        }
      }
    }
  }

  // 标签分配：每条日程只标一次；优先落在首个宽度足够的段（太窄的段标签会被裁成一两个字），
  // 全是窄段时退回第一段，避免跨月或夜间起始的日程整条没有名字
  const labeled = new Set<string>();
  for (const seg of segs) {
    if (labeled.has(seg.schedule.id)) continue;
    if (seg.rightEdge - seg.leftEdge >= 0.3) {
      seg.showLabel = true;
      labeled.add(seg.schedule.id);
    }
  }
  for (const seg of segs) {
    if (labeled.has(seg.schedule.id)) continue;
    seg.showLabel = true;
    labeled.add(seg.schedule.id);
  }

  const lanesByDate: Record<string, number> = {};
  const overflowByDate: Record<string, number> = {};
  grid.forEach((g, i) => {
    const key = fmt(g.date);
    if (globalLanesAt[i] > 0) lanesByDate[key] = globalLanesAt[i];
    if (overflowAt[i] > 0) overflowByDate[key] = overflowAt[i];
  });

  return {
    scheduleSegs: segs,
    scheduleLanesByDate: lanesByDate,
    scheduleOverflowByDate: overflowByDate,
  };
}

/** "仅待办和日程"模式：计算月网格（含上月/下月临近日期）范围内有内容的周行范围（首~尾，中间周照常展示），无内容返回 null */
export function computeVisibilityRange(
  rawTodos: DailyTodo[],
  rawSchedules: ScheduleRange[],
  dateIndexOf: Record<string, number>,
): VisibilityRange | null {
  // 防御：todos/schedules 来自 localStorage，可能为 null/对象等非数组，直接 forEach 会报 "read only" / "not iterable"
  const todos: DailyTodo[] = Array.isArray(rawTodos) ? rawTodos : [];
  const schedules: ScheduleRange[] = Array.isArray(rawSchedules) ? rawSchedules : [];

  // 以月网格实际范围（含上月/下月临近日期）为口径，与 layoutSchedules / DayCell 的渲染范围保持一致
  const dates = Object.keys(dateIndexOf).sort();
  const visStart = dates[0];
  const visEnd = dates[dates.length - 1];
  if (!visStart || !visEnd) return null;
  const rows = new Set<number>();
  schedules.forEach((s) => {
    const lo = s.start < visStart ? visStart : s.start;
    const hi = s.end > visEnd ? visEnd : s.end;
    if (hi < lo) return;
    let d = dayjs(lo);
    while (fmt(d) <= hi) {
      const i = dateIndexOf[fmt(d)];
      if (i !== undefined) rows.add(Math.floor(i / 7));
      d = d.add(1, 'day');
    }
  });
  todos.forEach((t) => {
    if (t.date >= visStart && t.date <= visEnd) {
      const i = dateIndexOf[t.date];
      if (i !== undefined) rows.add(Math.floor(i / 7));
    }
  });
  if (rows.size === 0) return null;
  return { min: Math.min(...rows), max: Math.max(...rows) };
}

/** 实际渲染的周行：'all' 模式返回全部，'items' 模式按可见范围裁剪 */
export function getVisibleWeeks(
  weeks: WeekRow[],
  viewMode: ViewMode,
  visibilityRange: VisibilityRange | null,
): VisibleWeek[] {
  if (viewMode === 'all') {
    return weeks.map((week, rowIndex) => ({ week, rowIndex }));
  }
  if (!visibilityRange) return [];
  const out: VisibleWeek[] = [];
  for (let i = visibilityRange.min; i <= visibilityRange.max; i++) {
    out.push({ week: weeks[i], rowIndex: i });
  }
  return out;
}