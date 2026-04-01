'use client';

import { LearnerProfileView } from '@/components/learners/learner-profile-view';

interface AdminLearnerProfilePageProps {
  params: {
    learnerId: string;
  };
}

export default function AdminLearnerProfilePage({ params }: AdminLearnerProfilePageProps) {
  return (
    <div className="space-y-6">
      <LearnerProfileView learnerId={params.learnerId} backHref="/admin/learners" />
    </div>
  );
}
