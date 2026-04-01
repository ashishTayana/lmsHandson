'use client'

import React, { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Calendar } from 'lucide-react'
import { cn } from '@/lib/utils'

interface DateTimePickerProps {
  value?: Date
  onChange: (date: Date | undefined) => void
  placeholder?: string
  required?: boolean
  disabled?: boolean
  className?: string
  minDate?: Date
  label?: string
  description?: string
}

export function DateTimePicker({
  value,
  onChange,
  placeholder = 'Select date and time',
  required = false,
  disabled = false,
  className,
  minDate,
  label,
  description
}: DateTimePickerProps) {
  const [dateInput, setDateInput] = useState(
    value ? value.toISOString().slice(0, 16) : ''
  )

  const handleDateTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value
    setDateInput(inputValue)
    
    if (inputValue) {
      const date = new Date(inputValue)
      if (!isNaN(date.getTime())) {
        onChange(date)
      } else {
        onChange(undefined)
      }
    } else {
      onChange(undefined)
    }
  }

  // Format display value
  const formatDateTime = (date: Date) => {
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  // Get minimum datetime string for input
  const getMinDateTimeString = () => {
    const min = minDate || new Date()
    return min.toISOString().slice(0, 16)
  }

  return (
    <div className="space-y-2">
      {label && (
        <Label htmlFor="datetime-picker" className="text-sm font-medium">
          {label} {required && <span className="text-red-500">*</span>}
        </Label>
      )}
      
      <div className="relative">
        <Input
          id="datetime-picker"
          type="datetime-local"
          value={dateInput}
          onChange={handleDateTimeChange}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          min={getMinDateTimeString()}
          className={cn(
            "pl-10",
            className
          )}
        />
        <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
      </div>

      {description && (
        <p className="text-xs text-muted-foreground">
          {description}
        </p>
      )}

      {value && (
        <div className="text-xs text-muted-foreground">
          Selected: {formatDateTime(value)}
        </div>
      )}
    </div>
  )
}

// Helper hook for managing datetime state with validation
export function useDateTimePicker(
  initialValue?: Date,
  minDate?: Date,
  maxDate?: Date
) {
  const [value, setValue] = useState<Date | undefined>(initialValue)
  const [error, setError] = useState<string>('')

  const handleChange = (date: Date | undefined) => {
    setError('')
    
    if (!date) {
      setValue(undefined)
      return
    }

    // Validate min date
    if (minDate && date < minDate) {
      setError(`Date must be after ${minDate.toLocaleDateString()}`)
      return
    }

    // Validate max date  
    if (maxDate && date > maxDate) {
      setError(`Date must be before ${maxDate.toLocaleDateString()}`)
      return
    }

    setValue(date)
  }

  return {
    value,
    onChange: handleChange,
    error,
    clearError: () => setError('')
  }
}