import { useState } from 'react';

import { useUniformStockQuery } from '../../api/queries';
import { groupStock } from '../../model/uniform';

import UniformStaff from './UniformStaff';
import UniformStock from './UniformStock';

import QueryState from '@/shared/components/ui/QueryState';
import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';

const UniformManagement = () => {
  const [view, setView] = useState<'staff' | 'stock'>('staff');
  const query = useUniformStockQuery();
  const categories = groupStock(query.data ?? []);

  return (
    <div className="space-y-4">
      <SegmentedTabs
        aria-label="유니폼 보기"
        className="w-full sm:w-72"
        items={[
          { key: 'staff', label: '지급·반납' },
          { key: 'stock', label: '재고' },
        ]}
        value={view}
        onChange={setView}
      />
      <QueryState query={query}>
        {view === 'staff' ? (
          <UniformStaff categories={categories} />
        ) : (
          <UniformStock categories={categories} />
        )}
      </QueryState>
    </div>
  );
};

export default UniformManagement;
