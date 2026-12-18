import { memo, useEffect, useState } from 'react';
import { Button, Checkbox, Col, ColorPicker, DatePicker, Form, Input, Modal, Popconfirm, Row, Space, TimePicker } from 'antd';
import type { RuleObject } from 'antd/es/form';
import { PlusOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import type { CustomField, ScheduleRange } from '../types';
import { generateId } from '../utils/id';
import {
  CustomFieldsFormItem,
  collectCustomFields,
  validateCustomFields,
  type CustomFieldError,
} from './CustomFieldsItem';
import './pickers.less';

export const PRESET_COLORS = [
  '#f5222d',
  '#fa8c16',
  '#fadb14',
  '#52c41a',
  '#13c2c2',
  '#1677ff',
  '#722ed1',
  '#eb2f96',
];

interface ColorSwatchProps {
  value?: string;
  onChange?: (v: string) => void;
}

function ColorSwatchSelector({ value = PRESET_COLORS[5], onChange }: ColorSwatchProps) {
  const isCustom = !!value && !PRESET_COLORS.some((c) => c.toLowerCase() === value.toLowerCase());
  return (
    <div className="color-swatches">
      {PRESET_COLORS.map((c) => (
        <span
          key={c}
          className={`swatch ${value.toLowerCase() === c.toLowerCase() ? 'active' : ''}`}
          style={{ background: c }}
          onClick={() => onChange?.(c)}
        />
      ))}
      <ColorPicker
        value={value}
        onChange={(color) => onChange?.(color.toHexString())}
        presets={[{ label: '预设颜色', colors: PRESET_COLORS }]}
      >
        <span
          className={`swatch swatch-custom ${isCustom ? 'active' : ''}`}
          style={isCustom ? { background: value } : undefined}
          title="自定义颜色"
        >
          {!isCustom && <PlusOutlined />}
        </span>
      </ColorPicker>
    </div>
  );
}

export interface AddScheduleModalProps {
  open: boolean;
  editing: ScheduleRange | null;
  /** 新增时默认开始日期 */
  initialStart?: string;
  /** 新增时默认结束日期 */
  initialEnd?: string;
  onClose: () => void;
  onSave: (s: ScheduleRange) => void;
  onDelete: (id: string) => void;
}

export const AddScheduleModal = memo(function AddScheduleModal({
  open,
  editing,
  initialStart,
  initialEnd,
  onClose,
  onSave,
  onDelete,
}: AddScheduleModalProps) {
  const [form] = Form.useForm();
  const [customFields, setCustomFields] = useState<CustomField[]>([]);
  const [customFieldError, setCustomFieldError] = useState<CustomFieldError>(null);
  const [done, setDone] = useState(false);
  const isEdit = !!editing;

  useEffect(() => {
    if (!open) return;
    setCustomFields(editing?.customFields ?? []);
    setCustomFieldError(null);
    setDone(!!editing?.done);
    if (editing) {
      form.setFieldsValue({
        name: editing.name,
        start: dayjs(editing.start),
        end: dayjs(editing.end),
        startTime: editing.startTime ? dayjs(editing.startTime, 'HH:mm') : null,
        endTime: editing.endTime ? dayjs(editing.endTime, 'HH:mm') : null,
        color: editing.color,
      });
    } else {
      form.setFieldsValue({
        color: PRESET_COLORS[5],
        start: initialStart ? dayjs(initialStart) : dayjs(),
        end: initialEnd ? dayjs(initialEnd) : dayjs().add(1, 'day'),
        startTime: null,
        endTime: null,
      });
      form.resetFields(['name']);
    }
  }, [open, editing, initialStart, initialEnd, form]);

  const endRule: RuleObject = {
    validator: (_, value: Dayjs) => {
      const start = form.getFieldValue('start') as Dayjs | undefined;
      if (!value || !start || !value.isBefore(start, 'day')) return Promise.resolve();
      return Promise.reject(new Error('结束日期不能早于开始日期'));
    },
  };

  // 跨天校验：开始与结束日期不能为同一天（结束日期需晚于开始日期）；单日事项引导用户创建待办
  // 同时挂在 start/end 字段上，并通过 dependencies 在任一字段变更时互相触发校验
  const multiDayRule: RuleObject = {
    validator: () => {
      const start = form.getFieldValue('start') as Dayjs | undefined;
      const end = form.getFieldValue('end') as Dayjs | undefined;
      if (!start || !end) return Promise.resolve();
      if (end.isSame(start, 'day')) {
        return Promise.reject(new Error('日程必须跨天（结束日期需晚于开始日期）；单日事项请创建待办'));
      }
      return Promise.resolve();
    },
  };

  // 结束时间校验：与开始日期同天时，结束时间（缺省 24:00）不能早于开始时间（缺省 00:00）；时间最小粒度为 30 分钟（分钟只能为 00 或 30）
  // 注：multiDayRule 已禁止同天，该同天分支对新/编辑数据不会触发，保留作防御
  const endTimeRule: RuleObject = {
    validator: (_, value: Dayjs | null) => {
      const startDate = form.getFieldValue('start') as Dayjs | undefined;
      const endDate = form.getFieldValue('end') as Dayjs | undefined;
      if (!startDate || !endDate || !endDate.isSame(startDate, 'day')) return Promise.resolve();
      const startT = (form.getFieldValue('startTime') as Dayjs | undefined)?.format('HH:mm') ?? '00:00';
      const endT = (value as Dayjs | null)?.format('HH:mm') ?? '24:00';
      if (endT < startT) return Promise.reject(new Error('结束时间不能早于开始时间'));
      return Promise.resolve();
    },
  };

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const fieldError = validateCustomFields(customFields);
    if (fieldError) {
      setCustomFieldError(fieldError);
      return;
    }
    const validFields = collectCustomFields(customFields);
    const startTime = values.startTime as Dayjs | null;
    const endTime = values.endTime as Dayjs | null;
    onSave({
      id: editing?.id ?? generateId(),
      name: (values.name as string).trim(),
      start: (values.start as Dayjs).format('YYYY-MM-DD'),
      end: (values.end as Dayjs).format('YYYY-MM-DD'),
      startTime: startTime ? startTime.format('HH:mm') : undefined,
      endTime: endTime ? endTime.format('HH:mm') : undefined,
      color: values.color as string,
      // 日程跨天重复出现在多天，完成状态放在编辑弹窗底部统一标记（整条日程生效）
      ...(done ? { done: true } : {}),
      customFields: validFields.length ? validFields : undefined,
    });
    onClose();
  };

  const handleDelete = () => {
    if (editing) onDelete(editing.id);
    onClose();
  };

  return (
    <Modal
      className="calendar-modal"
      classNames={{ mask: 'calendar-modal-mask' }}
      title={isEdit ? '编辑日程' : '添加日程'}
      open={open}
      onCancel={onClose}
      okText="保存"
      cancelText="取消"
      forceRender
      footer={
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
          <Checkbox checked={done} onChange={(e) => setDone(e.target.checked)}>
            已完成
          </Checkbox>
          <Space>
            {isEdit && (
              <Popconfirm
                title="删除日程"
                description="确定要删除这条日程吗？"
                okText="删除"
                cancelText="取消"
                okButtonProps={{ danger: true }}
                classNames={{ root: 'calendar-popconfirm' }}
                onConfirm={handleDelete}
              >
                <Button danger autoInsertSpace={false}>
                  删除
                </Button>
              </Popconfirm>
            )}
            <Button autoInsertSpace={false} onClick={onClose}>取消</Button>
            <Button type="primary" autoInsertSpace={false} onClick={handleOk}>
              保存
            </Button>
          </Space>
        </div>
      }
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item label="日程名称" name="name" rules={[{ required: true, message: '请输入日程名称' }, { max: 30 }]}>
          <Input placeholder="如：北京行程" maxLength={30} />
        </Form.Item>
                <Row gutter={8}>
          <Col span={12}>
            <Form.Item
              label="开始日期"
              name="start"
              dependencies={['end']}
              rules={[{ required: true, message: '请选择开始日期' }, multiDayRule]}
            >
              <DatePicker
                style={{ width: '100%' }}
                format="YYYY-MM-DD"
                classNames={{ popup: { root: 'calendar-picker-popup' } }}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label="开始时间" name="startTime">
              <TimePicker
                style={{ width: '100%' }}
                format="HH:mm"
                minuteStep={30}
                placeholder="首日开始时间，可选"
                allowClear
                classNames={{ popup: { root: 'calendar-picker-popup' } }}
              />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={8}>
          <Col span={12}>
            <Form.Item
              label="结束日期"
              name="end"
              dependencies={['start']}
              rules={[{ required: true, message: '请选择结束日期' }, endRule, multiDayRule]}
            >
              <DatePicker
                style={{ width: '100%' }}
                format="YYYY-MM-DD"
                classNames={{ popup: { root: 'calendar-picker-popup' } }}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label="结束时间" name="endTime" rules={[endTimeRule]}>
              <TimePicker
                style={{ width: '100%' }}
                format="HH:mm"
                minuteStep={30}
                placeholder="末日结束时间，可选"
                allowClear
                classNames={{ popup: { root: 'calendar-picker-popup' } }}
              />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item label="颜色标记" name="color" initialValue={PRESET_COLORS[5]}>
          <ColorSwatchSelector />
        </Form.Item>
        <CustomFieldsFormItem
          value={customFields}
          error={customFieldError}
          onChange={(next) => {
            setCustomFields(next);
            setCustomFieldError(null);
          }}
        />
      </Form>
    </Modal>
  );
});