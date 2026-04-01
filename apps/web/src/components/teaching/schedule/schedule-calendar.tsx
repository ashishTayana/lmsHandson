'use client';

import React, { useState, useMemo } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock, Users, MapPin } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface ScheduleEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  type: string;
  status: string;
  courseId: string;
  batchId: string;
  courseName?: string;
  batchName?: string;
  location?: string;
  attendees?: number;
}

interface ScheduleCalendarProps {
  events: ScheduleEvent[];
  view: 'week' | 'month';
  onViewChange: (view: 'week' | 'month') => void;
  onEventClick: (event: ScheduleEvent) => void;
  onDateSelect: (date: Date) => void;
  selectedDate: Date;
  isLoading?: boolean;
}

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

function getWeekDates(date: Date): Date[] {
  const week = [];
  const startOfWeek = new Date(date);
  const day = startOfWeek.getDay();
  startOfWeek.setDate(startOfWeek.getDate() - day);
  
  for (let i = 0; i < 7; i++) {
    const weekDate = new Date(startOfWeek);
    weekDate.setDate(startOfWeek.getDate() + i);
    week.push(weekDate);
  }
  
  return week;
}

function getMonthDates(date: Date): Date[] {
  const year = date.getFullYear();
  const month = date.getMonth();
  
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startDate = new Date(firstDay);
  const endDate = new Date(lastDay);
  
  // Start from the Sunday of the week containing the first day
  startDate.setDate(firstDay.getDate() - firstDay.getDay());
  
  // End on the Saturday of the week containing the last day
  endDate.setDate(lastDay.getDate() + (6 - lastDay.getDay()));
  
  const dates = [];
  const currentDate = new Date(startDate);
  
  while (currentDate <= endDate) {
    dates.push(new Date(currentDate));
    currentDate.setDate(currentDate.getDate() + 1);
  }
  
  return dates;
}

