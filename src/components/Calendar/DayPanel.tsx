import { Button, Empty } from 'antd';
import dayjs from 'dayjs';
import type { DailyTodo, ScheduleRange } from '../../types';
import type { HolidayDisplay } from '../../utils/holidayDisplay';
import type { IconItem } from './types';
import { getLunarText } from './DayCell';
import { formatTimeRange } from '../../utils/date';
import { getOutsideCustomFields } from '../../utils/customFields';
import './styles/day-panel.less';

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/** 短日期格式：与选中日同年显示"MM.DD"，否则显示"YYYY.MM.DD" */
function shortDate(dateStr: string, refYear: number): string {
  const d = dayjs(dateStr);
  return d.format(d.year() === refYear ? 'MM.DD ' : 'YYYY.MM.DD ');
}

interface DayPanelProps {
  /** 选中日期 YYYY-MM-DD */
  dateStr: string;
  holiday?: HolidayDisplay;
  /** 覆盖选中日的日程列表（跨天范围） */
  schedules: ScheduleRange[];
  /** 选中日的待办列表（单日） */
  todos: DailyTodo[];
  onEditSchedule: (s: ScheduleRange) => void;
  onEditTodo: (t: DailyTodo) => void;
  onAddSchedule: () => void;
  onAddTodo: () => void;
  isPreview?: boolean;
  icons?: IconItem[];
}

/** 日历下方的选中日详情面板（完整展示当日日程与待办） */
export function DayPanel({
  dateStr,
  holiday,
  schedules,
  todos,
  onEditSchedule,
  onEditTodo,
  onAddSchedule,
  onAddTodo,
  isPreview,
  icons,
}: DayPanelProps) {
  const d = dayjs(dateStr);
  const refYear = d.year();

  return (
    <div className="day-panel">
      <div className="day-panel-header">
        <div className="day-panel-title">
          {d.year()}年{d.month() + 1}月{d.date()}日 {WEEKDAYS[d.day()]}
          <span className="day-panel-sub">
            {holiday?.name ? (
              holiday.name
            ) : (
              (getLunarText(dateStr, true) || '\u00A0')
            )}
          </span>
        </div>
        {
          !isPreview && <div className="day-panel-actions">
            <Button size="small" autoInsertSpace={false} onClick={onAddTodo}>
              待办
            </Button>
            <Button size="small" autoInsertSpace={false} onClick={onAddSchedule}>
              日程
            </Button>
          </div>
        }
      </div>

      {
        !!schedules?.length && <div className="day-panel-section">
          <div className="day-panel-subtitle">日程（{schedules.length}）</div>
          {(
            schedules.map((s) => {
              const fields = getOutsideCustomFields(s.customFields);
              return (
                <div
                  key={s.id}
                  className="day-panel-schedule"
                  onClick={() => onEditSchedule(s)}
                  title="点击编辑"
                >
                  <div className="day-panel-schedule-main">
                    <span className="day-panel-schedule-dot" style={{ background: s.color }} />
                    <span className="day-panel-schedule-name">{s.name}</span>
                    <span className="day-panel-schedule-range">
                      {shortDate(s.start, refYear)}
                      {s.startTime ? ` ${s.startTime}` : ''} ~ {shortDate(s.end, refYear)}
                      {s.endTime ? ` ${s.endTime}` : ''}
                    </span>
                  </div>
                  {fields.length > 0 && (
                    <div className="day-panel-schedule-fields">
                      {fields.map((f, i) => (
                        <span className="day-panel-schedule-field" key={`${f.label}-${i}`}>
                          <span className="day-panel-schedule-field-label">{f.label}</span>
                          <span className="day-panel-schedule-field-sep">：</span>
                          <span className="day-panel-schedule-field-value">{f.value}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      }
      {
        !!todos?.length && <div className="day-panel-section">
          <div className="day-panel-subtitle">待办（{todos.length}）</div>
          {(
            todos.map((t) => {
              const iconItem = icons?.find((i) => i.key === t.icon);
              const fields = getOutsideCustomFields(t.customFields);
              return (
                <div
                  key={t.id}
                  className="day-panel-todo"
                  onClick={() => onEditTodo(t)}
                  title="点击编辑"
                >
                  <div className="day-panel-todo-main">
                    {iconItem?.icon ? <span className="day-panel-todo-icon">{iconItem.icon}</span> : null}
                    <span className="day-panel-todo-name">
                      {iconItem?.tip ? `${iconItem.tip}: ${t.name}` : t.name}
                    </span>
                    {formatTimeRange(t) && <span className="day-panel-todo-time">{formatTimeRange(t)}</span>}
                  </div>
                  {fields.length > 0 && (
                    <div className="day-panel-todo-fields">
                      {fields.map((f, i) => (
                        <span className="day-panel-todo-field" key={`${f.label}-${i}`}>
                          <span className="day-panel-todo-field-label">{f.label}</span>
                          <span className="day-panel-todo-field-sep">：</span>
                          <span className="day-panel-todo-field-value">{f.value}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      }

      {
        (schedules.length === 0 && todos.length === 0) &&
        (isPreview ?
          <div className="day-panel-empty">暂无待办和日程</div> :
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无待办和日程" />)
      }

    </div>
  );
}