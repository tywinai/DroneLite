import React from 'react';
import { useTranslation } from 'react-i18next';

export default function DiagnosticsModule() {
  const { t } = useTranslation('diagnostics');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">{t('title')}</h1>
        <p className="text-secondary-600">{t('description')}</p>
      </div>

      <div className="card">
        <div className="card-body">
          <p className="text-center text-secondary-500">
            故障诊断模块开发中...
          </p>
        </div>
      </div>
    </div>
  );
}
