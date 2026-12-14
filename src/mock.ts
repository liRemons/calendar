import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import type { DailySchedule, TodoRange } from './types';

/**
 * demo 示例数据：以基准日所在月份为舞台，覆盖
 * - 跨月待办（上月尾 → 本月头）
 * - 跨周待办（横条按周分段渲染）
 * - 同周日多泳道堆叠（整天待办与带时间待办交错）
 * - 单日待办 + 带时间区间
 * - 同一天多条日程（超过 2 条触发 "+N 更多"）
 */
export function createMockCalendarData(base: Dayjs = dayjs()): {
  todos: TodoRange[];
  schedules: DailySchedule[];
} {
  const monthStart = base.startOf('month');
  // 月网格首行（周一为一周起点），跨月待办从这里起步，保证标签落在可见格内
  const gridStart = monthStart.subtract((monthStart.day() + 6) % 7, 'day');
  const day = (offset: number) => monthStart.add(offset, 'day').format('YYYY-MM-DD');
  const relative = (offset: number) => base.add(offset, 'day').format('YYYY-MM-DD');

  const todos: TodoRange[] = [
    // 跨月：网格首日延续到本月头
    {
      id: 'mock-todo-1',
      name: '跨月项目验收',
      start: gridStart.format('YYYY-MM-DD'),
      end: gridStart.add(3, 'day').format('YYYY-MM-DD'),
      color: '#722ed1',
    },
    // 当前周：与下方整天/带时间待办形成多泳道
    { id: 'mock-todo-2', name: 'Q4 目标复盘', start: relative(-2), end: relative(3), color: '#1677ff' },
    { id: 'mock-todo-3', name: '线上值班', start: relative(0), end: relative(1), color: '#13c2c2' },
    // 长周期：横跨三周，用于验证分段渲染与圆角
    { id: 'mock-todo-4', name: '双周迭代', start: day(8), end: day(18), color: '#597ef7' },
    // 带时间区间：横条左右缘按小时收缩
    {
      id: 'mock-todo-5',
      name: '客户拜访 · 上海',
      start: day(6),
      end: day(8),
      startTime: '09:00',
      endTime: '18:00',
      color: '#52c41a',
    },
    {
      id: 'mock-todo-6',
      name: '版本发布窗口',
      start: day(10),
      end: day(11),
      startTime: '20:00',
      endTime: '23:30',
      color: '#fa8c16',
    },
    // 带时间区间的跨天待办（单日待办在弹窗里不被允许，引导用户建日程）
    {
      id: 'mock-todo-7',
      name: '设备联调',
      start: day(15),
      end: day(16),
      startTime: '09:00',
      endTime: '18:00',
      color: '#eb2f96',
    },
    { id: 'mock-todo-8', name: '出差北京', start: day(20), end: day(22), color: '#2f54eb' },
    { id: 'mock-todo-9', name: '团队建设', start: day(25), end: day(26), color: '#faad14' },
  ];

  const schedules: DailySchedule[] = [
    // 今天：3 条，触发格内 "+1 更多"
    { id: 'mock-schedule-1', icon: 'ln-icon-jian', date: relative(0), name: '需求评审', startTime: '09:30', endTime: '11:00' },
    { id: 'mock-schedule-2', icon: 'ln-icon-shengyu', date: relative(0), name: '客户午餐', startTime: '12:00', endTime: '13:30' },
    { id: 'mock-schedule-3', icon: 'ln-icon-yuantan', date: relative(0), name: '牙科复诊', startTime: '16:00', endTime: '17:00' },
    // 本月铺开：整天与带时间混排
    { id: 'mock-schedule-4', icon: 'ln-icon-jian', date: day(2), name: '全员周会', startTime: '10:00', endTime: '11:00' },
    { id: 'mock-schedule-5', icon: 'ln-icon-renshenqing', date: day(6), name: '高铁 G7501', startTime: '09:00' },
    { id: 'mock-schedule-6', icon: 'ln-icon-ruidu', date: day(9), name: '产品发布会' },
    { id: 'mock-schedule-7', icon: 'ln-icon-hongdapengzhang', date: day(12), name: '生日礼物采购' },
    { id: 'mock-schedule-8', icon: 'ln-icon-yuantan', date: day(15), name: '年度体检', startTime: '08:30', endTime: '11:30' },
    { id: 'mock-schedule-9', icon: 'ln-icon-jian', date: day(17), name: '供应商洽谈', startTime: '14:00', endTime: '15:00' },
    { id: 'mock-schedule-10', icon: 'ln-icon-renshenqing', date: day(21), name: '航班 CA1702', startTime: '07:40' },
    { id: 'mock-schedule-11', icon: 'ln-icon-hongdapengzhang', date: day(24), name: '圣诞礼物采购' },
    { id: 'mock-schedule-12', icon: 'ln-icon-shengyu', date: day(25), name: '部门聚餐', startTime: '18:30', endTime: '20:30' },
    { id: 'mock-schedule-13', date: day(28), name: '年度总结会', startTime: '10:00', endTime: '11:30' },
    { id: 'mock-schedule-14', icon: 'ln-icon-shengyu', date: day(30), name: '跨年聚餐', startTime: '18:30', endTime: '20:30' },
  ];

  return { todos, schedules };
}
