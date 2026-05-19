import React from 'react';
import TodayLeaveRequestsPanel, {
  type TodayLeaveRequestsPanelProps,
} from '../../../components/leave/TodayLeaveRequestsPanel';

const TodayLeaveRequest: React.FC<TodayLeaveRequestsPanelProps> = (props) => (
  <TodayLeaveRequestsPanel {...props} enableCompanyFilter showCompanyColumn />
);

export type { TodayLeaveRequestsPanelProps as TodayLeaveRequestProps };
export default TodayLeaveRequest;

