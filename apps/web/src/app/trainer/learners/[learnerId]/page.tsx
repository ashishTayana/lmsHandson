'use client';

import { LearnerProfileView } from '@/components/learners/learner-profile-view';

interface TrainerLearnerProfilePageProps {
  params: {
    learnerId: string;
  };
}

export default function TrainerLearnerProfilePage({ params }: TrainerLearnerProfilePageProps) {
  return (
    <div className="space-y-6">
      <LearnerProfileView learnerId={params.learnerId} backHref="/trainer/learners" />
    </div>
  );
}
