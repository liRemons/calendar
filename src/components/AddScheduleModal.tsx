import { useEffect } from 'react';
import { Button, DatePicker, Form, Input, Modal, Space, TimePicker } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import type { DailySchedule } from '../types';
import type { IconItem } from './Calendar/types';
import './pickers.less';

interface IconSelectorProps {
  icons: IconItem[];
  value?: string;
  onChange?: (v?: string) => void;
}

function IconSelector({ icons, value, onChange }: IconSelectorProps) {
  return (
    <div className="emoji-grid">
      <span
        className={!value ? 'emoji-item active' : 'emoji-item'}
        onClick={() => onChange?.(undefined)}
        title="无图标"
      >
        —
      </span>
      {icons.map(({ key, icon, tip }) => (
        <span
          key={key}
          className={value === key ? 'emoji-item active' : 'emoji-item'}
          onClick={() => onChange?.(key)}
          title={tip}
        >
          {icon}
        </span>
      ))}
    </div>
  );
}

export interface AddScheduleModalProps {
  open: boolean;
  editing: DailySchedule | null;
  /** 新增时默认日期 */
  initialDate?: string;
  /** 外部传入的图标列表 */
  icons: IconItem[];
  onClose: () => void;
  onSave: (s: DailySchedule) => void;
  onDelete: (id: string) => void;
}

export function AddScheduleModal({
  open,
  editing,
  initialDate,
  icons,
  onClose,
  onSave,
  onDelete,
}: AddScheduleModalProps) {
  const [form] = Form.useForm();
  const isEdit = !!editing;

  useEffect(() => {
    if (!open) return;
    setTimeout(() => {
      if (editing) {
        form.setFieldsValue({
          icon: editing.icon,
          date: dayjs(editing.date),
          name: editing.name,
          // 单边时间也要还原（只填开始或只填结束），否则编辑保存会把已有时间丢掉
          timeRange:
            editing.startTime || editing.endTime
              ? [
                  editing.startTime ? dayjs(editing.startTime, 'HH:mm') : null,
                  editing.endTime ? dayjs(editing.endTime, 'HH:mm') : null,
                ]
              : null,
        });
      } else {
        form.setFieldsValue({
          icon: undefined,
          date: initialDate ? dayjs(initialDate) : dayjs(),
          timeRange: null,
        });
        form.resetFields(['name']);
      }
    }, 100)
  }, [open, editing, initialDate, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const timeRange = values.timeRange as [Dayjs, Dayjs] | null;
    onSave({
      id: editing?.id ?? crypto.randomUUID(),
      icon: (values.icon as string | undefined) || undefined,
      date: (values.date as Dayjs).format('YYYY-MM-DD'),
      name: (values.name as string).trim(),
      startTime: timeRange?.[0] ? timeRange[0].format('HH:mm') : undefined,
      endTime: timeRange?.[1] ? timeRange[1].format('HH:mm') : undefined,
    });
    onClose();
  };

  const handleDelete = () => {
    if (editing) onDelete(editing.id);
    onClose();
  };

  return (
    <Modal
      title={isEdit ? '编辑日程' : '添加日程'}
      open={open}
      onOk={handleOk}
      onCancel={onClose}
      okText="保存"
      cancelText="取消"
      destroyOnClose
      footer={
        <Space>
          {isEdit && (
            <Button danger onClick={handleDelete}>
              删除
            </Button>
          )}
          <Button onClick={onClose}>取消</Button>
          <Button type="primary" onClick={handleOk}>
            保存
          </Button>
        </Space>
      }
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item label="日期" name="date" rules={[{ required: true, message: '请选择日期' }]}>
          <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
        </Form.Item>
        <Form.Item label="时间范围" name="timeRange">
          <TimePicker.RangePicker
            style={{ width: '100%' }}
            format="HH:mm"
            minuteStep={30}
            placeholder={['开始时间', '结束时间']}
            allowClear
          />
        </Form.Item>
        <Form.Item label="名称" name="name" rules={[{ required: true, message: '请输入名称' }, { max: 30 }]}>
          <Input placeholder="如：牙医复诊" maxLength={30} />
        </Form.Item>
        <Form.Item label="图标（可选）" name="icon">
          <IconSelector icons={icons} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
