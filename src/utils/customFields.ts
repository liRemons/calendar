import type { CustomField } from '../types';

/** 过滤并裁剪自定义字段（用于展示） */
export function getValidCustomFields(fields?: CustomField[]): CustomField[] {
  if (!fields?.length) return [];
  return fields
    .map((f) => ({
      label: (f?.label ?? '').trim(),
      value: (f?.value ?? '').trim(),
      showOutside: !!f?.showOutside,
    }))
    .filter((f) => f.label || f.value);
}

/** 自定义字段格式化为多行文本：["label：value", ...] */
export function formatCustomFields(fields?: CustomField[]): string[] {
  return getValidCustomFields(fields).map((f) => `${f.label}：${f.value}`);
}

/** 仅取需要在「外侧」（日历横条/日期格内）直接展示的自定义字段 */
export function getOutsideCustomFields(fields?: CustomField[]): CustomField[] {
  return getValidCustomFields(fields).filter((f) => f.showOutside && f.label && f.value);
}

/** 外侧展示文案：如 ["地点：上海", "联系人：王经理"] */
export function formatOutsideCustomFields(fields?: CustomField[]): string[] {
  return getOutsideCustomFields(fields).map((f) => `${f.label}：${f.value}`);
}

/** Tooltip 内容行：首行 + 自定义字段行 */
export function getItemTipLines(firstLine: string, fields?: CustomField[]): string[] {
  return [firstLine, ...formatCustomFields(fields)];
}