'use client';

import React from 'react';
import { PunchWorkbench } from '@/components/attendance/PunchWorkbench';

export default function MyAttendancePage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-heading text-xl font-bold text-ink">
          My Punch In / Out & Salary Slips
        </h2>
        <p className="text-xs text-inkMuted">
          Capture your selfie photo first, confirm GPS location, and punch in or out for your shift.
        </p>
      </div>
      <PunchWorkbench />
    </div>
  );
}
