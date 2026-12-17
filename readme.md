# remons-calendar

React 日历组件：农历/节日展示、节假日与补班、跨天日程（line 形式范围）、单日待办。

## 功能

1. 支持基础展示
2. 头部为星期
3. 支持展示农历和节日
4. 支持显示休息和补班
5. 支持添加跨天日程（line 形式范围，含颜色标记、自定义字段）；日程在编辑弹窗底部勾选「已完成」/取消完成（整条跨天日程统一生效），完成后横条与列表原地弱化并划掉
6. 支持添加单日待办（图标可选，含自定义字段）；待办可在详情面板勾选完成/恢复未完成，也可在编辑弹窗底部勾选「已完成」，完成后名称删除线弱化（保持原位置）
7. 空间不足时自动折叠：单日待办超过 2 条只展示 1 条 + 同行「+N」；日程每周最多 3 层泳道，超出显示「+N 日程」
8. 日程与待办均支持自定义字段（label / value 键值对），可在弹窗中动态新增/删除
9. 支持外部传入响应式变量：`todos` / `schedules` 内容变化时在编辑态与预览态都会同步更新；`isPreview` 可动态切换编辑态/预览态（切到预览态自动关闭编辑弹窗）
10. 事项视图自动收起首尾整周无待办/日程的空周；夹在有内容周之间的空周保留并压成纯日历高度；整月都无待办和日程时展示空状态「暂无待办和日程」
11. 支持外部按当前月份拉取数据：`onMonthChange(monthKey)` 在月份变化时通知（含首次挂载），`initialMonth` 指定初始月份，`dataLoading` 在头部显示轻量 loading 而不卸载日历；重复切换日期时农历结果缓存 + 单元格/弹窗 `memo` 避免整月重渲染

技术栈：

1. 采用 React + ts，必要时采用 antd 表单组件（peer 依赖：`antd`、`dayjs`）
2. `lunar-javascript` 作为农历和节日的展示
3. 节假日采用 `https://timor.tech/api/holiday/year/{year}` 接口，按年永久缓存（组件切换展示年份时自动加载）
4. 日程支持的字段：日程名称、开始日期、结束日期、颜色标记、开始/结束时间（可选）、完成状态 done（可选，缺省未完成）、自定义字段（可选，label/value）
5. 单日待办支持的字段：icon（可选）、日期、名称、开始/结束时间（可选）、完成状态 done（可选，缺省未完成）、自定义字段（可选，label/value）

> 数据模型说明：`todos` 为单日待办（`DailyTodo[]`），`schedules` 为跨天日程范围（`ScheduleRange[]`）；不兼容 v1 旧数据。

## 作为 npm 组件使用

```bash
npm install remons-calendar antd dayjs
```

```tsx
import { useState } from 'react';
import { ConfigProvider, App as AntApp } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { Calendar } from 'remons-calendar';
import type { CalendarProps, IconItem } from 'remons-calendar';
import 'remons-calendar/style.css';

export function Demo() {
  // todos / schedules 仅作初始值，后续由组件内部维护状态；
  // 内部数据每次变更都会调用 onChange 传出最新值，可持久化到 localStorage / 后端。
  const [todos, setTodos] = useState<NonNullable<CalendarProps['todos']>>([]);
  const [schedules, setSchedules] = useState<NonNullable<CalendarProps['schedules']>>([]);
  const icons: IconItem[] = [
    { key: 'hotel', icon: '🏨', tip: '酒店' },
  ];

  return (
    <ConfigProvider locale={zhCN}>
      <AntApp>
        <Calendar
          todos={todos}
          schedules={schedules}
          onChange={(nextTodos, nextSchedules) => {
            setTodos(nextTodos);
            setSchedules(nextSchedules);
          }}
          icons={icons}
        />
      </AntApp>
    </ConfigProvider>
  );
}
```

> 弹窗 / 编辑等交互逻辑已内聚到 `Calendar` 内部，消费方无需感知。
> `onSaveTodo` / `onDeleteTodo` / `onSaveSchedule` / `onDeleteSchedule` 为兼容回调，在单条待办 / 日程保存或删除成功后触发。

