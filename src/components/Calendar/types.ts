import type { ReactNode } from 'react';
import type { DailyTodo, ScheduleRange } from '../../types';

/** 待办图标项：key 为唯一标识，icon 为渲染节点，tip 为提示文案 */
export interface IconItem {
  /** 图标标识（唯一 key，存储到待办 icon 字段） */
  key: string;
  /** 图标节点（ReactNode：emoji 字符串 / React 元素 / DOM） */
  icon: ReactNode;
  /** 图标名称/提示（hover tooltip、图标选择器展示） */
  tip: string;
}

export interface CalendarProps {
  /** 初始的待办列表（单日待办，仅初始化时生效，后续由组件内部状态维护） */
  todos?: DailyTodo[];
  /** 初始的日程列表（跨天范围，仅初始化时生效，后续由组件内部状态维护） */
  schedules?: ScheduleRange[];
  /** 数据变更回调：每次内部 todos/schedules 修改后调用，参数为最新值 */
  onChange?: (todos: DailyTodo[], schedules: ScheduleRange[]) => void;
  /** 兼容：保存（新增或编辑）待办 */
  onSaveTodo?: (t: DailyTodo) => void;
  /** 兼容：删除待办 */
  onDeleteTodo?: (id: string) => void;
  /** 兼容：保存（新增或编辑）日程 */
  onSaveSchedule?: (s: ScheduleRange) => void;
  /** 兼容：删除日程 */
  onDeleteSchedule?: (id: string) => void;
  /** 是否预览模式（禁用新增/编辑操作） */
  isPreview?: boolean;
  /** 待办可用图标列表 */
  icons?: IconItem[];
}

/** 日程横条段（按周行分段渲染） */
export interface ScheduleSeg {
  schedule: ScheduleRange;
  weekRow: number;
  startCol: number;
  endCol: number;
  /** 横条左缘（天为单位的周 0-7 刻度，含当天 startTime 比例偏移） */
  leftEdge: number;
  /** 横条右缘（天为单位的周 0-7 刻度，至当天 endTime 为止） */
  rightEdge: number;
  lane: number;
  /** 是否显示日程名称（仅包含范围起始日的段显示） */
  showLabel: boolean;
  /** 段左端是否为范围真实起始日（否则续接不圆角） */
  roundLeft: boolean;
  /** 段右端是否为范围真实结束日（否则续接不圆角） */
  roundRight: boolean;
}

/** 视图模式：all=纯日历（仅圆点提示有待办/日程），items=日历 + 事项 */
export type ViewMode = 'items' | 'all';

/** 有内容的周行范围（首~尾行号） */
export interface VisibilityRange {
  min: number;
  max: number;
}