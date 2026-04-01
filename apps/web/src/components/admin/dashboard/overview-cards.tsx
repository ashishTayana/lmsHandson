'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  Users, 
  BookOpen, 
  GraduationCap, 
  Award,
  TrendingUp,
  TrendingDown,
  Minus,
  ArrowRight
} from 'lucide-react';

interface OverviewCardProps {
  title: string;
  value: number | string;
  change?: {
    value: number;
    trend: 'up' | 'down' | 'neutral';
    period: string;
  };
  icon: React.ReactNode;
  color: 'primary' | 'success' | 'warning' | 'info';
  description?: string;
  onClick?: () => void;
  href?: string;
}

const colorClasses = {
  primary: {
    iconBg: 'bg-primary/15 border-primary/30',
    iconColor: 'text-primary',
    cardHover: 'hover:border-primary/40',
    gradient: 'from-primary/15 to-transparent'
  },
  success: {
    iconBg: 'bg-emerald-500/15 border-emerald-500/30',
    iconColor: 'text-emerald-400',
    cardHover: 'hover:border-emerald-400/50',
    gradient: 'from-emerald-500/15 to-transparent'
  },
  warning: {
    iconBg: 'bg-amber-400/15 border-amber-400/30',
    iconColor: 'text-amber-300',
    cardHover: 'hover:border-amber-400/50',
    gradient: 'from-amber-400/15 to-transparent'
  },
  info: {
    iconBg: 'bg-sky-500/15 border-sky-500/30',
    iconColor: 'text-sky-300',
    cardHover: 'hover:border-sky-400/50',
    gradient: 'from-sky-500/15 to-transparent'
  }
} as const;

function OverviewCard({ 
  title, 
  value, 
  change, 
  icon, 
  color, 
  description, 
  onClick, 
  href 
}: OverviewCardProps) {
  const router = useRouter();
  const colors = colorClasses[color];

  const handleClick = () => {
    if (onClick) {
      onClick();
    } else if (href) {
      router.push(href);
    }
  };

  const getTrendIcon = () => {
    if (!change) return null;
    
    switch (change.trend) {
      case 'up':
        return <TrendingUp className="h-4 w-4 text-emerald-400" />;
      case 'down':
        return <TrendingDown className="h-4 w-4 text-rose-400" />;
      default:
        return <Minus className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getTrendColor = () => {
    if (!change) return 'text-muted-foreground';
    
    switch (change.trend) {
      case 'up':
        return 'text-emerald-400';
      case 'down':
        return 'text-rose-400';
      default:
        return 'text-muted-foreground';
    }
  };

  return (
    <Card 
      className={`glass-card border-border/30 ${colors.cardHover} transition-all duration-300 group cursor-pointer bg-gradient-to-br ${colors.gradient} relative overflow-hidden`}
      onClick={handleClick}
    >
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-5">
        <div className="absolute -right-4 -top-4 h-24 w-24 rounded-full bg-current" />
        <div className="absolute -right-8 -bottom-8 h-32 w-32 rounded-full bg-current" />
      </div>

      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground group-hover:text-foreground transition-colors">
          {title}
        </CardTitle>
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl border ${colors.iconBg} group-hover:scale-110 transition-transform duration-200`}>
          <div className={colors.iconColor}>
            {icon}
          </div>
        </div>
      </CardHeader>

      <CardContent className="relative">
        <div className="space-y-2">
          <div className="text-2xl font-bold text-foreground group-hover:text-foreground/90 transition-colors">
            {typeof value === 'number' ? value.toLocaleString() : value}
          </div>
          
          {change && (
            <div className="flex items-center space-x-2">
              {getTrendIcon()}
              <span className={`text-sm font-medium ${getTrendColor()}`}>
                {change.value > 0 ? '+' : ''}{change.value}%
              </span>
              <span className="text-xs text-muted-foreground">{change.period}</span>
            </div>
          )}
          
          {description && (
            <p className="text-xs text-muted-foreground mt-1">{description}</p>
          )}
        </div>

        {/* Hover Effect Arrow */}
        <div className="absolute bottom-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <ArrowRight className="h-4 w-4 text-muted-foreground/60" />
        </div>
      </CardContent>
    </Card>
  );
}

interface OverviewCardsProps {
  totalUsers: number;
  publishedCourses: number;
  activeBatches: number;
  certificatesThisMonth: number;
  isLoading?: boolean;
}

export function OverviewCards({ 
  totalUsers, 
  publishedCourses, 
  activeBatches, 
  certificatesThisMonth, 
  isLoading 
}: OverviewCardsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="glass-panel animate-pulse">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="h-4 bg-slate-200 rounded w-24" />
                <div className="h-10 w-10 bg-slate-200 rounded-xl" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-8 bg-slate-200 rounded w-16 mb-2" />
              <div className="h-4 bg-slate-200 rounded w-20" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const cards = [
    {
      title: 'Total Active Users',
      value: totalUsers,
      change: {
        value: 12,
        trend: 'up' as const,
        period: 'this month'
      },
      icon: <Users className="h-5 w-5" />,
      color: 'primary' as const,
      description: 'Learners, instructors, and admins',
      href: '/admin/users'
    },
    {
      title: 'Published Courses',
      value: publishedCourses,
      change: {
        value: 8,
        trend: 'up' as const,
        period: 'this month'
      },
      icon: <BookOpen className="h-5 w-5" />,
      color: 'info' as const,
      description: 'Active learning programs',
      href: '/admin/courses'
    },
    {
      title: 'Active Batches',
      value: activeBatches,
      change: {
        value: 3,
        trend: 'up' as const,
        period: 'this week'
      },
      icon: <GraduationCap className="h-5 w-5" />,
      color: 'success' as const,
      description: 'Ongoing learning groups',
      href: '/admin/batches'
    },
    {
      title: 'Certificates Issued',
      value: certificatesThisMonth,
      change: {
        value: 24,
        trend: 'up' as const,
        period: 'this month'
      },
      icon: <Award className="h-5 w-5" />,
      color: 'warning' as const,
      description: 'Monthly achievements',
      href: '/admin/certificates'
    }
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {cards.map((card, index) => (
        <OverviewCard key={index} {...card} />
      ))}
    </div>
  );
}