function getEventsForDate(events: ScheduleEvent[], date: Date): ScheduleEvent[] {
  return events.filter(event => {
    const eventDate = new Date(event.start);
    return eventDate.toDateString() === date.toDateString();
  });
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getStatusColor(status: string): string {
  switch (status.toLowerCase()) {
    case 'upcoming': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
    case 'active': return 'bg-green-500/20 text-green-400 border-green-500/30';
    case 'completed': return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
    case 'cancelled': return 'bg-red-500/20 text-red-400 border-red-500/30';
    default: return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30';
  }
}

function EventCard({ event, onClick }: { event: ScheduleEvent; onClick: (event: ScheduleEvent) => void }) {
  return (
    <div 
      className={cn(
        "p-2 rounded-lg cursor-pointer transition-all duration-200 hover:scale-105",
        "bg-gradient-to-r from-gray-800/60 to-gray-700/60 backdrop-blur-sm",
        "border border-gray-600/30 hover:border-cyan-400/50"
      )}
      onClick={() => onClick(event)}
    >
      <div className="flex items-center justify-between mb-1">
        <h4 className="text-xs font-medium text-white truncate">{event.title}</h4>
        <Badge variant="outline" className={cn("text-xs px-1 py-0", getStatusColor(event.status))}>
          {event.status}
        </Badge>
      </div>
      <div className="flex items-center gap-1 text-xs text-gray-400 mb-1">
        <Clock className="h-3 w-3" />
        <span>{formatTime(event.start)} - {formatTime(event.end)}</span>
      </div>
      {event.courseName && (
        <div className="text-xs text-gray-300 truncate">{event.courseName}</div>
      )}
      {event.batchName && (
        <div className="text-xs text-gray-400 truncate">{event.batchName}</div>
      )}
    </div>
  );
}

export function ScheduleCalendar({ 
  events, 
  view, 
  onViewChange, 
  onEventClick, 
  onDateSelect, 
  selectedDate,
  isLoading = false 
}: ScheduleCalendarProps) {
  const [currentDate, setCurrentDate] = useState(selectedDate);

  const dates = useMemo(() => {
    return view === 'week' ? getWeekDates(currentDate) : getMonthDates(currentDate);
  }, [currentDate, view]);

  const eventsMap = useMemo(() => {
    const map = new Map<string, ScheduleEvent[]>();
    dates.forEach(date => {
      const dayEvents = getEventsForDate(events, date);
      map.set(date.toDateString(), dayEvents);
    });
    return map;
  }, [events, dates]);

  const navigatePrevious = () => {
    const newDate = new Date(currentDate);
    if (view === 'week') {
      newDate.setDate(newDate.getDate() - 7);
    } else {
      newDate.setMonth(newDate.getMonth() - 1);
    }
    setCurrentDate(newDate);
  };

  const navigateNext = () => {
    const newDate = new Date(currentDate);
    if (view === 'week') {
      newDate.setDate(newDate.getDate() + 7);
    } else {
      newDate.setMonth(newDate.getMonth() + 1);
    }
    setCurrentDate(newDate);
  };

  const today = new Date();
  const isToday = (date: Date) => date.toDateString() === today.toDateString();
  const isCurrentMonth = (date: Date) => date.getMonth() === currentDate.getMonth();

  if (isLoading) {
    return (
      <Card className="bg-gradient-to-br from-gray-900/40 to-gray-800/40 backdrop-blur-sm border-gray-700/50">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="h-6 w-32 bg-gray-600/30 rounded animate-pulse" />
            <div className="flex gap-2">
              <div className="h-8 w-20 bg-gray-600/30 rounded animate-pulse" />
              <div className="h-8 w-20 bg-gray-600/30 rounded animate-pulse" />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 gap-2 mb-4">
            {DAYS_OF_WEEK.map((day) => (
              <div key={day} className="h-4 bg-gray-600/30 rounded animate-pulse" />
            ))}
          </div>
          <div className="grid grid-cols-7 gap-2 min-h-[400px]">
            {Array.from({ length: 35 }).map((_, i) => (
              <div key={i} className="h-20 bg-gray-600/30 rounded animate-pulse" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-gradient-to-br from-gray-900/40 to-gray-800/40 backdrop-blur-sm border-gray-700/50">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <CardTitle className="text-white flex items-center gap-2">
              <Calendar className="h-5 w-5 text-cyan-400" />
              {view === 'week' ? 'Week View' : 'Month View'}
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={navigatePrevious}
                className="text-gray-400 hover:text-white hover:bg-gray-700/50"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-white font-medium min-w-[200px] text-center">
                {currentDate.toLocaleDateString('en-US', { 
                  month: 'long', 
                  year: 'numeric',
                  ...(view === 'week' && { day: 'numeric' })
                })}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={navigateNext}
                className="text-gray-400 hover:text-white hover:bg-gray-700/50"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant={view === 'week' ? 'default' : 'outline'}
              size="sm"
              onClick={() => onViewChange('week')}
              className={cn(
                view === 'week' 
                  ? "bg-cyan-500 hover:bg-cyan-600 text-white"
                  : "text-gray-300 border-gray-600 hover:bg-gray-700/50"
              )}
            >
              Week
            </Button>
            <Button
              variant={view === 'month' ? 'default' : 'outline'}
              size="sm"
              onClick={() => onViewChange('month')}
              className={cn(
                view === 'month' 
                  ? "bg-cyan-500 hover:bg-cyan-600 text-white"
                  : "text-gray-300 border-gray-600 hover:bg-gray-700/50"
              )}
            >
              Month
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {/* Days of Week Header */}
        <div className="grid grid-cols-7 gap-2 mb-4">
          {DAYS_OF_WEEK.map((day) => (
            <div key={day} className="text-center text-sm font-medium text-gray-400 py-2">
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className={cn(
          "grid grid-cols-7 gap-2",
          view === 'month' ? "min-h-[400px]" : "min-h-[300px]"
        )}>
          {dates.map((date) => {
            const dayEvents = eventsMap.get(date.toDateString()) || [];
            const isSelected = date.toDateString() === selectedDate.toDateString();
            
            return (
              <div
                key={date.toDateString()}
                className={cn(
                  "border rounded-lg p-2 cursor-pointer transition-all duration-200",
                  "hover:border-cyan-400/50 hover:bg-gray-800/30",
                  isToday(date) && "border-cyan-400 bg-cyan-500/10",
                  isSelected && "border-purple-400 bg-purple-500/10",
                  view === 'month' && !isCurrentMonth(date) && "opacity-40",
                  "border-gray-600/30 bg-gray-800/20"
                )}
                onClick={() => onDateSelect(date)}
              >
                <div className={cn(
                  "text-sm font-medium mb-2",
                  isToday(date) ? "text-cyan-400" : "text-white",
                  view === 'month' && !isCurrentMonth(date) && "text-gray-500"
                )}>
                  {date.getDate()}
                </div>
                
                <div className="space-y-1 max-h-20 overflow-y-auto">
                  {dayEvents.slice(0, view === 'month' ? 2 : 4).map((event) => (
                    <EventCard key={event.id} event={event} onClick={onEventClick} />
                  ))}
                  {dayEvents.length > (view === 'month' ? 2 : 4) && (
                    <div className="text-xs text-gray-400 text-center py-1">
                      +{dayEvents.length - (view === 'month' ? 2 : 4)} more
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}