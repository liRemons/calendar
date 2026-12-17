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
}

const MAX_TODOS = 2;

export interface LunarDisplay {
  text: string;
  /** 是否为农历传统节日（如除夕、春节、中秋） */
  festival: boolean;
}

/** 农历展示：节日 > 节气 > 当月月份名（初一）> 农历日 */
export function getLunarDisplay(dateStr: string, showMonth?: boolean): LunarDisplay {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const lunar = Solar.fromYmd(y, m, d).getLunar();
    const festivals = lunar.getFestivals();
    if (festivals.length > 0) return { text: festivals[0], festival: true };
    const jieqi = lunar.getJieQi();
    if (jieqi) return { text: jieqi, festival: false };
    if (showMonth) {
      return { text: `${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`, festival: false };
    }
    return {
      text: lunar.getDay() === 1 ? `${lunar.getMonthInChinese()}月` : lunar.getDayInChinese(),
      festival: false,
    };
  } catch {
    return { text: '', festival: false };
  }
}

export function getLunarText(dateStr: string, showMonth?: boolean): string {
  return getLunarDisplay(dateStr, showMonth).text;
}

export function DayCell(props: DayCellProps) {
  const { dateStr, day, inMonth, isToday, isWeekend, holiday, scheduleLanes, scheduleOverflow = 0, todos = [], onEditTodo, onEditSchedule, selected, onSelect, icons, showItems = true, hasSchedule } = props;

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

      {!showItems && hasContent && <span className="day-dot" aria-label="有待办或日程" />}

      {showItems && (
      <div className="todo-list">
        {visible.map((t, i) => {
          const iconNode = icons?.find((i2) => i2.key === t.icon)?.icon;
          const showMore = rest > 0 && i === visible.length - 1;
          const outsideFields = formatOutsideCustomFields(t.customFields);
          const todoLabel = outsideFields.length ? `${t.name} · ${outsideFields.join(' · ')}` : t.name;
          const tipLines = getItemTipLines([t.name, formatTimeRange(t)].filter(Boolean).join(' '), t.customFields);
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
                  className="todo-item"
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
}