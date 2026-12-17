import { memo } from 'react';
import { Tooltip } from 'antd';
import type { ScheduleRange } from '../../types';
import { formatTimeRange } from '../../utils/date';
import { formatOutsideCustomFields, getItemTipLines } from '../../utils/customFields';
import { SCHEDULE_BAR_TOP, SCHEDULE_LANE_HEIGHT } from './layout';
import type { ScheduleSeg } from './types';
import './styles/schedule-bar.less';

interface ScheduleLanesProps {
  /** 该周行的日程横条段 */
  segs: ScheduleSeg[];
  onEditSchedule: (s: ScheduleRange) => void;
}

/** 单周行内的日程横条覆盖层 */
export const ScheduleLanes = memo(function ScheduleLanes({ segs, onEditSchedule }: ScheduleLanesProps) {
  return (
    <div className="schedule-lanes">
      {segs.map((seg, i) => {
        const s = seg.schedule;
        const rangeTip = `${s.start}${s.startTime ? ` ${s.startTime}` : ''} ~ ${s.end}${s.endTime ? ` ${s.endTime}` : ''}`;
        // 单日且设置了时间的日程，标签附带时间：如 "名称 09:00-10:30"
        const labelTime = s.start === s.end ? formatTimeRange(s) : '';
        const baseLabel = labelTime ? `${s.name} ${labelTime}` : s.name;
        const outsideFields = formatOutsideCustomFields(s.customFields);
        const barLabel = outsideFields.length ? `${baseLabel} · ${outsideFields.join(' · ')}` : baseLabel;
        const tipLines = getItemTipLines(`${s.name}（${rangeTip}）`, s.customFields);
        if (s.done) tipLines.unshift('已完成');
        return (
          <Tooltip
            key={`${s.id}-${i}`}
            title={
              <>
                {tipLines.map((line, idx) => (
                  <div key={idx}>{line}</div>
                ))}
              </>
            }
          >
            <span
              className={`schedule-bar${seg.roundLeft ? ' round-left' : ''}${seg.roundRight ? ' round-right' : ''}${s.done ? ' is-done' : ''}`}
              style={{
                top: SCHEDULE_BAR_TOP + seg.lane * SCHEDULE_LANE_HEIGHT,
                left: `${(seg.leftEdge / 7) * 100}%`,
                width: `${((Math.max(seg.rightEdge, seg.leftEdge) - seg.leftEdge) / 7) * 100}%`,
                background: s.color,
              }}
              onClick={(e) => {
                e.stopPropagation();
                onEditSchedule(s);
              }}
            >
              {seg.showLabel && (
                <span className="schedule-bar-label">{barLabel}</span>
              )}
            </span>
          </Tooltip>
        );
      })}
    </div>
  );
});