### Props

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| todos | DailyTodo[] | - | 待办列表（单日）；编辑态与预览态均响应外部更新，内容变化时同步覆盖内部状态 |
| schedules | ScheduleRange[] | - | 日程列表（跨天范围）；编辑态与预览态均响应外部更新，内容变化时同步覆盖内部状态 |
| onChange | (todos: DailyTodo[], schedules: ScheduleRange[]) => void | - | 内部待办/日程每次变更后调用，参数为最新值 |
| isPreview | boolean | false | 预览模式：禁用新增/编辑/删除操作；支持外部动态切换，切到预览态会关闭已打开的编辑弹窗 |
| icons | IconItem[] | - | 待办可用图标列表，见下表 |
| onSaveTodo | (t: DailyTodo) => void | - | 兼容回调：保存（新增/编辑）待办成功后触发 |
| onDeleteTodo | (id: string) => void | - | 兼容回调：删除待办后触发 |
| onSaveSchedule | (s: ScheduleRange) => void | - | 兼容回调：保存（新增/编辑）日程成功后触发 |
| onDeleteSchedule | (id: string) => void | - | 兼容回调：删除日程后触发 |

### IconItem

| 字段 | 类型 | 说明 |
|------|------|------|
| key | string | 图标标识（唯一 key，存储到待办的 icon 字段） |
| icon | React.ReactNode | 图标节点（emoji 字符串 / React 元素） |
| tip | string | 图标名称/提示（hover tooltip、图标选择器展示） |

### ScheduleRange（日程范围，跨天）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | string | 唯一标识 |
| name | string | 日程名称 |
| start | string | 开始日期 YYYY-MM-DD |
| end | string | 结束日期 YYYY-MM-DD（必须晚于 start） |
| startTime? | string | 开始时间 HH:mm（分钟粒度 30；缺省视为 00:00，整天） |
| endTime? | string | 结束时间 HH:mm（分钟粒度 30；缺省视为 24:00，整天） |
| color | string | 颜色标记（十六进制，如 #1677ff） |
| done? | boolean | 是否已完成（可选，缺省视为未完成；在编辑弹窗底部勾选「已完成」切换，整条日程生效；完成后原地横条弱化并删除线） |
| customFields? | CustomField[] | 自定义字段（label/value 键值对，可选；详情面板与 hover 提示中展示） |

### DailyTodo（单日待办）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | string | 唯一标识 |
| icon? | string | 图标标识（可选；按 key 从 icons 列表中匹配渲染，缺省只显示名称） |
| date | string | 日期 YYYY-MM-DD |
| name | string | 名称 |
| startTime? | string | 开始时间 HH:mm（分钟粒度 30；缺省视为 00:00，整天） |
| endTime? | string | 结束时间 HH:mm（分钟粒度 30；缺省视为 24:00，整天） |
| done? | boolean | 是否已完成（可选，缺省视为未完成；详情面板勾选框或编辑弹窗底部「已完成」均可切换，完成后原地删除线弱化） |
| customFields? | CustomField[] | 自定义字段（label/value 键值对，可选） |

### CustomField（自定义字段）

| 字段 | 类型 | 说明 |
|------|------|------|
| label | string | 字段名（必填） |
| value | string | 字段值（必填） |
| showOutside? | boolean | 是否展示在外侧（日历横条/日期格内、选中日详情列表直接展示；缺省仅在编辑弹窗与 hover 提示展示） |

> 注：包入口导出 `Calendar`、`CalendarProps`、`IconItem`、`DailyTodo`、`ScheduleRange`、`CustomField`、`HolidayInfo`。

## 构建与发布（npm 包）

- 构建组件包（ESM + CJS + 声明文件 + style.css）：`npm run build:lib`
- 发布前干跑校验：`npm run publish:dry`
- 正式发布：`npm publish --access public`（先 npmjs 登录）
- 仓库内 `index.html` + `src/App.tsx` 为本地 demo，不参与组件包构建
- 产物：`dist/index.js`(ESM)、`dist/index.cjs`(CJS)、`dist/index.d.ts`、`dist/style.css`

> 注意：未配置 `license` 字段时，npm 会将其标记为 UNLICENSED，发布前请按需添加。

## 本地开发（demo）

```bash
npm run dev    # 启动本地 demo
npm run build  # 构建 demo 站点
```