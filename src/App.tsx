import { useState } from 'react';
import { Button } from 'antd';
import { Calendar } from './components/Calendar';
import type { DailyTodo, ScheduleRange } from './types';
import { useLocalStorage } from './hooks/useLocalStorage';
import { createMockCalendarData } from './mock';

interface IProps {
  isPreview?: boolean; // 预览模式下不支持编辑日程
}

const DEFAULT_ICONS = [
  { key: 'ln-icon-duihao', icon: '\uD83D\uDCC5', tip: '日历' },
  { key: 'ln-icon-jian', icon: '\uD83D\uDCBC', tip: '工作' },
  { key: 'ln-icon-yuantan', icon: '\uD83C\uDFE5', tip: '医疗' },
  { key: 'ln-icon-renshenqing', icon: '\uD83D\uDE91', tip: '出行' },
  { key: 'ln-icon-shengyu', icon: '\uD83C\uDF72', tip: '饮食' },
  { key: 'ln-icon-ruidu', icon: '\uD83D\uDE80', tip: '速度' },
  { key: 'ln-icon-hongdapengzhang', icon: '\uD83C\uDF81', tip: '礼物' },
  { key: 'ln-icon-dianchi', icon: '\uD83D\uDD0B', tip: '充电' },
];

/** demo 存储键：v2 数据模型（待办=单日，日程=跨天范围）不兼容 v1 旧数据；seed 标记避免清空后示例复活 */
const STORAGE_KEYS = {
  todos: 'calendar_todos_v2',
  schedules: 'calendar_schedules_v2',
  seeded: 'calendar_mock_seeded_v2',
} as const;

function isEmptyList(raw: string | null): boolean {
  if (raw === null) return true;
  try {
    const parsed = JSON.parse(raw);
    return !Array.isArray(parsed) || parsed.length === 0;
  } catch {
    return true;
  }
}

/** 首次打开 demo 时写入示例待办与日程（已有非空数据时不覆盖） */
function seedMockData() {
  try {
    if (localStorage.getItem(STORAGE_KEYS.seeded)) return;
    const noData =
      isEmptyList(localStorage.getItem(STORAGE_KEYS.todos)) &&
      isEmptyList(localStorage.getItem(STORAGE_KEYS.schedules));
    if (noData) {
      const { todos, schedules } = createMockCalendarData();
      localStorage.setItem(STORAGE_KEYS.todos, JSON.stringify(todos));
      localStorage.setItem(STORAGE_KEYS.schedules, JSON.stringify(schedules));
    }
    localStorage.setItem(STORAGE_KEYS.seeded, '1');
  } catch {
    // localStorage 不可用（隐私模式等）时退化为空数据
  }
}

seedMockData();

export default function App({ isPreview }: IProps) {
  const [todos, setTodos] = useLocalStorage<DailyTodo[]>(STORAGE_KEYS.todos, []);
  const [schedules, setSchedules] = useLocalStorage<ScheduleRange[]>(STORAGE_KEYS.schedules, []);
  /** Calendar 只在挂载时读取初始数据，重置示例时换 key 让它用新数据重新初始化 */
  const [resetKey, setResetKey] = useState(0);

  const handleChange = (nextTodos: DailyTodo[], nextSchedules: ScheduleRange[]) => {
    setTodos(nextTodos);
    setSchedules(nextSchedules);
  };

  const handleReset = () => {
    const { todos: nextTodos, schedules: nextSchedules } = createMockCalendarData();
    setTodos(nextTodos);
    setSchedules(nextSchedules);
    setResetKey((k) => k + 1);
  };

  return (
    <>
      <Calendar
        key={resetKey}
        icons={DEFAULT_ICONS}
        isPreview={isPreview}
        todos={todos}
        schedules={schedules}
        onChange={handleChange}
      />
      {!isPreview && (
        <Button
          size="small"
          onClick={handleReset}
          style={{ position: 'fixed', right: 16, bottom: 16, zIndex: 100, opacity: 0.72 }}
          title="用当月示例数据覆盖并重置视图"
        >
          重置示例数据
        </Button>
      )}
    </>
  );
}