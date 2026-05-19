import React from 'react';
import TodayLeaveRequestsPanel, {
  type TodayLeaveRequestsPanelProps,
} from '../../../components/leave/TodayLeaveRequestsPanel';

const HRTodayLeaveRequest: React.FC<TodayLeaveRequestsPanelProps> = (props) => (
  <TodayLeaveRequestsPanel {...props} enableCompanyFilter={false} showCompanyColumn={false} />
);

export default HRTodayLeaveRequest;

