import ShiftPresetCard from './ShiftPresetCard';
import WorkRulesCard from './WorkRulesCard';

const WorkSettings = () => (
  <div className="grid items-start gap-4 xl:grid-cols-2">
    <ShiftPresetCard />
    <WorkRulesCard />
  </div>
);

export default WorkSettings;
