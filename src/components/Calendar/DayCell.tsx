import { memo } from 'react';
import { Tooltip } from 'antd';
import { Solar } from 'lunar-javascript';
import type { DailyTodo, ScheduleRange } from '../../types';
import type { IconItem } from './types';
import type { HolidayDisplay } from '../../utils/holidayDisplay';
import { formatTimeRange } from '../../utils/date';
import { formatOutsideCustomFields, getItemTipLines } from '../../utils/customFields';
import { SCHEDULE_LANE_HEIGHT } from './layout';
import './styles/day-cell.less';

export interface DayCellProps {
  dateStr: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  isWeekend: boolean;
  holiday?: HolidayDisplay;
  /** 该日被日程横条占用的层数（用于格内预留高度） */
  scheduleLanes: number;
  /** 因泳道已满被折叠的日程条数 */
  scheduleOverflow?: number;
  /** 当日单日待办列表 */
  todos?: DailyTodo[];
  onEditTodo?: (t: DailyTodo) => void;
  onEditSchedule: (s: ScheduleRange) => void;
  /** 是否被选中（下方展示当日详情） */
  selected?: boolean;
  /** 点击选中该日 */
  onSelect?: (dateStr: string) => void;
  /** 待办图标列表 */
  icons?: IconItem[];
  /** 是否展示事项内容（日程横条占位/待办列表）；false 为纯日历，仅用圆点标识有内容 */
  showItems?: boolean;
  /** 当日是否有日程（纯日历模式下用于圆点标识） */
  hasSchedule?: boolean;
  /** 当日是否有未完成日程（纯日历模式下区分灰色圆点：当天只剩已完成事项） */
  hasPendingSchedule?: boolean;
}

const MAX_TODOS = 2;

export interface LunarDisplay {
  text: string;
  /** 是否为农历传统节日（如除夕、春节、中秋） */
  festival: boolean;
}

/** 农历计算开销较大，按日期缓存，避免切换选中日/状态更新时重复计算 */
const lunarCache = new Map<string, LunarDisplay>();

/** 农历展示：节日 > 节气 > 当月月份名（初一）> 农历日 */
export function getLunarDisplay(dateStr: string, showMonth?: boolean): LunarDisplay {
  const cacheKey = `${dateStr}|${showMonth ? 'm' : 'd'}`;
  const cached = lunarCache.get(cacheKey);
  if (cached) return cached;
  let result: LunarDisplay;
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const lunar = Solar.fromYmd(y, m, d).getLunar();
    const festivals = lunar.getFestivals();
    if (festivals.length > 0) {
      result = { text: festivals[0], festival: true };
    } else {
      const jieqi = lunar.getJieQi();
      if (jieqi) {
        result = { text: jieqi, festival: false };
      } else if (showMonth) {
        result = { text: `${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`, festival: false };
      } else {
        result = {
          text: lunar.getDay() === 1 ? `${lunar.getMonthInChinese()}月` : lunar.getDayInChinese(),
          festival: false,
        };
      }
    }
  } catch {
    result = { text: '', festival: false };
  }
  lunarCache.set(cacheKey, result);
  return result;
}

export function getLunarText(dateStr: string, showMonth?: boolean): string {
  return getLunarDisplay(dateStr, showMonth).text;
}

export const DayCell = memo(function DayCell(props: DayCellProps) {
  const { dateStr, day, inMonth, isToday, isWeekend, holiday, scheduleLanes, scheduleOverflow = 0, todos = [], onEditTodo, onEditSchedule, selected, onSelect, icons, showItems = true, hasSchedule, hasPendingSchedule } = props;

  const classList = ['day-cell'];
  if (!inMonth) classList.push('out');
  if (isToday) classList.push('today');
  if (isWeekend) classList.push('weekend');
  if (selected) classList.push('selected');

  if (holiday) {
    classList.push(holiday?.off ? 'holiday-off' : 'holiday-work');
  }

  // 待办兜底：超过 MAX_TODOS 条时只展示 1 条，其余收成同行的 "+N"，不再单独占一行
  const overflowTodos = todos.length > MAX_TODOS;
  const visible = overflowTodos ? todos.slice(0, 1) : todos;
  const rest = todos.length - visible.length;
  const hidden = todos.slice(visible.length);
  const lunarDisplay = getLunarDisplay(dateStr);
  const lunarLabel = holiday?.name || lunarDisplay.text;
  const hasContent = todos.length > 0 || !!hasSchedule;
  // 当天只剩已完成事项（没有未完成待办、也没有未完成日程，但至少有已完成待办或日程）时，纯日历圆点弱化为灰色
  const onlyDoneContent =
    hasContent &&
    !hasPendingSchedule &&
    (todos.length === 0 || todos.every((t) => !!t.done));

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
        <span className={`day-lunar${lunarDisplay.festival ? ' day-lunar-festival' : ''}`}>
          <span className="day-lunar-text">{lunarLabel}</span>
          {holiday && (
            <span className={`day-holiday ${holiday.off ? 'off' : 'work'}`}>
              {holiday.off ? '休' : '班'}
            </span>
          )}
        </span>
      </div>
      {showItems && scheduleLanes > 0 && (
        <div className="schedule-spacer" style={{ height: scheduleLanes * SCHEDULE_LANE_HEIGHT }} />
      )}

      {!showItems && hasContent && (
        <span
          className={`day-dot${onlyDoneContent ? ' day-dot-done' : ''}`}
          aria-label={onlyDoneContent ? '只有已完成事项' : '有待办或日程'}
        />
      )}

      {showItems && (
      <div className="todo-list">
        {visible.map((t, i) => {
          const iconNode = icons?.find((i2) => i2.key === t.icon)?.icon;
          const showMore = rest > 0 && i === visible.length - 1;
          const outsideFields = formatOutsideCustomFields(t.customFields);
          const todoLabel = outsideFields.length ? `${t.name} · ${outsideFields.join(' · ')}` : t.name;
          const tipLines = getItemTipLines(
            [t.done ? '已完成' : '', t.name, formatTimeRange(t)].filter(Boolean).join(' '),
            t.customFields,
          );
          return (
            <div className="todo-row" key={t.id}>
              <Tooltip
                title={
                  <>
                    {tipLines.map((line, idx) => (
                      <div key={idx}>{line}</div>
                    ))}
                  </>
                }
              >
                <span
                  className={`todo-item${t.done ? ' is-done' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditTodo?.(t);
                  }}
                >
                  {iconNode ? <span className="todo-item-icon">{iconNode}</span> : null}
                  <span className="todo-item-name">{todoLabel}</span>
                </span>
              </Tooltip>
              {showMore && (
                <Tooltip title={`还有 ${rest} 条：${hidden.map((x) => x.name).join('、')}`}>
                  <span className="todo-more">+{rest}</span>
                </Tooltip>
              )}
            </div>
          );
        })}
        {scheduleOverflow > 0 && (
          <Tooltip title={`还有 ${scheduleOverflow} 条日程超出显示层数，可在右侧详情查看`}>
            <span className="schedule-overflow">+{scheduleOverflow} 日程</span>
          </Tooltip>
        )}
      </div>
      )}
    </div>
  );
});