import { Button, Form, Input } from 'antd';
import { DeleteOutlined, EyeInvisibleOutlined, EyeOutlined, PlusOutlined } from '@ant-design/icons';
import type { CustomField } from '../types';

export type CustomFieldError = {
  index: number;
  field: 'label' | 'value';
  message: string;
} | null;

interface CustomFieldsEditorProps {
  value: CustomField[];
  onChange: (next: CustomField[]) => void;
  error?: CustomFieldError;
}

/** 受控的自定义字段编辑器（label / value 动态列表） */
export function CustomFieldsFormItem({ value, onChange, error }: CustomFieldsEditorProps) {
  const update = (index: number, patch: Partial<CustomField>) => {
    onChange(value.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  };

  const remove = (index: number) => {
    onChange(value.filter((_, i) => i !== index));
  };

  return (
    <Form.Item label="自定义字段（可选）" className="custom-fields-form-item">
      <div className="custom-fields">
        {value.map((f, i) => (
          <div className="custom-field-block" key={i}>
            <div className="custom-field-row">
              <div className="custom-field-item">
                <Input
                  placeholder="字段名，如：地点"
                  maxLength={20}
                  value={f.label}
                  status={error && error.index === i && error.field === 'label' ? 'error' : undefined}
                  onChange={(e) => update(i, { label: e.target.value })}
                />
              </div>
              <span className="custom-field-sep">:</span>
              <div className="custom-field-item">
                <Input
                  placeholder="字段值，如：上海"
                  maxLength={100}
                  value={f.value}
                  status={error && error.index === i && error.field === 'value' ? 'error' : undefined}
                  onChange={(e) => update(i, { value: e.target.value })}
                />
              </div>
              <Button
                type="text"
                icon={f.showOutside ? <EyeOutlined /> : <EyeInvisibleOutlined />}
                className={`custom-field-toggle${f.showOutside ? ' active' : ''}`}
                onClick={() => update(i, { showOutside: !f.showOutside })}
                aria-label={f.showOutside ? '取消展示在外侧' : '展示在外侧'}
                aria-pressed={!!f.showOutside}
                title={f.showOutside ? '展示在外侧（点击取消）' : '不展示在外侧（点击开启）'}
              />
              <Button
                type="text"
                danger
                icon={<DeleteOutlined />}
                className="custom-field-remove"
                onClick={() => remove(i)}
                aria-label="删除自定义字段"
                title="删除"
              />
            </div>
            {error && error.index === i && <div className="custom-field-error">{error.message}</div>}
          </div>
        ))}
        <Button
          type="dashed"
          block
          icon={<PlusOutlined />}
          onClick={() => onChange([...value, { label: '', value: '', showOutside: false }])}
        >
          添加自定义字段
        </Button>
      </div>
    </Form.Item>
  );
}

/** 校验自定义字段：每行 label 与 value 需成对填写（全空行忽略） */
export function validateCustomFields(fields: CustomField[]): CustomFieldError {
  for (let i = 0; i < fields.length; i++) {
    const label = (fields[i]?.label ?? '').trim();
    const value = (fields[i]?.value ?? '').trim();
    if (!label && !value) continue;
    if (!label) return { index: i, field: 'label', message: '请输入 label' };
    if (!value) return { index: i, field: 'value', message: '请输入 value' };
  }
  return null;
}

/** 收集有效自定义字段（裁剪空白并过滤空行） */
export function collectCustomFields(fields: CustomField[]): CustomField[] {
  return fields
    .map((f) => {
      const label = (f?.label ?? '').trim();
      const value = (f?.value ?? '').trim();
      return {
        label,
        value,
        ...(f?.showOutside ? { showOutside: true } : {}),
      };
    })
    .filter((f) => f.label && f.value);
}