'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { PublicApiClient } from '@/lib/api-client'
import {
  BookOpen,
  PlayCircle,
  Clock,
  Users,
  Star,
  Search,
  Filter,
  ArrowRight,
  User,
  Loader2,
  BookMarked,
  Trophy,
  GraduationCap
} from 'lucide-react'

interface PublicCourse {
  id: string
  title: string
  description: string
  thumbnail?: string
  price?: number
  enrollmentCount: number
  level?: string
  duration: number // in minutes
  averageRating: number
  instructor?: {
    id: string
    name: string
    email: string
    avatar?: string
  }
  category?: string
  isCertified: boolean
  publishedAt?: string
}

export default function PublicCourseCatalogPage() {
  const [courses, setCourses] = useState<PublicCourse[]>([])
  const [filteredCourses, setFilteredCourses] = useState<PublicCourse[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterLevel, setFilterLevel] = useState<string>('all')
  const [filterCategory, setFilterCategory] = useState<string>('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const publicApiClient = new PublicApiClient()

  const loadCourses = async (page = 1, search?: string) => {
    try {
      setIsLoading(true)
      setError(null)
      
      const response = await publicApiClient.getPublicCourses({
        page,
        limit: 12,
        search
      })
      
      setCourses(response.courses)
      setTotalPages(response.totalPages)
      setCurrentPage(page)
    } catch (error) {
      console.error('Failed to load courses:', error)
      setError('Failed to load courses. Please try again.')
      // Use mock data as fallback
      const mockCourses: PublicCourse[] = [
        {
          id: '1',
          title: 'Full-Stack Web Development Mastery',
          description: 'Learn React, Node.js, and modern web development practices from industry experts.',
          price: 99,
          enrollmentCount: 1247,
          level: 'Intermediate',
          duration: 240,
          averageRating: 4.8,
          instructor: { id: '1', name: 'Sarah Johnson', email: 'sarah@tayana.com' },
          category: 'Development',
          isCertified: true
        },
        {
          id: '2',
          title: 'Data Science with Python',
          description: 'Master data analysis, machine learning, and visualization using Python ecosystem.',
          price: 149,
          enrollmentCount: 892,
          level: 'Advanced',
          duration: 320,
          averageRating: 4.9,
          instructor: { id: '2', name: 'Dr. Michael Chen', email: 'michael@tayana.com' },
          category: 'Data Science',
          isCertified: true
        },
        {
          id: '3',
          title: 'Digital Marketing Fundamentals',
          description: 'Complete guide to SEO, social media, and digital advertising strategies.',
          price: 79,
          enrollmentCount: 2156,
          level: 'Beginner',
          duration: 180,
          averageRating: 4.7,
          instructor: { id: '3', name: 'Emily Rodriguez', email: 'emily@tayana.com' },
          category: 'Marketing',
          isCertified: true
        }
      ]
      setCourses(mockCourses)
      setTotalPages(1)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadCourses(1, searchTerm)
  }, [])

  useEffect(() => {
    // Filter courses based on level and category
    let filtered = courses

    if (filterLevel !== 'all') {
      filtered = filtered.filter(course => course.level?.toLowerCase() === filterLevel.toLowerCase())
    }

    if (filterCategory !== 'all') {
      filtered = filtered.filter(course => course.category === filterCategory)
    }

    setFilteredCourses(filtered)
  }, [courses, filterLevel, filterCategory])

  const handleSearch = () => {
    loadCourses(1, searchTerm)
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch()
    }
  }

  const getLevelColor = (level: string) => {
    switch (level?.toLowerCase()) {
      case 'beginner': return 'text-success bg-success/10 border-success/20'
      case 'intermediate': return 'text-warning bg-warning/10 border-warning/20'
      case 'advanced': return 'text-destructive bg-destructive/10 border-destructive/20'
      default: return 'text-muted-foreground bg-muted/10 border-border/20'
    }
  }

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    if (hours > 0) {
      return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
    }
    return `${mins}m`
  }

  const categories = Array.from(new Set(courses.map(course => course.category).filter(Boolean)))
  const levels = ['Beginner', 'Intermediate', 'Advanced']

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-surface-100 to-surface-200">
      {/* Navigation Header */}
      <header className="sticky top-0 z-50 glass-card border-b border-border/20">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                <BookOpen className="h-6 w-6 text-primary" />
              </div>
              <div>
                <Link href="/" className="text-xl font-bold text-foreground hover:text-primary">
                  Tayana Academy
                </Link>
                <p className="text-xs text-muted-foreground">Course Catalog</p>
              </div>
            </div>
            <nav className="hidden md:flex items-center space-x-6">
              <Link href="/" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                Home
              </Link>
              <Link href="/certificates/verify" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                Verify Certificate
              </Link>
              <div className="flex items-center space-x-2">
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/login">Sign In</Link>
                </Button>
                <Button size="sm" asChild className="glass-primary">
                  <Link href="/register">Enroll Now</Link>
                </Button>
              </div>
            </nav>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl lg:text-5xl font-bold text-foreground mb-4">
            Explore Our <span className="text-primary">Course Catalog</span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Discover industry-leading courses designed to advance your skills and accelerate your career.
          </p>
        </div>

        {/* Search and Filters */}
        <Card className="glass-card mb-8">
          <CardContent className="p-6">
            <div className="flex flex-col lg:flex-row gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search courses, instructors, or topics..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    onKeyPress={handleKeyPress}
                    className="pl-10 glass bg-surface-100/50"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <Button onClick={handleSearch} className="glass-primary">
                  <Search className="h-4 w-4" />
                </Button>
                <Select value={filterLevel} onValueChange={setFilterLevel}>
                  <SelectTrigger className="w-[140px] glass">
                    <Filter className="h-4 w-4 mr-2" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Levels</SelectItem>
                    {levels.map((level) => (
                      <SelectItem key={level} value={level.toLowerCase()}>
                        {level}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={filterCategory} onValueChange={setFilterCategory}>
                  <SelectTrigger className="w-[160px] glass">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {categories.map((category) => (
                      <SelectItem key={category} value={category!}>
                        {category}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Error State */}
        {error && (
          <Card className="glass-card mb-8 border-destructive/20">
            <CardContent className="p-6 text-center">
              <div className="text-destructive">{error}</div>
              <Button 
                onClick={() => loadCourses(currentPage, searchTerm)} 
                className="mt-4 glass-primary"
              >
                Try Again
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Course Grid */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-center space-y-4">
              <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
              <p className="text-muted-foreground">Loading courses...</p>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-8">
              {filteredCourses.map((course) => (
                <Card key={course.id} className="glass-card glass-hover group">
                  <div className="relative">
                    <div className="aspect-video bg-gradient-to-br from-primary/20 to-accent/20 rounded-t-lg flex items-center justify-center">
                      <PlayCircle className="h-12 w-12 text-primary opacity-80 group-hover:opacity-100 transition-opacity" />
                    </div>
                    {course.level && (
                      <Badge className={`absolute top-3 left-3 text-xs ${getLevelColor(course.level)}`}>
                        {course.level}
                      </Badge>
                    )}
                    {course.isCertified && (
                      <Badge className="absolute top-3 right-3 text-xs glass border-accent/30 bg-accent/10 text-accent">
                        <GraduationCap className="h-3 w-3 mr-1" />
                        Certified
                      </Badge>
                    )}
                  </div>

                  <CardContent className="p-6 space-y-4">
                    <div className="space-y-2">
                      <h3 className="font-semibold text-foreground line-clamp-2 group-hover:text-primary transition-colors">
                        {course.title}
                      </h3>
                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {course.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center space-x-2">
                        <div className="w-6 h-6 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center">
                          <User className="h-3 w-3 text-primary" />
                        </div>
                        <span className="text-muted-foreground">{course.instructor?.name}</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <Star className="h-4 w-4 text-warning fill-warning" />
                        <span className="font-medium">{course.averageRating}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                      <div className="flex items-center space-x-1">
                        <Clock className="h-4 w-4" />
                        <span>{formatDuration(course.duration)}</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <Users className="h-4 w-4" />
                        <span>{course.enrollmentCount.toLocaleString()}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t border-border/20">
                      <div className="text-xl font-bold text-primary">
                        ${course.price || 0}
                      </div>
                      <Button className="glass-primary" asChild>
                        <Link href={`/register?course=${course.id}`}>
                          Enroll Now
                          <ArrowRight className="ml-2 h-4 w-4" />
                        </Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Empty State */}
            {filteredCourses.length === 0 && !isLoading && (
              <Card className="glass-card">
                <CardContent className="p-12 text-center space-y-4">
                  <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto">
                    <BookMarked className="h-8 w-8 text-primary" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xl font-semibold text-foreground">No courses found</h3>
                    <p className="text-muted-foreground">
                      Try adjusting your search terms or filters to find more courses.
                    </p>
                  </div>
                  <Button 
                    onClick={() => {
                      setSearchTerm('')
                      setFilterLevel('all')
                      setFilterCategory('all')
                      loadCourses()
                    }} 
                    className="glass-primary"
                  >
                    Clear Filters
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex justify-center items-center space-x-2 mt-8">
                <Button
                  variant="outline"
                  disabled={currentPage === 1}
                  onClick={() => loadCourses(currentPage - 1, searchTerm)}
                  className="glass"
                >
                  Previous
                </Button>
                <span className="text-muted-foreground px-4">
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  disabled={currentPage === totalPages}
                  onClick={() => loadCourses(currentPage + 1, searchTerm)}
                  className="glass"
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="py-8 bg-gradient-to-r from-surface-200 to-surface-300 border-t border-border/20 mt-20">
        <div className="container mx-auto px-4 text-center">
          <div className="flex items-center justify-center space-x-2 mb-4">
            <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
              <BookOpen className="h-5 w-5 text-primary" />
            </div>
            <span className="font-bold text-foreground">Tayana Academy</span>
          </div>
          <p className="text-sm text-muted-foreground">
            Empowering learners worldwide with quality education and practical skills.
          </p>
        </div>
      </footer>
    </div>
  )
}