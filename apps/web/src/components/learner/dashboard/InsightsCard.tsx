'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import Link from 'next/link'

interface InsightsCardProps {
  title: string
  ctaText: string
  href: string
}

export function InsightsCard({ title, ctaText, href }: InsightsCardProps) {
  return (
    <Card className="glass-card">
      <CardHeader>
        <CardTitle className="text-lg font-semibold">{title}</CardTitle>
      </CardHeader>
      <CardContent className="text-center py-6">
        <p className="text-muted-foreground mb-4">
          Your {title.toLowerCase()} will appear here soon.
        </p>
        <Button asChild variant="outline">
          <Link href={href}>{ctaText}</Link>
        </Button>
      </CardContent>
    </Card>
  )
}