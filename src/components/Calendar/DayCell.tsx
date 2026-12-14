import { Tooltip } from 'antd';
import { Solar } from 'lunar-javascript';
import type { DailySchedule, TodoRange } from '../../types';
import type { IconItem } from './types';
import type { HolidayDisplay } from '../../utils/holidayDisplay';
import { formatTimeRange } from '../../utils/date';
import { TODO_LANE_HEIGHT } from './layout';
import './styles/day-cell.less';

export interface DayCellProps {
  dateStr: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  isWeekend: boolean;
  holiday?: HolidayDisplay;
  /** 该日被待办横条占用的层数（用于格内预留高度） */
  todoLanes: number;
  /** 因泳道已满被折叠的待办条数 */
  todoOverflow?: number;
  /** 单日带时间的待办：以格内行展示（不画横条） */
  compactTodos?: TodoRange[];
  onEditTodo?: (t: TodoRange) => void;
  schedules: DailySchedule[];
  onEditSchedule: (s: DailySchedule, date: string) => void;
  /** 是否被选中（下方展示当日详情） */
  selected?: boolean;
  /** 点击选中该日 */
  onSelect?: (dateStr: string) => void;
  /** 图标列表 */
  icons?: IconItem[];
}

const MAX_SCHEDULES = 2;

/** 农历展示：节日 > 节气 > 当月月份名（初一）> 农历日 */
export function getLunarText(dateStr: string, showMonth?: boolean): string {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const lunar = Solar.fromYmd(y, m, d).getLunar();
    const festivals = lunar.getFestivals();
    if (festivals.length > 0) return festivals[0];
    const jieqi = lunar.getJieQi();
    if (jieqi) return jieqi;
    if (showMonth) {
      return `${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`;
    }
    return lunar.getDay() === 1 ? `${lunar.getMonthInChinese()}月` : lunar.getDayInChinese();
  } catch {
    return '';
  }
}

export function DayCell(props: DayCellProps) {
  const { dateStr, day, inMonth, isToday, isWeekend, holiday, todoLanes, todoOverflow = 0, compactTodos = [], onEditTodo, schedules, onEditSchedule, selected, onSelect, icons } = props;

  const classList = ['day-cell'];
  if (!inMonth) classList.push('out');
  if (isToday) classList.push('today');
  if (isWeekend) classList.push('weekend');
  if (selected) classList.push('selected');

  if (holiday) {
    classList.push(holiday?.off ? 'holiday-off' : 'holiday-work')
  }

  // 日程兜底：超过 MAX_SCHEDULES 条时只展示 1 条，其余收成同行的 "+N"，不再单独占一行
  const overflowSchedules = schedules.length > MAX_SCHEDULES;
  const visible = overflowSchedules ? schedules.slice(0, 1) : schedules;
  const rest = schedules.length - visible.length;
  const hidden = schedules.slice(visible.length);

  return (
    <div
      className={classList.join(' ')}
      onClick={(e) => {
        e.stopPropagation();
        onSelect?.(dateStr);
      }}
    >
      <div className="day-top">
        <span className="day-num">{day}</span>
        <span className="day-lunar">
          {holiday?.name || getLunarText(dateStr)}
          {holiday && (
            <div className={`day-holiday ${holiday.off ? 'off' : 'work'}`}>
              {holiday.off ? '休' : '班'}
            </div>
          )}
        </span>
      </div>
      {todoLanes > 0 && <div className="todo-spacer" style={{ height: todoLanes * TODO_LANE_HEIGHT }} />}

      {compactTodos.length > 0 && (
        <div className="day-todo-list">
          {compactTodos.map((t) => (
            <Tooltip key={t.id} title={`${t.name}（${formatTimeRange(t)}）`}>
              <span
                className="day-todo"
                onClick={(e) => {
                  e.stopPropagation();
                  onEditTodo?.(t);
                }}
              >
                <span className="day-todo-dot" style={{ background: t.color }} />
                <span className="day-todo-name">{t.name}</span>
              </span>
            </Tooltip>
          ))}
        </div>
      )}

      <div className="schedule-list">
        {visible.map((s, i) => {
          const iconNode = icons?.find((i2) => i2.key === s.icon)?.icon;
          const showMore = rest > 0 && i === visible.length - 1;
          return (
            <div className="schedule-row" key={s.id}>
              <Tooltip title={[s.name, formatTimeRange(s)].filter(Boolean).join(' ')}>
                <span
                  className="schedule-item"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditSchedule(s, dateStr);
                  }}
                >
                  {iconNode ? <span className="schedule-icon">{iconNode}</span> : null}
                  <span className="schedule-name">{s.name}</span>
                </span>
              </Tooltip>
              {showMore && (
                <Tooltip title={`还有 ${rest} 条：${hidden.map((x) => x.name).join('、')}`}>
                  <span className="schedule-more">+{rest}</span>
                </Tooltip>
              )}
            </div>
          );
        })}
        {todoOverflow > 0 && (
          <Tooltip title={`还有 ${todoOverflow} 条待办超出显示层数，可在右侧详情查看`}>
            <span className="todo-overflow">+{todoOverflow} 待办</span>
          </Tooltip>
        )}
      </div>
    </div>
  );
}
