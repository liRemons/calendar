/** 自定义字段（label / value 键值对），日程与待办通用 */
export interface CustomField {
  /** 字段名 */
  label: string;
  /** 字段值 */
  value: string;
  /** 是否展示在外侧（日历横条/日期格内直接展示；缺省仅详情面板与 hover 提示展示） */
  showOutside?: boolean;
}

/** 日程范围（line 形式跨天范围） */
export interface ScheduleRange {
  id: string;
  /** 日程名称 */
  name: string;
  /** 开始日期 YYYY-MM-DD */
  start: string;
  /** 结束日期 YYYY-MM-DD */
  end: string;
  /** 开始时间 HH:mm（可选，分钟粒度 30；缺省视为 00:00，整天） */
  startTime?: string;
  /** 结束时间 HH:mm（可选，分钟粒度 30；缺省视为 24:00，整天） */
  endTime?: string;
  /** 颜色标记（十六进制，如 #1677ff） */
  color: string;
  /** 是否已完成（可选，缺省视为未完成） */
  done?: boolean;
  /** 自定义字段（可选，label/value 键值对列表） */
  customFields?: CustomField[];
}

/** 单日待办 */
export interface DailyTodo {
  id: string;
  /** 图标标识（可选；缺省时只显示名称，按 key 从 icons 列表中匹配渲染） */
  icon?: string;
  /** 日期 YYYY-MM-DD */
  date: string;
  /** 名称 */
  name: string;
  /** 开始时间 HH:mm（可选，分钟粒度 30；缺省视为 00:00，整天） */
  startTime?: string;
  /** 结束时间 HH:mm（可选，分钟粒度 30；缺省视为 24:00，整天） */
  endTime?: string;
  /** 是否已完成（可选，缺省视为未完成） */
  done?: boolean;
  /** 自定义字段（可选，label/value 键值对列表） */
  customFields?: CustomField[];
}

/** 节假日信息（来自 timor.tech） */
export interface HolidayInfo {
  /** true=休息（节假日），false=补班（调休上班） */
  holiday: boolean;
  /** 名称，如：元旦、国庆补班 */
  name: string;
  /** 所属假期名称（同一假期的各天 target 相同，如"国庆"），用于识别假期首日 */
  target?: string;
}