'use client';

import React from 'react';
import { LearnerProgressTable } from './learner-progress-table';

export function TeachingLearners() {
  return (
    <LearnerProgressTable isLoading={false} />
  );
}

export default TeachingLearners;