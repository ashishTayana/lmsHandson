'use client'

import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { SummaryCardData } from '@/types/learner'

interface SummaryCardsProps {
  data?: SummaryCardData[]
  loading?: boolean
}

export function SummaryCards({ data, loading }: SummaryCardsProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="glass-card">
            <CardHeader className="pb-3">
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-16 mb-2" />
              <Skeleton className="h-3 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
      {data?.map((card, index) => (
        <Card key={index} className="glass-card">
          <CardHeader className="pb-3">
            <div className="flex items-center space-x-2">
              <card.icon className="h-5 w-5 text-primary" />
              <span className="text-sm font-medium text-muted-foreground">{card.label}</span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{card.value}</div>
            {card.description && (
              <p className="text-sm text-muted-foreground mt-1">{card.description}</p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}