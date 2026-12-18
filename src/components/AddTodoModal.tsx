import { memo, useEffect, useState } from 'react';
import { Button, Checkbox, Col, DatePicker, Form, Input, Modal, Popconfirm, Row, Space, TimePicker } from 'antd';
import { StopOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import type { CustomField, DailyTodo } from '../types';
import { generateId } from '../utils/id';
import type { IconItem } from './Calendar/types';
import {
  CustomFieldsFormItem,
  collectCustomFields,
  validateCustomFields,
  type CustomFieldError,
} from './CustomFieldsItem';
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
        <StopOutlined />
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

export interface AddTodoModalProps {
  open: boolean;
  editing: DailyTodo | null;
  /** 新增时默认日期 */
  initialDate?: string;
  /** 外部传入的图标列表 */
  icons: IconItem[];
  onClose: () => void;
  onSave: (t: DailyTodo) => void;
  onDelete: (id: string) => void;
}

export const AddTodoModal = memo(function AddTodoModal({
  open,
  editing,
  initialDate,
  icons,
  onClose,
  onSave,
  onDelete,
}: AddTodoModalProps) {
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
  }, [open, editing, initialDate, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const fieldError = validateCustomFields(customFields);
    if (fieldError) {
      setCustomFieldError(fieldError);
      return;
    }
    const validFields = collectCustomFields(customFields);
    const timeRange = values.timeRange as [Dayjs, Dayjs] | null;
    onSave({
      id: editing?.id ?? generateId(),
      icon: icons.length > 0 ? ((values.icon as string | undefined) || undefined) : editing?.icon,
      date: (values.date as Dayjs).format('YYYY-MM-DD'),
      name: (values.name as string).trim(),
      startTime: timeRange?.[0] ? timeRange[0].format('HH:mm') : undefined,
      endTime: timeRange?.[1] ? timeRange[1].format('HH:mm') : undefined,
      // 详情面板勾选框与弹窗底部勾选框共用同一完成状态，保存时统一回写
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
      title={isEdit ? '编辑待办' : '添加待办'}
      open={open}
      onOk={handleOk}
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
                title="删除待办"
                description="确定要删除这条待办吗？"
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
        <Row gutter={8}>
          <Col span={10}>
            <Form.Item label="日期" name="date" rules={[{ required: true, message: '请选择日期' }]}>
              <DatePicker
                style={{ width: '100%' }}
                format="YYYY-MM-DD"
                classNames={{ popup: { root: 'calendar-picker-popup' } }}
              />
            </Form.Item>
          </Col>
          <Col span={14}>
            <Form.Item label="时间（可选）" name="timeRange">
              <TimePicker.RangePicker
                style={{ width: '100%' }}
                format="HH:mm"
                minuteStep={30}
                placeholder={['开始时间', '结束时间']}
                allowClear
                classNames={{ popup: { root: 'calendar-picker-popup' } }}
              />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item label="待办名称" name="name" rules={[{ required: true, message: '请输入待办名称' }, { max: 30 }]}>
          <Input placeholder="如：需求评审" maxLength={30} />
        </Form.Item>
        {icons.length > 0 && (
          <Form.Item label="图标（可选）" name="icon">
            <IconSelector icons={icons} />
          </Form.Item>
        )}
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